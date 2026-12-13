# 给千千的花

[打开月光花房](https://77zmf.github.io/qianqian-bouquet/) · [打开互动相册「千千，收花啦」](https://77zmf.github.io/qianqian-bouquet/album/)

在相册里左右滑动查看郁金香、小猫和芍药，点右上角保存花卡。最后一页可以旋转玫瑰、轻点看花心，或让花写下千千的名字。

十三朵玫瑰，一封花笺。轻点一朵花可以靠近看花心和花瓣上的露珠，再点一次回到整束。拖动旋转，双指或滚轮缩放。「星光写名」会让花瓣散成星星，写下千千的名字，再聚回花束。音乐默认关闭。

![给千千的花](public/og.png)

拆开花笺，点「收下花卡」可查看并保存[竖版花卡](public/qianqian.png)。这张花卡由 AI 单独生成，打开花卡时才加载同尺寸的 WebP 版本，下载时使用 PNG 原图。网页上的立体花束由 Three.js 实时渲染。

## 开发与验证

使用 Node.js 22.13 或更高版本。

```sh
npm ci
npm run dev
npm run typecheck
npm run lint
GITHUB_REPOSITORY=77zmf/qianqian-bouquet npm test
```

- 修改花瓣、叶片、丝带或其他几何形状后，先运行 `npm run bake`，再提交对应的 `public/moonlight.bin`。每个顶点保存两个字节的光照数据。即使顶点数量不变，移动了几何体也需要重新计算。
- `npm test` 构建服务端与静态站点，检查页面内容、子路径、分享信息、静态资源和光照数据长度。
- `npm run build:pages` 生成 `pages-dist/`。GitHub Pages 工作流在 main 更新时发布。
- `npm run keepsake` 将图片、光照数据和代码打包为 `output/给千千的花.html`，可在支持 JavaScript 的浏览器中离线打开。也可用 `npm run keepsake -- 目录` 指定输出位置。

## 文件

- `github-pages/album/` 是 GitHub Pages 的相册入口，使用 `public/photos/` 中的三张花卡和分享封面，与首页共用 3D 场景。
- `app/gift.ts` 集中维护称呼、花笺、标题、资源名和分享文案。
- `app/BouquetExperience.tsx` 与 `app/Music.tsx` 管理页面交互和浏览器合成的旋律。
- `app/botany.ts`、`app/roses.ts`、`app/foliage.ts`、`app/bouquet.ts` 生成玫瑰、枝叶、满天星和丝带。
- `app/moonlight.ts` 负责花瓣透光、叶脉和缎面高光。`scripts/bake.ts` 预计算花束内部的遮光。
- `app/particles.ts` 生成星光和名字的轮廓。`app/scene.ts` 管理镜头、点选、动画及资源释放。
- `public/bouquet.webp` 是花束正面透明静帧，尺寸为 1080 × 1294。`public/og.png` 是 1200 × 630 的分享封面。更新称呼或造型后要同步检查静帧、封面和花卡。

## 手动验收

在手机和桌面上分别检查首屏、旋转、暂停、缩放、特写、回正、写名、音乐、花笺和保存花卡。开启系统的减少动态效果选项后，花束默认静止，特写和名字直接切换。禁用 WebGL 后，应可看静帧、拆花笺和保存花卡。单文件版应在断网时可用。
