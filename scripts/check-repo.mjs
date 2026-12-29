// Git'e girecek içerikleri denetler. Eşleşen satır veya değer asla yazdırılmaz.
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";

const git = (...args) =>
  execFileSync("git", args, { maxBuffer: 32 * 1024 * 1024 });
const list = (...args) =>
  git(...args)
    .toString()
    .split("\0")
    .filter(Boolean);
const sensitivePath =
  /(^|\/)(?:\.env[^/]*|\.npmrc|\.netrc|\.pgpass|\.vercel|\.auth|\.temp|\.branches|\.next|node_modules|secrets?|backups?|dumps?|exports?|uploads?|user-data|private-data|storage-data|screenshots|playwright-report|test-results|credentials[^/]*|service-account[^/]*|(?:auth-state|storageState|cookies|users|profiles|messages|health_records|auth\.users)[^/]*\.json)(?:\/|$)|\.(?:env|pem|key|p12|pfx|jks|secret|log|har|trace|zip|rar|7z|gz|tar|tgz|dump|backup|bak|sqlite\d*|db|csv|jsonl|ndjson|xlsx?|pdf|webm|mp4)$/i;
const secrets = [
  /\bsb_publishable_(?!BURAYA_)[\w-]{20,}/,
  /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/,
  /\b(?:sb_secret_|sbp_|gh[pousr]_|github_pat_|vcp_|sk_live_|AKIA)[\w-]{12,}/,
  /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/,
  /postgres(?:ql)?:\/\/[^\s/:]+:[^\s@]+@/i,
  /(?:SERVICE_ROLE_KEY|ACCESS_TOKEN|VERCEL_TOKEN|DB_PASSWORD|PGPASSWORD|JWT_SECRET|SMTP_PASS(?:WORD)?|DATABASE_URL)["']?\s*[:=]\s*["']?[\w+./-]{8,}/i,
  /(?:^|\n)\s*(?:COPY (?:public|auth|storage)\.\S+ .* FROM stdin|-- PostgreSQL database dump)/i,
];
const seen = new Map();
let count = 0;
function inspect(path, oid) {
  count++;
  if (
    (path !== ".env.example" && sensitivePath.test(path)) ||
    (/\.sql$/i.test(path) &&
      !/^(supabase\/(migrations|tests\/database)\/[^/]+|scripts\/reminders)\.sql$/.test(
        path,
      )) ||
    (/\.(?:jpe?g|webp|png|gif|avif)$/i.test(path) &&
      !/^public\/(dostlar\.png|rehber\/\d{6}\.jpg)$/.test(path))
  )
    return "özel veya denetlenmemiş veri dosyası";
  const cached = oid && seen.get(oid);
  if (cached && path !== ".env.example") return cached.reason;
  const bytes = oid ? git("cat-file", "blob", oid) : readFileSync(path);
  const text = bytes.toString("utf8");
  if (
    path === ".env.example" &&
    text
      .split(/\r?\n/)
      .some(
        (line) =>
          !/^(?:\s*|#.*|NEXT_PUBLIC_SUPABASE_(?:URL|PUBLISHABLE_KEY)=|NEXT_PUBLIC_MAP_PREVIEW=0)$/.test(
            line,
          ),
      )
  )
    return "şablonda beklenmeyen ayar veya değer";
  let reason;
  if (secrets.some((pattern) => pattern.test(text)))
    reason = "olası anahtar veya veri dökümü";
  else if (bytes.includes(0) && !/\.(png|jpg)$/.test(path))
    reason = "tanımsız ikili dosya";
  if (oid) seen.set(oid, { reason });
  return reason;
}
function check(path, mode, oid) {
  const reason = mode.startsWith("100")
    ? inspect(path, oid)
    : "bağlantı veya alt depo";
  if (reason) {
    console.error(
      "Git denetimi durduruldu —",
      JSON.stringify(path),
      "—",
      reason,
    );
    process.exitCode = 1;
  }
}
function snapshot(entries) {
  for (const line of entries) {
    const tab = line.indexOf("\t");
    // ls-tree nesne türünü, ls-files ise doğrudan nesne kimliğini verir.
    const [mode, object, hash] = line.slice(0, tab).split(" ");
    check(line.slice(tab + 1), mode, object === "blob" ? hash : object);
  }
}
const mode = process.argv[2];
if (mode === "--push") {
  // Silinen dalları atla. İlk gönderimde ara commit'ler dahil tüm geçmişi tara.
  const heads = readFileSync(0, "utf8")
    .trim()
    .split("\n")
    .map((line) => line.split(" ")[1])
    .filter((id) => id && !/^0+$/.test(id));
  if (heads.length) {
    const commits = git(
      "rev-list",
      ...heads,
      "--not",
      "--remotes=" + process.argv[3],
    )
      .toString()
      .trim()
      .split("\n")
      .filter(Boolean);
    for (const commit of commits) snapshot(list("ls-tree", "-rz", commit));
  }
} else {
  snapshot(list("ls-files", "--stage", "-z"));
  if (mode !== "--staged") {
    for (const path of list(
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "-z",
    )) {
      const info = lstatSync(path, { throwIfNoEntry: false });
      if (info) check(path, info.isFile() ? "100644" : "");
    }
  }
}
if (!process.exitCode)
  console.log("Git dosya denetimi geçti.", count, "kayıt incelendi.");
