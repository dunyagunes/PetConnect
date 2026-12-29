// Yalnızca yerel, atılabilir Supabase test ortamı. İstemci eylemleri normal kullanıcıyla çalışır.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright-core";
import pg from "pg";

function localOrigin(value) {
  const url = new URL(value);
  assert(
    url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname),
    "Test yalnızca yerel sunucuda çalışır.",
  );
  return url.origin;
}
localOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL);
const baseURL = localOrigin(process.env.BASE_URL || "http://localhost:3000");
const mail = localOrigin(process.env.TEST_MAIL_URL || "http://127.0.0.1:54324");
assert(
  process.env.TEST_PG_PASSWORD,
  "Yerel test veritabanı için TEST_PG_PASSWORD gerekli.",
);
const connection = {
  host: "127.0.0.1",
  port: Number(process.env.TEST_PG_PORT || 54322),
  user: "postgres",
  database: "postgres",
  password: process.env.TEST_PG_PASSWORD,
};
const db = new pg.Client(connection);
await db.connect();

async function race() {
  const [vet, first, second, petA, petB, clinic, slot] = Array.from(
    { length: 7 },
    () => randomUUID(),
  );
  const users = [vet, first, second];
  await db.query("begin");
  try {
    await db.query("insert into auth.users(id) select unnest($1::uuid[])", [
      users,
    ]);
    await db.query("update profiles set role='veterinarian' where id=$1", [
      vet,
    ]);
    await db.query(
      "insert into clinics(id,city,name,address) values($1,'Ankara',$2,'Test kliniği')",
      [clinic, clinic],
    );
    await db.query(
      "insert into veterinarians(profile_id,clinic_id,public_name) values($1,$2,'Test veterineri')",
      [vet, clinic],
    );
    await db.query(
      "insert into pets(id,owner_id,name,species) values($1,$2,'Test A','Kedi'),($3,$4,'Test B','Köpek')",
      [petA, first, petB, second],
    );
    await db.query(
      "insert into availability_slots(id,veterinarian_id,starts_at,ends_at) values($1,$2,now()+interval '1 hour',now()+interval '2 hours')",
      [slot, vet],
    );
    await db.query("commit");
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
  const clients = [new pg.Client(connection), new pg.Client(connection)];
  async function request(client, user, pet) {
    await client.query(
      "begin;set local role authenticated;set local statement_timeout='10s'",
    );
    await client.query("select set_config('request.jwt.claim.sub',$1,true)", [
      user,
    ]);
    try {
      await client.query(
        "insert into appointments(slot_id,pet_id,reason) values($1,$2,'Test')",
        [slot, pet],
      );
      await sleep(350);
      await client.query("commit");
      return "ok";
    } catch (error) {
      await client.query("rollback");
      return error.code;
    }
  }
  try {
    await Promise.all(clients.map((c) => c.connect()));
    const results = await Promise.all([
      request(clients[0], first, petA),
      request(clients[1], second, petB),
    ]);
    assert.equal(results.filter((s) => s === "ok").length, 1);
    assert(results.some((code) => ["42501", "23505", "23P01"].includes(code)));
    const { rows } = await db.query(
      "select count(*)::int as n from appointments where slot_id=$1 and status in ('confirmed','requested')",
      [slot],
    );
    assert.equal(rows[0].n, 1);
    console.log("İki bağımsız bağlantı, tek etkin randevu", results);
  } finally {
    await Promise.allSettled(clients.map((c) => c.end()));
    await db.query("delete from auth.users where id=any($1::uuid[])", [
      [first, second],
    ]);
    await db.query("delete from auth.users where id=$1", [vet]);
    await db.query("delete from clinics where id=$1", [clinic]);
  }
}

async function codeFor(email) {
  for (let i = 0; i < 30; i++) {
    const { messages } = await (
      await fetch(mail + "/api/v1/messages?limit=100", { redirect: "error" })
    ).json();
    const match = messages.find((m) =>
      m.To.some((recipient) => recipient.Address === email),
    );
    if (match) {
      const data = await (
        await fetch(mail + "/api/v1/message/" + encodeURIComponent(match.ID), {
          redirect: "error",
        })
      ).json();
      const code = data.Text.match(/\b\d{6}\b/)?.[0];
      if (code) return code;
    }
    await sleep(500);
  }
  throw Error("Test hesabının doğrulama kodu yerel Mailpit'e ulaşmadı.");
}

async function account() {
  const email = "petconnect-check-" + randomUUID() + "@example.org";
  const password = randomUUID();
  const executablePath =
    process.env.CHROME_PATH ||
    [
      "/usr/bin/chromium",
      "/usr/bin/google-chrome",
      chromium.executablePath(),
    ].find(existsSync);
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({ baseURL, locale: "tr-TR" });
    const field = (name) => page.locator('main [name="' + name + '"]').first();
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const owner = () => page.waitForURL("**/panel/hayvan-sahibi");
    const checkLogin = async () => {
      await field("password").waitFor();
      assert.deepEqual(
        await page.locator('main form input:not([type="hidden"])').evaluateAll(
          (fields) => fields.map((input) => input.name),
        ),
        ["email", "password"],
      );
      assert.equal(await page.locator('main a[href="/eposta-dogrula"]').count(), 0);
      assert.doesNotMatch(await page.locator("main").innerText(), /doğrulama kodu/i);
    };
    await page.goto("/auth/onay");
    await page.waitForURL("**/eposta-dogrula?onay=gecersiz");
    await page.getByText(/Onay bağlantısı geçersiz/).waitFor();
    await page.goto("/panel/yonetici");
    await page.waitForURL("**/giris");
    await checkLogin();
    await page.goto("/kayit");
    await field("display_name").fill("Geçici Test");
    await field("email").fill(email);
    await field("password").fill(password);
    await click("Üye Ol");
    await page.waitForURL("**/eposta-dogrula");
    await page.goto("/giris");
    await field("email").fill(email);
    await field("password").fill(password);
    await click("Giriş Yap");
    await page.getByText(/Kaydın henüz tamamlanmadı/).waitFor();
    await checkLogin();
    await page.locator('main a[href="/kayit"]').click();
    await page.getByRole("link", { name: "Yarım kalan kaydımı tamamla" }).click();
    await page.waitForURL("**/eposta-dogrula");
    assert.equal(await field("email").inputValue(), email);
    await field("token").fill(await codeFor(email));
    await click("E-postamı Doğrula");
    await owner();
    await page.goto("/panel/yonetici");
    await owner();
    assert.equal(await page.locator(".am").count(), 0);
    await page.goto("/hesap");
    await field("avatar").setInputFiles({
      name: "test.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("Sadece metin"),
    });
    await click("Yükle");
    await page
      .locator("main [role=alert]")
      .filter({ hasText: "Fotoğraf okunamadı" })
      .waitFor();
    const result = await db.query(
      "select p.avatar_path,p.role,(select count(*)::int from storage.objects o where o.bucket_id='avatars' and split_part(o.name,'/',1)=p.id::text) as files from profiles p join auth.users u on p.id=u.id where u.email=$1",
      [email],
    );
    assert.deepEqual(result.rows, [
      { avatar_path: null, role: "owner", files: 0 },
    ]);
    await page.goto("/cikis");
    await click("Çıkış Yap");
    await page.waitForURL(baseURL + "/");
    await page.goto("/hesap");
    await page.waitForURL("**/giris");
    await checkLogin();
    await field("email").fill(email);
    await field("password").fill(password);
    await click("Giriş Yap");
    await owner();
    console.log("Kayıt, kayda devam, doğrulama, rol, dosya reddi, çıkış ve kodsuz giriş geçti.");
  } finally {
    await browser.close();
    await db.query("delete from auth.users where email=$1", [email]);
  }
}
try {
  await race();
  await account();
} finally {
  await db.end();
}
