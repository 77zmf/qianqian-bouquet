import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { gift } from "./app/gift";

const [owner, project] = (process.env.GITHUB_REPOSITORY || "77zmf/qianqian-bouquet").split("/");
const site = `https://${owner.toLowerCase()}.github.io/${project}/`;

export default defineConfig({
  root: "github-pages",
  base: process.env.GITHUB_REPOSITORY ? `/${project}/` : "/",
  plugins: [
    react(),
    {
      name: "gift-metadata",
      transformIndexHtml(html) {
        const fields = { title: gift.title, description: gift.description, theme: gift.theme, site, image: site + gift.cover };
        return html.replace(/\{\{(\w+)\}\}/g, (_, key: keyof typeof fields) =>
          fields[key].replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;"));
      },
    },
  ],
  publicDir: "../public",
  build: {
    outDir: "../pages-dist",
    emptyOutDir: true,
    rolldownOptions: {
      input: {
        index: resolve("github-pages/index.html"),
        album: resolve("github-pages/album/index.html"),
      },
    },
  },
});
