import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync, execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";

test("Vercel derlemesi eksik, yerel veya gizli yapılandırmayı reddeder", () => {
  const check = (vars: Record<string, string>) =>
    spawnSync(
      process.execPath,
      ["--experimental-strip-types", "scripts/check-deployment.mjs"],
      { env: { PATH: process.env.PATH, ...vars }, encoding: "utf8" },
    );
  const valid = {
    NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "a".repeat(32),
  };
  assert.equal(check(valid).status, 0);
  for (const config of [
    {},
    { ...valid, NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" },
    {
      ...valid,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_" + "b".repeat(32),
    },
    { ...valid, NEXT_PUBLIC_MAP_PREVIEW: "1" },
    { ...valid, NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY: "blocked" },
  ])
    assert.equal(check(config).status, 1);
});

test("Git denetimi zorla eklenen oturumları, kullanıcı verilerini ve geçmişte kalan anahtarı engeller", () => {
  const cwd = mkdtempSync(join(tmpdir(), "petconnect-git-"));
  // Test hiçbir koşulda ana projenin indeksini kullanmaz.
  const env = { PATH: process.env.PATH, HOME: cwd, GIT_CONFIG_NOSYSTEM: "1" };
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  const check = (args: string[], input = "") =>
    spawnSync(process.execPath, [resolve("scripts/check-repo.mjs"), ...args], {
      cwd,
      env,
      encoding: "utf8",
      input,
    });
  try {
    git("init", "-q", "-b", "main");
    copyFileSync(".gitignore", join(cwd, ".gitignore"));
    copyFileSync(".env.example", join(cwd, ".env.example"));
    assert.equal(
      git(
        "check-ignore",
        ".env.local",
        ".env.example",
        "uploads/file.jpg",
        "backup.sql",
        "supabase/migrations/20260101000000_accounts.sql",
      ),
      ".env.local\nuploads/file.jpg\nbackup.sql",
    );
    git("add", ".");
    assert.equal(check(["--staged"]).status, 0);
    for (const path of [
      ".env.local",
      "users.json",
      "backup.sql",
      "belge.pdf",
      "auth-state.json",
    ]) {
      writeFileSync(join(cwd, path), "test");
      git("add", "-f", path);
      assert.equal(check(["--staged"]).status, 1);
      git("rm", "--cached", "--quiet", path);
    }
    const fake = "sb_secret_" + "z".repeat(24);
    writeFileSync(join(cwd, "example.ts"), fake);
    git("add", "example.ts");
    writeFileSync(join(cwd, "example.ts"), "temiz");
    const blocked = check(["--staged"]);
    assert.equal(blocked.status, 1);
    assert.ok(!blocked.stderr.includes(fake));
    const commit = () =>
      git(
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.org",
        "commit",
        "-qm",
        "test",
      );
    commit();
    git("add", "example.ts");
    commit();
    assert.equal(check(["--staged"]).status, 0);
    const input =
      "refs/heads/main " +
      git("rev-parse", "HEAD") +
      " refs/heads/main " +
      "0".repeat(40) +
      "\n";
    const result = check(["--push", "origin"], input);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /example\.ts/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
