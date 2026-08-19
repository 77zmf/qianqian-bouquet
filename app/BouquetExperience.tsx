"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Bloom = {
  x: number;
  y: number;
  size: number;
  tone: "white" | "pink" | "blush";
  kind?: "full" | "bud";
  tilt?: number;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  rotation: number;
  spin: number;
  color: string;
  shape: "petal" | "heart" | "spark";
};

const blooms: Bloom[] = [
  { x: 49, y: 13, size: 88, tone: "white", tilt: -5 },
  { x: 31, y: 24, size: 76, tone: "pink", tilt: -11 },
  { x: 68, y: 25, size: 80, tone: "blush", tilt: 8 },
  { x: 17, y: 38, size: 65, tone: "white", tilt: -12 },
  { x: 49, y: 38, size: 82, tone: "pink", tilt: 4 },
  { x: 82, y: 41, size: 66, tone: "white", tilt: 12 },
  { x: 30, y: 52, size: 70, tone: "blush", tilt: -3 },
  { x: 69, y: 54, size: 72, tone: "pink", tilt: 10 },
  { x: 9, y: 27, size: 38, tone: "pink", kind: "bud", tilt: -20 },
  { x: 88, y: 29, size: 40, tone: "blush", kind: "bud", tilt: 18 },
];

const petals = Array.from({ length: 12 });

function Flower({ bloom, index }: { bloom: Bloom; index: number }) {
  const flowerStyle = {
    "--flower-x": `${bloom.x}%`,
    "--flower-y": `${bloom.y}%`,
    "--flower-size": `${bloom.size}px`,
    "--flower-tilt": `${bloom.tilt ?? 0}deg`,
    "--flower-delay": `${index * -0.38}s`,
  } as React.CSSProperties;

  return (
    <div
      className={`flower flower--${bloom.tone} ${bloom.kind === "bud" ? "flower--bud" : ""}`}
      style={flowerStyle}
      aria-hidden="true"
    >
      {petals.map((_, petalIndex) => (
        <span
          className={`petal petal--${petalIndex < 7 ? "outer" : "inner"}`}
          style={{ "--petal-i": petalIndex } as React.CSSProperties}
          key={petalIndex}
        />
      ))}
      <span className="flower-heart" />
    </div>
  );
}

function drawHeart(context: CanvasRenderingContext2D, particle: Particle) {
  const size = particle.size;
  context.beginPath();
  context.moveTo(0, size * 0.3);
  context.bezierCurveTo(-size, -size * 0.35, -size * 0.48, -size, 0, -size * 0.48);
  context.bezierCurveTo(size * 0.48, -size, size, -size * 0.35, 0, size * 0.3);
  context.fill();
}

