# 给歪歪的七夕粒子花束

一束完全由粉白粒子组成的 3D 七夕花束。支持自动旋转、360° 拖动查看、缩放、散开重组，并针对手机屏幕降低粒子数量以保持流畅。

## 在线预览

[https://77zmf.github.io/ziyi-qixi-bouquet/](https://77zmf.github.io/ziyi-qixi-bouquet/)

## 本地运行

需要 Node.js 22.13 或更高版本。

```bash
npm install
npm run dev
```

## 构建

```bash
# 原站点构建
npm run build

# GitHub Pages 静态构建，输出到 pages-dist
npm run build:pages
```

`main` 分支每次更新后，`.github/workflows/deploy-pages.yml` 会自动重新发布 GitHub Pages。

## 主要文件

- `app/BouquetExperience.tsx`：Three.js 粒子花束、交互与动画
- `app/globals.css`：桌面与手机端视觉样式
- `github-pages/`：GitHub Pages 静态入口
- `vite.pages.config.ts`：GitHub Pages 构建配置
