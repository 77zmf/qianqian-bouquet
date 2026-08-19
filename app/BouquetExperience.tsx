"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type ModelPoint = {
  mx: number;
  my: number;
  size: number;
  color: string;
  alpha: number;
  depth: number;
};

type Particle = ModelPoint & {
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  phase: number;
};

const PALETTE = {
  pearl: "#fffaf4",
  porcelain: "#eee9e5",
  blush: "#e7b6c5",
  roseMist: "#c98fa3",
  champagne: "#d7c1a8",
  eucalyptus: "#789088",
  sage: "#a4b2aa",
};

const flowers = [
  { x: -28, y: -235, r: 66, colors: [PALETTE.pearl, PALETTE.porcelain, PALETTE.champagne] },
  { x: -154, y: -176, r: 59, colors: [PALETTE.blush, PALETTE.roseMist, PALETTE.pearl] },
  { x: 94, y: -188, r: 72, colors: [PALETTE.blush, PALETTE.pearl, PALETTE.roseMist] },
  { x: 203, y: -133, r: 54, colors: [PALETTE.pearl, PALETTE.porcelain, PALETTE.blush] },
  { x: -220, y: -84, r: 48, colors: [PALETTE.pearl, PALETTE.porcelain, PALETTE.champagne] },
  { x: -74, y: -82, r: 75, colors: [PALETTE.pearl, PALETTE.blush, PALETTE.porcelain] },
  { x: 70, y: -73, r: 68, colors: [PALETTE.blush, PALETTE.roseMist, PALETTE.pearl] },
  { x: 184, y: -26, r: 51, colors: [PALETTE.pearl, PALETTE.porcelain, PALETTE.blush] },
  { x: -146, y: 16, r: 57, colors: [PALETTE.blush, PALETTE.pearl, PALETTE.roseMist] },
  { x: -4, y: 18, r: 67, colors: [PALETTE.pearl, PALETTE.champagne, PALETTE.blush] },
  { x: 108, y: 34, r: 56, colors: [PALETTE.blush, PALETTE.pearl, PALETTE.roseMist] },
];

function addLine(
  points: ModelPoint[],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  count: number,
  color: string,
  alpha = 0.58,
  spread = 1.8,
) {
  for (let i = 0; i < count; i += 1) {
    const t = i / Math.max(1, count - 1);
    points.push({
      mx: x1 + (x2 - x1) * t + (Math.random() - 0.5) * spread,
      my: y1 + (y2 - y1) * t + (Math.random() - 0.5) * spread,
      size: 0.7 + Math.random() * 1.05,
      color,
      alpha: alpha * (0.72 + Math.random() * 0.28),
      depth: Math.random(),
    });
  }
}

function addRose(points: ModelPoint[], cx: number, cy: number, radius: number, colors: string[]) {
  const rings = [
    { petals: 11, count: 88, start: 0.22, end: 1, spread: 0.3 },
    { petals: 8, count: 66, start: 0.12, end: 0.68, spread: 0.24 },
    { petals: 5, count: 38, start: 0.05, end: 0.38, spread: 0.2 },
  ];

  rings.forEach((ring, ringIndex) => {
    for (let i = 0; i < ring.count; i += 1) {
      const petal = i % ring.petals;
      const petalAngle = (petal / ring.petals) * Math.PI * 2 + ringIndex * 0.34;
      const along = ring.start + Math.pow(Math.random(), 0.68) * (ring.end - ring.start);
      const lateral = (Math.random() - 0.5) * radius * ring.spread * (1.08 - along * 0.3);
      const distance = radius * along;
      const x = Math.cos(petalAngle) * distance - Math.sin(petalAngle) * lateral;
      const y = Math.sin(petalAngle) * distance * 0.76 + Math.cos(petalAngle) * lateral * 0.74;
      const edgeLift = Math.sin(along * Math.PI) * radius * 0.04;
      points.push({
        mx: cx + x,
        my: cy + y - edgeLift,
        size: 0.85 + Math.random() * (ringIndex === 0 ? 1.5 : 1.9),
        color: colors[(petal + ringIndex) % colors.length],
        alpha: 0.56 + Math.random() * 0.42,
        depth: 0.42 + ringIndex * 0.18 + Math.random() * 0.18,
      });
    }
  });

  for (let i = 0; i < 20; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * radius * 0.13;
    points.push({
      mx: cx + Math.cos(angle) * distance,
      my: cy + Math.sin(angle) * distance,
      size: 1.5 + Math.random() * 1.7,
      color: i % 3 === 0 ? PALETTE.champagne : PALETTE.pearl,
      alpha: 0.88,
      depth: 0.95,
    });
  }
}

