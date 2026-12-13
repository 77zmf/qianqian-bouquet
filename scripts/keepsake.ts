import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "vite";
import react from "@vitejs/plugin-react";
import { gift } from "../app/gift";

// A separate build for sharing a single local file. Do not make the web
// version download the full-resolution card before the recipient opens it.
async function dataUrl(file: string, type: string) {
  const bytes = await readFile(resolve("public", file));
  return "data:" + type + ";base64," + bytes.toString("base64");
}
const bundled = {
  ...gift,
  preview: await dataUrl(gift.preview, "image/webp"),
  light: await dataUrl(gift.light, "application/octet-stream"),
  card: await dataUrl(gift.card, "image/png"),
  cardPreview: "",
};
const result = await build({
  configFile: false,
  publicDir: false,
  define: {
    "process.env.NODE_ENV": '"production"',
    "import.meta.env.BASE_URL": '""',
  },
  plugins: [
    react(),
    {
      name: "embedded-bouquet",
      load(id) {
        if (id === resolve("app/gift.ts")) return "export const gift = " + JSON.stringify(bundled);
      },
    },
  ],
  build: {
    lib: { entry: "github-pages/main.tsx", name: "Bouquet", formats: ["iife"] },
    write: false,
    chunkSizeWarningLimit: 6000,
  },
});
const bundle = Array.isArray(result) ? result[0] : result;
if (!("output" in bundle)) throw new Error("Unexpected watch mode");
const { output } = bundle;
const js = output.find(item => item.type === "chunk");
const css = output.find(item => item.type === "asset" && item.fileName.endsWith(".css"));
if (!js || css?.type !== "asset") throw new Error("Incomplete offline bundle");
const html = `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${gift.title}</title><link rel="icon" href="data:,">
<style>${css.source}</style><body>
<div id="root"><noscript><img style="display:block;width:min(95vw,72vh);margin:auto" alt="${gift.title}" src="${bundled.preview}"></noscript></div>
<script>${js.code.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
const dir = resolve(process.argv[2] || "output");
await mkdir(dir, { recursive: true });
await writeFile(resolve(dir, gift.title + ".html"), html);
