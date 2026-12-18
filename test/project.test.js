// CLAUDE.md 규칙 검사: 파일마다 docs 문서가 있고, 500줄을 넘지 않는다
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const SKIP = new Set(["node_modules", "dist", "docs", "package-lock.json"]);
const root = new URL("../", import.meta.url);

const files = (dir = "") =>
  readdirSync(new URL(dir, root), { withFileTypes: true })
    .filter((e) => !SKIP.has(e.name) && !e.name.startsWith("."))
    .flatMap((e) => (e.isDirectory() ? files(`${dir}${e.name}/`) : [dir + e.name]));

const lineCount = (path) =>
  readFileSync(new URL(path, root), "utf8").replace(/\n$/, "").split("\n").length;

test("모든 파일에 docs/<경로>.md 가 있다", () => {
  assert.deepEqual(files().filter((f) => !existsSync(new URL(`docs/${f}.md`, root))), []);
});

test("삭제된 파일의 문서가 남아 있지 않다", () => {
  const stale = files("docs/").filter(
    (d) => d !== "docs/README.md" && !existsSync(new URL(d.slice(5, -3), root)),
  );
  assert.deepEqual(stale, []);
});

test("모든 파일이 500줄 이하다", () => {
  const all = [...files(), ...files("docs/")];
  assert.deepEqual(all.filter((f) => lineCount(f) > 500), []);
});
