# 给千千的花

[打开月光花房](https://77zmf.github.io/qianqian-bouquet/)

十三朵粉色玫瑰，一封花笺。拖动花束可以转动视角，滚轮或双指可以缩放。点「星光写名」让花瓣散成星星，写下千千的名字，再聚回花束。音乐默认关闭。

![给千千的花](public/og.png)

## 开发与验证

使用 Node.js 22.13 或更高版本。

```sh
npm ci
npm run dev
npm run typecheck
npm run lint
npm test
```

`npm test` 构建服务端与静态站点，并检查页面内容、分享信息和静态资源。单独运行 `npm run build:pages` 可在 `pages-dist/` 生成静态站点。GitHub Pages 工作流会在更新 main 时按仓库名设置资源路径并发布。

## 文件

- `app/gift.ts` 集中维护称呼、花笺、标题和分享文案。
- `app/BouquetExperience.tsx` 与 `app/Music.tsx` 管理页面交互和浏览器合成的旋律。
- `app/roses.ts` 和 `app/bouquet.ts` 生成玫瑰、枝叶和丝带。
- `app/particles.ts` 生成星光和名字的轮廓。`app/scene.ts` 管理镜头、动画及资源释放。
- `public/roses.png` 是 3D 花束的透明静帧，用于加载过程与不支持 WebGL 2 的设备。`public/og.png` 是 1200 × 630 的分享封面。更新花束或称呼后要同步检查这两张图。

## 手动验收

在手机和桌面上分别打开页面，试用旋转、暂停、缩放、回正、写名、音乐和花笺。开启系统的减少动态效果选项后，花束默认静止，名字与花束直接切换。禁用 WebGL 后，花束静帧和花笺仍应可见。
