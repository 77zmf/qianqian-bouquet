/// <reference types="vite/client" />
import type { BouquetState, BouquetView } from "../../app/scene";

const stack = document.querySelector<HTMLElement>(".stack")!;
const frames = Array.from(stack.querySelectorAll("figure"));
const photos = Array.from(stack.querySelectorAll<HTMLImageElement>("figure > img"));
const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>(".thumbs button"));
const save = document.querySelector<HTMLAnchorElement>("#save")!;
const rotate = document.querySelector<HTMLButtonElement>("#rotate")!;
const play = document.querySelector("#play")!;
const sign = document.querySelector<HTMLButtonElement>("#sign")!;
const label = sign.querySelector("span")!;
const scene = document.querySelector<HTMLElement>(".scene")!;
const canvas = scene.querySelector("canvas")!;
const still = scene.querySelector("img")!;
const words = scene.querySelector("strong")!;
const hint = scene.querySelector("span")!;
const last = frames.length - 1;

let current = 0;
let view: BouquetView | undefined;
let failed = false;

function update(state: BouquetState) {
  const { rotating, writing, focused } = state;
  label.textContent = writing ? "变回花束" : "让花写下你的名字";
  rotate.setAttribute("aria-label", focused ? "看整束花" : rotating ? "暂停旋转" : "开始旋转");
  play.setAttribute("d", focused ? "M5 10A8 8 0 1 1 6 17M5 4V10H11"
    : rotating ? "M8 5V19 M16 5V19" : "M7 4L19 12L7 20Z");
  scene.classList.toggle("focused", focused && !writing);
  hint.textContent = failed || writing ? "" : focused ? "再点一下，看整束花" : "轻点看花心 · 拖动转一转";
}

function showStill(writing = false) {
  still.hidden = writing;
  words.hidden = !writing;
  update({ writing, rotating: false, focused: false });
}

function fallback() {
  failed = true;
  view?.dispose();
  view = undefined;
  canvas.hidden = rotate.hidden = true;
  sign.disabled = false;
  showStill();
}

// Let the photos load first. Opening the gift early starts the same request.
function prepare() {
  const light = fetch(import.meta.env.BASE_URL + "moonlight.bin")
    .then(response => response.ok ? response.arrayBuffer() : null)
    .catch(() => null);
  return { module: import("../../app/scene").catch(() => null), light };
}
let assets: ReturnType<typeof prepare> | undefined;
window.addEventListener("load", () => { assets ??= prepare(); }, { once: true });

async function openGift() {
  if (failed) return;
  if (view) return view.pause(false);
  const { module, light } = assets ??= prepare();
  const flowers = await module;
  if (current !== last || view || failed) return;
  if (!flowers) return fallback();
  try {
    view = flowers.mountScene(canvas, "千千", null, update, fallback);
    still.hidden = true;
    rotate.hidden = sign.disabled = false;
    light.then(data => { if (data) view?.relight(data); });
  } catch {
    fallback();
  }
}

function go(to: number) {
  const previous = current;
  current = (to + frames.length) % frames.length;
  document.body.dataset.n = String(current);
  stack.style.setProperty("--go", to < previous ? "-10%" : "10%");
  frames.forEach((frame, i) => {
    frame.hidden = i !== current;
    tabs[i].setAttribute("aria-current", String(i === current));
  });
  save.hidden = current === last;
  rotate.hidden = current !== last || !view;
  if (current === last) {
    void openGift();
  } else {
    if (previous === last) {
      view?.pause(true);
      view?.reset();
      if (failed) showStill();
    }
    save.href = photos[current].src;
    save.download = photos[current].dataset.name + ".webp";
  }
}

tabs.forEach((tab, i) => {
  if (i < photos.length) {
    const thumb = new Image();
    thumb.alt = "";
    thumb.src = photos[i].src;
    tab.querySelector<HTMLSpanElement>(".tile")!.appendChild(thumb);
  }
  tab.onclick = () => go(i);
});
document.querySelector<HTMLButtonElement>("#prev")!.onclick = () => go(current - 1);
document.querySelector<HTMLButtonElement>("#next")!.onclick = () => go(current + 1);
document.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") go(current - 1);
  if (event.key === "ArrowRight") go(current + 1);
  if (event.key === "Escape") go(0);
});

// Reserve swipes on the last card for the 3D orbit controls.
let hold: PointerEvent | undefined;
stack.addEventListener("pointerdown", event => {
  hold = event.isPrimary && event.button === 0 && current !== last ? event : undefined;
  if (hold) stack.setPointerCapture(event.pointerId);
});
stack.addEventListener("pointercancel", () => { hold = undefined; });
stack.addEventListener("pointerup", event => {
  if (!hold || event.pointerId !== hold.pointerId) return;
  const dx = event.clientX - hold.clientX;
  const dy = event.clientY - hold.clientY;
  hold = undefined;
  if (Math.abs(dx) > 36 && Math.abs(dy) < Math.abs(dx) * .87) go(current + (dx < 0 ? 1 : -1));
});
rotate.onclick = () => view?.toggle();
sign.onclick = () => {
  if (view) view.sign();
  else if (failed) showStill(words.hidden);
};
go(0);
