const name = "千千";

export const gift = {
  name,
  dedication: "For Qianqian",
  title: `给${name}的花`,
  description: `${name}，今天也想送你一束花。让十三朵玫瑰在月光里，写下你的名字。`,
  note: ["不必等一个特别的日子。", "今天，就想送你一束花。"],
  letter: [
    "想过把花放在窗台上，\n又想，还是放在你随手能打开的地方吧。",
    "于是把花瓣拆成一颗颗星星，\n再让它们慢慢聚拢，写成你的名字。",
    "愿你打开它的每一次，\n都有片刻的好心情。",
  ],
  theme: "#0e1023",
  cover: "og.png",
  preview: "bouquet.webp",
  card: "qianqian.png",
  cardPreview: "qianqian.webp",
  light: "moonlight.bin",
} as const;
