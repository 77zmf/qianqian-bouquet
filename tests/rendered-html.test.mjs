import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const file = path => readFile(new URL("../" + path, import.meta.url));
const title = "给千千的花";
const [owner, repo] = (process.env.GITHUB_REPOSITORY || "77zmf/qianqian-bouquet").split("/");
const site = `https://${owner.toLowerCase()}.github.io/${repo}/`;

test("server renders the dedication and a usable invitation before WebGL starts", async () => {
  const { default: worker } = await import("../dist/server/index.js");
  const response = await worker.fetch(
    new Request("https://example.org/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^text\/html/);
  const html = await response.text();
  assert.ok(html.includes(`<title>${title}</title>`));
  assert.match(html, /<h1[^>]*>千千/);
  for (const word of ["拆开花笺", "For Qianqian", "月光花房", "roses.png", "og.png"]) {
    assert.ok(html.includes(word), word);
  }
});

test("Pages contains complete sharing tags and works under a repository path", async () => {
  const html = (await file("pages-dist/index.html")).toString();
  assert.ok(html.includes(`<title>${title}</title>`));
  for (const key of ["og:title", "twitter:title"]) {
    assert.ok(html.includes(`"${key}" content="${title}"`), key);
  }
  assert.ok(html.includes(`"og:url" content="${site}"`));
  assert.equal(html.split(site + "og.png").length - 1, 2);
  assert.doesNotMatch(html, /\{\{|%BASE_URL%/);
  const prefix = process.env.GITHUB_REPOSITORY ? `/${repo}/` : "/";
  const paths = Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g), match => match[1]);
  assert.ok(paths.length >= 4);
  for (const path of paths) {
    assert.ok(path.startsWith(prefix), path);
    assert.ok((await file("pages-dist/" + path.slice(prefix.length))).length > 0);
  }
});

test("share card and fallback are real, distinct PNGs packaged with Pages", async () => {
  for (const [name, width, height] of [["og.png", 1200, 630], ["roses.png", 966, 1024]]) {
    const png = await file("pages-dist/" + name);
    assert.deepEqual(png, await file("public/" + name));
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
  }
});
