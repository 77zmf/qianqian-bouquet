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
  for (const word of ["拆开花笺", "For Qianqian", "月光花房", "bouquet.webp", "og.png"]) {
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

test("share cover and portrait card are real, distinct PNGs packaged with Pages", async () => {
  for (const [name, width, height] of [["og.png", 1200, 630], ["qianqian.png", 941, 1672]]) {
    const png = await file("pages-dist/" + name);
    assert.deepEqual(png, await file("public/" + name));
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
  }
});

test("the preview and the baked light match the published bouquet", async () => {
  const { assemble } = await import("../app/bouquet.ts");
  const { roses } = await import("../app/roses.ts");
  assert.equal(roses.length, 13);
  const vertices = assemble().getAttribute("position").count;
  const light = await file("pages-dist/moonlight.bin");
  assert.equal(light.length, 2 * vertices);
  assert.deepEqual(light, await file("public/moonlight.bin"));
  const preview = await file("pages-dist/bouquet.webp");
  assert.deepEqual(preview, await file("public/bouquet.webp"));
  assert.equal(preview.toString("ascii", 8, 12), "WEBP");
  assert.equal(preview.toString("ascii", 12, 16), "VP8X");
  assert.equal(preview.readUIntLE(24, 3) + 1, 1080);
  assert.equal(preview.readUIntLE(27, 3) + 1, 1294);
});

test("the card has a fast WebP version and keeps its full-sized original", async () => {
  const card = await file("pages-dist/qianqian.webp");
  assert.deepEqual(card, await file("public/qianqian.webp"));
  assert.ok(card.length < (await file("public/qianqian.png")).length / 8);
  assert.equal(card.toString("ascii", 8, 16), "WEBPVP8 ");
  assert.equal(card.readUInt16LE(26), 941);
  assert.equal(card.readUInt16LE(28), 1672);
});

test("album publishes the three photos, gift and a separate share card", async () => {
  const html = (await file("pages-dist/album/index.html")).toString();
  const prefix = process.env.GITHUB_REPOSITORY ? `/${repo}/` : "/";
  assert.ok(html.includes("<title>千千，收花啦</title>"));
  assert.ok(html.includes(`"og:url" content="${site}album/"`));
  assert.ok(html.includes(`"og:image" content="${site}photos/album.jpg"`));
  assert.match(html, /小猫送花/);
  assert.match(html, /让花写下你的名字/);
  assert.doesNotMatch(html, /小狗|@photo|%BASE_URL%|\{\{|file:\/\//);
  const images = Array.from(html.matchAll(/<img [^>]*src="([^"]+)"/g), m => m[1]);
  assert.deepEqual(images, ["photos/tulips.webp", "photos/cat.webp", "photos/peonies.webp", "bouquet.webp"]
    .map(path => prefix + path));
  for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.ok(path.startsWith(prefix), path);
    assert.ok((await file("pages-dist/" + path.slice(prefix.length))).length > 0);
  }
  const cover = await file("pages-dist/photos/album.jpg");
  assert.deepEqual(cover, await file("public/photos/album.jpg"));
  assert.equal(cover.readUInt16BE(0), 0xffd8);
});
