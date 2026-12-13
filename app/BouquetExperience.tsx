"use client";

import { useEffect, useRef, useState } from "react";
import { gift } from "./gift";
import { Music } from "./Music";
import type { BouquetState, BouquetView } from "./scene";

function Rose() {
  return (
    <svg viewBox="0 0 42 50" className="rose" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 47c-3-12 3-15 0-22m-1 15c-6-1-10-5-13-10 9 0 12 4 13 10Zm0-5c1-6 6-9 14-10-2 6-7 9-14 10ZM22 26C9 24 8 13 7 8c8 0 17 9 15 18Zm0 0c13-2 14-14 14-19-9 2-14 8-16 12M11 9c1-6 6-9 14-6 5 2 7 4 7 6M15 11c2-4 6-6 11-3l2 4m-9 3c1-3 4-4 6-3"/>
    </svg>
  );
}

function NightSky() {
  return <div className="sky" aria-hidden="true">
    {Array.from({length: 96}, (_, i) => (
      <i key={i} className={i % 12 === 0 && i !== 36 ? "glint" : ""} style={{
        left: `${(i * 61.7 + 4.3) % 100}%`, top: `${(i * i * 7.13 + 19.5) % 99}%`,
        animationDelay: `-${(i * .63) % 5}s`,
      }}/>
    ))}
  </div>;
}

function Icon({ name }: { name: "pause" | "play" | "star" | "reset" | "letter" | "close" }) {
  const path = {
    pause: "M8 5v14M16 5v14",
    play: "M6 4l13 8-13 8Z",
    star: "M10 4c0 5-3 9-8 9 5 0 8 3 8 9 0-6 3-9 8-9-5 0-8-4-8-9Zm9-3v7m-3.5-3.5h7",
    reset: "M4 10a8.5 8.5 0 1 1 1.1 7M4 4v6h6",
    letter: "M4 4.5h16q2 0 2 2v11q0 2-2 2H4q-2 0-2-2v-11q0-2 2-2ZM3 6l9 7 9-7",
    close: "M5 5l14 14M19 5 5 19",
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"><path d={path[name]}/></svg>;
}

export function BouquetExperience({ base = "/" }: { base?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<BouquetView | null>(null);
  const letter = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<BouquetState | null>(null);
  const [card, setCard] = useState(false);
  const [cardLoaded, setCardLoaded] = useState(false);
  const [cardFailed, setCardFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    function fallback() {
      if (!active) return;
      view.current?.dispose();
      view.current = null;
      setState(null);
      setFailed(true);
    }
    const controller = new AbortController();
    // Keep the scene interactive on a slow connection and apply the baked
    // light once it arrives, even if the initial wait has already expired.
    let timer: number;
    const initialWait = new Promise<null>(resolve => {
      timer = window.setTimeout(() => resolve(null), 7000);
    });
    const sky = fetch(base + gift.light, { signal: controller.signal })
      .then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)
      .finally(() => window.clearTimeout(timer));
    Promise.all([import("./scene"), Promise.race([sky, initialWait])]).then(([{ mountScene }, exposure]) => {
      if (!active || !canvas.current) return;
      view.current = mountScene(canvas.current, gift.name, exposure, setState, fallback);
      if (!exposure) {
        sky.then(data => { if (active && data) view.current?.relight(data); });
      }
      if (letter.current?.open) view.current.pause(true);
    }).catch(fallback);
    return () => {
      active = false;
      controller.abort();
      view.current?.dispose();
      view.current = null;
    };
  }, [base]);
  return (
    <main className="garden">
      <NightSky />
      <header>
        <div className="brand"><Rose />月光花房</div>
        <Music />
      </header>
      <section className="gift" aria-label={gift.title}>
        <div className="greeting">
          <p className="dedication" lang="en">{gift.dedication}</p>
          <h1>{gift.name}<i className="glint" aria-hidden="true" /></h1>
          <div className="note">{gift.note.map(line => <p key={line}>{line}</p>)}</div>
          <button type="button" className="open-letter" onClick={() => {
            letter.current?.setAttribute("closedby", "any");
            letter.current?.showModal();
            view.current?.pause(true);
          }}><Icon name="letter" />拆开花笺</button>
        </div>
        <div className="arrangement">
          <div className="stage" data-ready={!!state} data-focused={state?.focused && !state.writing}>
            <div className="orbit" aria-hidden="true"><i className="glint"/><i className="glint"/></div>
            <div className="still" style={{ backgroundImage: `url("${base}${gift.preview}")` }} />
            <canvas ref={canvas} role="img" aria-label="十三朵粉色玫瑰扎成的星光花束" />
          </div>
          <div className="under">
            {state ? (
              <div role="group" aria-label="花束互动" className="controls">
                <button type="button" onClick={() => view.current?.toggle()} aria-pressed={state.focused ? undefined : state.rotating}>
                  <Icon name={state.focused ? "reset" : state.rotating ? "pause" : "play"} />{state.focused ? "看整束花" : state.rotating ? "暂停旋转" : "开始旋转"}
                </button>
                <button type="button" onClick={() => view.current?.sign()} aria-pressed={state.writing}>
                  <Icon name="star"/>{state.writing ? "聚回花束" : "星光写名"}
                </button>
                <button type="button" onClick={() => view.current?.reset()}><Icon name="reset" />回到正面</button>
              </div>
            ) : <p role="status">{failed ? "一束静静盛开的玫瑰" : "正在点亮星光…"}</p>}
            {state && <div className="hint">
              {state.writing ? <span>给{gift.name}的星光</span> :
                <><button type="button" onClick={() => view.current?.zoom()}>{state.focused ? "轻点看整束" : "轻点玫瑰看特写"}</button>
                  <span>·</span>拖动旋转<span>·</span><div className="touch-zoom">双指缩放</div><div className="wheel-zoom">滚轮缩放</div></>}
            </div>}
          </div>
        </div>
      </section>
      <dialog ref={letter} data-card={card} aria-label={card ? gift.title : "给" + gift.name + "的花笺"} onClose={() => {
        setCard(false);
        view.current?.pause(false);
      }}>
        <button type="button" className="close" aria-label="收起花笺" onClick={() => letter.current?.close()}><Icon name="close" /></button>
        {card ? <div className="postcard">
          {cardFailed ? <p role="status">图片没能加载，请返回花笺再试一次。</p> :
            <picture>
              {!cardLoaded && <span role="status">正在展开花卡…</span>}
              <img src={base + (gift.cardPreview || gift.card)} width="941" height="1672" alt={gift.title}
                onLoad={() => setCardLoaded(true)}
                onError={event => {
                  const img = event.currentTarget;
                  if (img.getAttribute("src") === base + gift.card) setCardFailed(true);
                  else img.src = base + gift.card;
                }} />
            </picture>}
          <div className="save">
            <button type="button" onClick={() => setCard(false)}>返回花笺</button>
            {!cardFailed && <a download={gift.title + ".png"} href={base + gift.card}>保存原图</a>}
          </div>
        </div> : <article>
          <Rose />
          <h2 id="dear">给{gift.name}</h2>
          {gift.letter.map(line => <p key={line}>{line}</p>)}
          <button type="button" className="card-button" onClick={() => { setCardLoaded(false); setCardFailed(false); setCard(true); }}>
            <i className="glint" aria-hidden="true" />收下花卡
          </button>
        </article>}
      </dialog>
    </main>
  );
}