function addLeaf(points: ModelPoint[], cx: number, cy: number, rx: number, ry: number, rotation: number) {
  for (let i = 0; i < 42; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const fill = Math.sqrt(Math.random());
    const x = Math.cos(angle) * rx * fill;
    const y = Math.sin(angle) * ry * fill;
    points.push({
      mx: cx + x * Math.cos(rotation) - y * Math.sin(rotation),
      my: cy + x * Math.sin(rotation) + y * Math.cos(rotation),
      size: 0.75 + Math.random() * 1.2,
      color: Math.random() > 0.35 ? PALETTE.eucalyptus : PALETTE.sage,
      alpha: 0.34 + Math.random() * 0.32,
      depth: 0.18 + Math.random() * 0.25,
    });
  }
}

function addBabyBreath(points: ModelPoint[], x: number, y: number, lean: number) {
  addLine(points, 0, 115, x, y, 34, PALETTE.eucalyptus, 0.35, 1.2);
  for (let branch = 0; branch < 5; branch += 1) {
    const t = 0.28 + branch * 0.14;
    const bx = x * t;
    const by = 115 + (y - 115) * t;
    const endX = bx + lean * (26 + branch * 4);
    const endY = by - 16 - branch * 5;
    addLine(points, bx, by, endX, endY, 8, PALETTE.eucalyptus, 0.3, 1);
    for (let dot = 0; dot < 8; dot += 1) {
      points.push({
        mx: endX + (Math.random() - 0.5) * 15,
        my: endY + (Math.random() - 0.5) * 13,
        size: 1 + Math.random() * 1.65,
        color: Math.random() > 0.25 ? PALETTE.pearl : PALETTE.blush,
        alpha: 0.65 + Math.random() * 0.32,
        depth: 0.58 + Math.random() * 0.3,
      });
    }
  }
}

function createBouquetModel() {
  const points: ModelPoint[] = [];

  flowers.forEach((flower) => {
    addLine(points, 0, 112, flower.x * 0.84, flower.y + 8, 38, PALETTE.eucalyptus, 0.36, 1.8);
  });

  addLeaf(points, -122, 78, 50, 14, -0.46);
  addLeaf(points, 91, 92, 49, 14, 3.58);
  addLeaf(points, -182, -2, 42, 12, -0.72);
  addLeaf(points, 150, 10, 46, 13, 3.78);
  addLeaf(points, -92, -124, 37, 11, -0.48);
  addLeaf(points, 126, -116, 40, 11, 3.55);

  addBabyBreath(points, -252, -222, -1);
  addBabyBreath(points, 250, -194, 1);

  flowers.forEach((flower) => addRose(points, flower.x, flower.y, flower.r, flower.colors));

  addLine(points, -250, 30, -115, 250, 80, PALETTE.champagne, 0.24, 2.6);
  addLine(points, -115, 250, 0, 132, 48, PALETTE.champagne, 0.2, 2.2);
  addLine(points, 250, 38, 112, 250, 80, PALETTE.porcelain, 0.24, 2.6);
  addLine(points, 112, 250, 0, 132, 48, PALETTE.porcelain, 0.2, 2.2);
  addLine(points, -250, 30, 0, 132, 54, PALETTE.porcelain, 0.16, 3.5);
  addLine(points, 250, 38, 0, 132, 54, PALETTE.blush, 0.14, 3.5);

  for (let i = 0; i < 120; i += 1) {
    const t = (i / 119) * Math.PI * 2;
    const radius = 17 + 39 * Math.cos(t);
    points.push({
      mx: Math.cos(t) * radius,
      my: 128 + Math.sin(t) * radius * 0.55,
      size: 0.9 + Math.random() * 1.2,
      color: i % 3 ? PALETTE.blush : PALETTE.champagne,
      alpha: 0.52 + Math.random() * 0.34,
      depth: 0.8,
    });
  }

  addLine(points, -7, 143, -35, 264, 42, PALETTE.roseMist, 0.56, 2.2);
  addLine(points, 7, 143, 38, 264, 42, PALETTE.blush, 0.5, 2.2);

  return points;
}