export function BouquetExperience() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const [accepted, setAccepted] = useState(false);
  const [blooming, setBlooming] = useState(false);

  const burst = useCallback((clientX?: number, clientY?: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const x = clientX ?? window.innerWidth * 0.69;
    const y = clientY ?? window.innerHeight * 0.48;
    const colors = ["#ffffff", "#fff3f7", "#f8bfd1", "#e994b2", "#f4dbe4"];
    const amount = reducedMotion ? 20 : 116;

    for (let i = 0; i < amount; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.4 + Math.random() * 5.4;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        size: 3 + Math.random() * 7,
        alpha: 1,
        life: 0,
        maxLife: 70 + Math.random() * 70,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.12,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: Math.random() > 0.58 ? "heart" : Math.random() > 0.35 ? "petal" : "spark",
      });
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    let frame = 0;
    let animationId = 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * ratio;
      canvas.height = window.innerHeight * ratio;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const seedAmbient = () => {
      const count = reducedMotion ? 12 : Math.min(52, Math.floor(window.innerWidth / 20));
      for (let i = 0; i < count; i += 1) {
        particlesRef.current.push({
          x: Math.random() * window.innerWidth,
          y: Math.random() * window.innerHeight,
          vx: (Math.random() - 0.5) * 0.16,
          vy: -(0.08 + Math.random() * 0.26),
          size: 1 + Math.random() * 3.4,
          alpha: 0.25 + Math.random() * 0.4,
          life: Math.random() * 800,
          maxLife: 900,
          rotation: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.018,
          color: Math.random() > 0.45 ? "#f3b7cb" : "#ffffff",
          shape: Math.random() > 0.7 ? "petal" : "spark",
        });
      }
    };

    const render = () => {
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      frame += 1;

      particlesRef.current = particlesRef.current.filter((particle) => {
        particle.life += 1;
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.rotation += particle.spin;

        const isBurst = particle.maxLife < 300;
        if (isBurst) {
          particle.vy += 0.035;
          particle.vx *= 0.994;
          particle.alpha = Math.max(0, 1 - particle.life / particle.maxLife);
        } else {
          particle.x += Math.sin((frame + particle.life) * 0.012) * 0.1;
          if (particle.y < -20) particle.y = window.innerHeight + 20;
          if (particle.x < -20) particle.x = window.innerWidth + 20;
          if (particle.x > window.innerWidth + 20) particle.x = -20;
        }

        context.save();
        context.translate(particle.x, particle.y);
        context.rotate(particle.rotation);
        context.globalAlpha = particle.alpha;
        context.fillStyle = particle.color;
        context.shadowColor = particle.color;
        context.shadowBlur = particle.shape === "spark" ? 10 : 2;

        if (particle.shape === "heart") {
          drawHeart(context, particle);
        } else if (particle.shape === "petal") {
          context.beginPath();
          context.ellipse(0, 0, particle.size * 0.54, particle.size, 0, 0, Math.PI * 2);
          context.fill();
        } else {
          context.beginPath();
          context.arc(0, 0, particle.size * 0.55, 0, Math.PI * 2);
          context.fill();
        }
        context.restore();
        return particle.life < particle.maxLife;
      });

      animationId = window.requestAnimationFrame(render);
    };

    resize();
    seedAmbient();
    window.addEventListener("resize", resize);
    render();
    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(animationId);
    };
  }, []);

  const acceptBouquet = (event: React.MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setAccepted(true);
    setBlooming(true);
    burst(rect.left + rect.width / 2, rect.top + rect.height / 2);
    window.setTimeout(() => setBlooming(false), 1300);
  };

  const touchBouquet = (event: React.MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setBlooming(true);
    burst(rect.left + rect.width / 2, rect.top + rect.height * 0.36);
    window.setTimeout(() => setBlooming(false), 1300);
  };

  return (
    <main className={`love-letter ${accepted ? "is-accepted" : ""}`}>
      <canvas ref={canvasRef} className="particle-canvas" aria-hidden="true" />
      <div className="ambient-glow ambient-glow--one" />
      <div className="ambient-glow ambient-glow--two" />

      <header className="topline">
        <span>七夕 · 2026</span>
        <span className="topline-mark" aria-hidden="true">✦</span>
        <span>TO ZIYI</span>
      </header>

      <section className="hero" aria-labelledby="love-title">
        <div className="letter-copy">
          <p className="eyebrow">A bouquet made of light</p>
          <h1 id="love-title">
            陈紫依，
            <span>七夕快乐</span>
          </h1>
          <p className="verse">
            想把八月的晚风、银河的微光，
            <br />
            和所有温柔的白与粉，都扎成一束送给你。
          </p>

          <div className="wish-card" aria-live="polite">
            <span className="wish-line" aria-hidden="true" />
            <p>{accepted ? "这束不会凋谢的花，从此被你珍藏。" : "愿你永远被爱意与花香轻轻拥抱。"}</p>
            <span className="signature">— 专属于陈紫依的花束</span>
          </div>

          <button className="accept-button" onClick={acceptBouquet} type="button">
            <span>{accepted ? "已珍藏这份心意" : "收下这束花"}</span>
            <span className="button-heart" aria-hidden="true">♡</span>
          </button>
        </div>

        <div className="bouquet-column">
          <button
            className={`bouquet ${blooming ? "is-blooming" : ""}`}
            onClick={touchBouquet}
            type="button"
            aria-label="轻触花束，让爱心和花瓣绽放"
          >
            <span className="stem stem--1" />
            <span className="stem stem--2" />
            <span className="stem stem--3" />
            <span className="stem stem--4" />
            <span className="stem stem--5" />
            <span className="leaf leaf--1" />
            <span className="leaf leaf--2" />
            <span className="leaf leaf--3" />
            <span className="leaf leaf--4" />
            <span className="sprig sprig--left"><i /><i /><i /><i /><i /></span>
            <span className="sprig sprig--right"><i /><i /><i /><i /></span>

            <span className="bouquet-halo" />
            {blooms.map((bloom, index) => (
              <Flower bloom={bloom} index={index} key={`${bloom.x}-${bloom.y}`} />
            ))}

            <span className="paper paper--back" />
            <span className="paper paper--left" />
            <span className="paper paper--right" />
            <span className="paper-fold" />
            <span className="ribbon ribbon--left" />
            <span className="ribbon ribbon--right" />
            <span className="ribbon-knot" />
            <span className="ribbon-tail ribbon-tail--left" />
            <span className="ribbon-tail ribbon-tail--right" />
          </button>
          <p className="touch-hint"><span aria-hidden="true">↟</span> 轻触花束，会有惊喜</p>
        </div>
      </section>

      <footer>
        <span>WHITE &amp; BLUSH</span>
        <span className="footer-heart" aria-hidden="true">♥</span>
        <span>只为你盛开</span>
      </footer>
    </main>
  );
}
