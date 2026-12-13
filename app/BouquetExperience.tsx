"use client";

import { useEffect, useRef, useState } from "react";
import { gift } from "./gift";
import { Music } from "./Music";
import type { BouquetView } from "./scene";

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
  const [state, setState] = useState<{ rotating: boolean; writing: boolean; reduced: boolean } | null>(null);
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
    import("./scene").then(({ mountScene }) => {
      if (!active || !canvas.current) return;
      view.current = mountScene(canvas.current, gift.name, setState, fallback);
      if (letter.current?.open) view.current.pause(true);
    }).catch(fallback);
    return () => {
      active = false;
      view.current?.dispose();
      view.current = null;
    };
  }, []);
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
          <div className="stage" data-ready={!!state}>
            <div className="orbit" aria-hidden="true"><i className="glint"/><i className="glint"/></div>
            <div className="still" style={{ backgroundImage: `url("${base}${gift.preview}")` }} />
            <canvas ref={canvas} role="img" aria-label="十三朵粉色玫瑰扎成的星光花束" />
          </div>
          <div className="under">
            {state ? (
              <div role="group" aria-label="花束互动" className="controls">
                <button type="button" onClick={() => view.current?.toggle()} aria-pressed={state.rotating}>
                  <Icon name={state.rotating ? "pause" : "play"} />{state.rotating ? "暂停旋转" : "开始旋转"}
                </button>
                <button type="button" onClick={() => view.current?.sign()} aria-pressed={state.writing}>
                  <Icon name="star"/>{state.writing ? "聚回花束" : "星光写名"}
                </button>
                <button type="button" onClick={() => view.current?.reset()}><Icon name="reset" />回到正面</button>
              </div>
            ) : <p role="status">{failed ? "一束静静盛开的玫瑰" : "正在点亮星光…"}</p>}
            {state && <p className="hint">拖动旋转<span>·</span>双指或滚轮缩放</p>}
          </div>
        </div>
      </section>
      <dialog ref={letter} aria-labelledby="dear" onClose={() => view.current?.pause(false)}>
        <article>
          <button type="button" aria-label="收起花笺" onClick={() => letter.current?.close()}><Icon name="close" /></button>
          <Rose />
          <h2 id="dear">给{gift.name}</h2>
          {gift.letter.map(line => <p key={line}>{line}</p>)}
          <i className="glint" aria-hidden="true" />
        </article>
      </dialog>
    </main>
  );
}