function getScene(width: number, height: number) {
  if (width < 820) {
    return {
      centerX: width * 0.5,
      centerY: Math.min(306, height * 0.34),
      scale: Math.min(0.75, width / 560),
    };
  }

  return {
    centerX: width * 0.71,
    centerY: height * 0.5,
    scale: Math.min(1.12, Math.max(0.72, Math.min(width / 1320, height / 820))),
  };
}

export function BouquetExperience() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const sceneRef = useRef({ centerX: 0, centerY: 0, scale: 1 });
  const pointerRef = useRef({ x: -1000, y: -1000, active: false });
  const [accepted, setAccepted] = useState(false);
  const [scattered, setScattered] = useState(false);

  const scatter = useCallback(() => {
    const scene = sceneRef.current;
    particlesRef.current.forEach((particle) => {
      const angle = Math.atan2(particle.y - scene.centerY, particle.x - scene.centerX) + (Math.random() - 0.5) * 1.1;
      const force = 4 + Math.random() * 9;
      particle.vx += Math.cos(angle) * force;
      particle.vy += Math.sin(angle) * force;
    });
    setScattered(true);
    window.setTimeout(() => setScattered(false), 1300);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const model = createBouquetModel();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let animationId = 0;
    let frame = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const placeTargets = () => {
      const scene = getScene(width, height);
      sceneRef.current = scene;
      particlesRef.current.forEach((particle) => {
        particle.tx = scene.centerX + particle.mx * scene.scale;
        particle.ty = scene.centerY + particle.my * scene.scale;
      });
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      placeTargets();
    };

    const initialScene = getScene(width, height);
    sceneRef.current = initialScene;
    particlesRef.current = model.map((point) => {
      const targetX = initialScene.centerX + point.mx * initialScene.scale;
      const targetY = initialScene.centerY + point.my * initialScene.scale;
      const angle = Math.random() * Math.PI * 2;
      const distance = 160 + Math.random() * Math.max(width, height) * 0.62;
      return {
        ...point,
        x: targetX + Math.cos(angle) * distance,
        y: targetY + Math.sin(angle) * distance,
        tx: targetX,
        ty: targetY,
        vx: 0,
        vy: 0,
        phase: Math.random() * Math.PI * 2,
      };
    });

    const onPointerMove = (event: PointerEvent) => {
      pointerRef.current = { x: event.clientX, y: event.clientY, active: true };
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    const render = () => {
      frame += 1;
      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = "lighter";
      const pointer = pointerRef.current;

      particlesRef.current.forEach((particle, index) => {
        const breathe = reducedMotion ? 0 : Math.sin(frame * 0.012 + particle.phase) * (0.45 + particle.depth * 0.85);
        const targetX = particle.tx + breathe;
        const targetY = particle.ty + Math.cos(frame * 0.009 + particle.phase) * (0.3 + particle.depth * 0.7);
        particle.vx += (targetX - particle.x) * (reducedMotion ? 0.07 : 0.018 + particle.depth * 0.004);
        particle.vy += (targetY - particle.y) * (reducedMotion ? 0.07 : 0.018 + particle.depth * 0.004);

        if (pointer.active && !reducedMotion) {
          const dx = particle.x - pointer.x;
          const dy = particle.y - pointer.y;
          const distanceSquared = dx * dx + dy * dy;
          const radius = 105;
          if (distanceSquared < radius * radius && distanceSquared > 0.1) {
            const distance = Math.sqrt(distanceSquared);
            const force = (1 - distance / radius) * 1.65;
            particle.vx += (dx / distance) * force;
            particle.vy += (dy / distance) * force;
          }
        }

        particle.vx *= reducedMotion ? 0.78 : 0.91;
        particle.vy *= reducedMotion ? 0.78 : 0.91;
        particle.x += particle.vx;
        particle.y += particle.vy;

        const pulse = reducedMotion ? 1 : 0.78 + Math.sin(frame * 0.021 + particle.phase) * 0.22;
        const size = particle.size * sceneRef.current.scale * (0.84 + particle.depth * 0.34);
        context.globalAlpha = particle.alpha * pulse;
        context.fillStyle = particle.color;

        if (particle.depth > 0.82 && index % 5 === 0) {
          context.shadowColor = particle.color;
          context.shadowBlur = 10 * sceneRef.current.scale;
        } else {
          context.shadowBlur = 0;
        }

        context.beginPath();
        context.arc(particle.x, particle.y, Math.max(0.48, size), 0, Math.PI * 2);
        context.fill();

        if (particle.depth > 0.92 && index % 11 === 0) {
          context.globalAlpha = particle.alpha * 0.34;
          context.beginPath();
          context.arc(particle.x, particle.y, size * 3.7, 0, Math.PI * 2);
          context.fill();
        }
      });

      context.shadowBlur = 0;
      context.globalCompositeOperation = "source-over";
      animationId = window.requestAnimationFrame(render);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);
    render();

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      window.cancelAnimationFrame(animationId);
    };
  }, []);

  const accept = () => {
    setAccepted(true);
    scatter();
  };

  return (
    <main className={`night-garden ${accepted ? "is-accepted" : ""}`}>
      <canvas ref={canvasRef} className="particle-field" aria-hidden="true" />
      <div className="atmosphere atmosphere--rose" aria-hidden="true" />
      <div className="atmosphere atmosphere--pearl" aria-hidden="true" />
      <div className="orbital orbital--one" aria-hidden="true" />
      <div className="orbital orbital--two" aria-hidden="true" />

      <header className="site-header">
        <div className="monogram" aria-hidden="true">Z</div>
        <p>QIXI · 2026</p>
        <div className="header-line" />
        <p>FOR CHEN ZIYI</p>
      </header>

      <section className="hero-shell" aria-labelledby="love-title">
        <div className="editorial-copy">
          <p className="kicker"><span>07 / 07</span> A bouquet of light</p>
          <h1 id="love-title">
            陈紫依
            <span>七夕快乐</span>
          </h1>
          <p className="love-note">
            把银河拆成万千微光，<br />
            聚成一束永不凋谢的花，送给你。
          </p>

          <button className="collect-button" onClick={accept} type="button">
            <span>{accepted ? "这束光，已经属于你" : "收下这束光"}</span>
            <i aria-hidden="true">↗</i>
          </button>

          <p className="private-signature">只为陈紫依盛开</p>
        </div>

        <button
          className={`particle-trigger ${scattered ? "is-scattered" : ""}`}
          onClick={scatter}
          type="button"
          aria-label="触碰粒子花束，让粒子散开并重新聚合"
        >
          <span className="trigger-index">01</span>
          <span className="trigger-copy">TOUCH TO BLOOM</span>
          <span className="trigger-dot" aria-hidden="true" />
        </button>
      </section>

      <footer className="site-footer">
        <p>PEARL · BLUSH · CHAMPAGNE</p>
        <p className="footer-message">Every particle, a little piece of love.</p>
      </footer>
    </main>
  );
}
