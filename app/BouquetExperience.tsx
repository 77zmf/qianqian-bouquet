"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

type FlowerSpec = {
  position: [number, number, number];
  scale: number;
  color: number;
  accent: number;
  twist: number;
};

const FLOWERS: FlowerSpec[] = [
  { position: [0, 2.18, 0.08], scale: 1.08, color: 0xfff8f2, accent: 0xe9c9c0, twist: 0.2 },
  { position: [-0.82, 1.92, -0.42], scale: 0.95, color: 0xe9b7c6, accent: 0xd294aa, twist: 1.1 },
  { position: [0.84, 1.98, -0.34], scale: 0.98, color: 0xfff6ef, accent: 0xe7c6bd, twist: 2.2 },
  { position: [-1.34, 1.38, -0.08], scale: 0.96, color: 0xf1ccd6, accent: 0xc98fa3, twist: 0.7 },
  { position: [-0.48, 1.42, 0.35], scale: 1.16, color: 0xfffaf5, accent: 0xe9d2ca, twist: 1.6 },
  { position: [0.52, 1.48, 0.42], scale: 1.12, color: 0xe9b3c3, accent: 0xca8aa1, twist: 2.7 },
  { position: [1.36, 1.37, -0.02], scale: 0.92, color: 0xfff8f2, accent: 0xe3c6bd, twist: 0.4 },
  { position: [-1.12, 0.78, 0.48], scale: 1.0, color: 0xfff6f0, accent: 0xe7c8c2, twist: 2.9 },
  { position: [-0.18, 0.73, 0.76], scale: 1.12, color: 0xe5adbf, accent: 0xc8849d, twist: 0.9 },
  { position: [0.86, 0.76, 0.54], scale: 1.0, color: 0xfffaf5, accent: 0xe6cbc4, twist: 1.9 },
  { position: [-0.56, 0.63, -0.86], scale: 0.92, color: 0xedc2cf, accent: 0xcf91a7, twist: 0.1 },
  { position: [0.45, 0.72, -0.92], scale: 0.96, color: 0xfff5ef, accent: 0xe5c5bd, twist: 1.2 },
  { position: [-1.08, 1.06, -0.8], scale: 0.86, color: 0xfff8f2, accent: 0xe4c7c0, twist: 2.3 },
  { position: [1.08, 1.05, -0.76], scale: 0.88, color: 0xe7b2c2, accent: 0xc98aa0, twist: 3.1 },
  { position: [0.03, 1.31, -1.08], scale: 0.9, color: 0xfff8f1, accent: 0xe4c4bb, twist: 0.55 },
];

function createPetalGeometry() {
  const geometry = new THREE.PlaneGeometry(1, 1, 12, 18);
  const positions = geometry.attributes.position as THREE.BufferAttribute;

  for (let index = 0; index < positions.count; index += 1) {
    const originalX = positions.getX(index);
    const v = positions.getY(index) + 0.5;
    const width = Math.pow(Math.sin(Math.PI * Math.min(0.98, v * 0.94 + 0.035)), 0.72);
    const x = originalX * width;
    const edgeCurl = Math.pow(Math.abs(originalX) * 2, 2.1) * 0.1 * v;
    const cup = Math.cos(originalX * Math.PI) * Math.sin(v * Math.PI) * 0.16 + edgeCurl;
    const tipCurl = Math.max(0, v - 0.72) * Math.max(0, v - 0.72) * 1.15;
    positions.setXYZ(index, x, v, cup - tipCurl);
  }

  geometry.computeVertexNormals();
  geometry.translate(0, -0.03, 0);
  return geometry;
}

function createLeafGeometry() {
  const geometry = new THREE.PlaneGeometry(1, 1, 8, 14);
  const positions = geometry.attributes.position as THREE.BufferAttribute;

  for (let index = 0; index < positions.count; index += 1) {
    const originalX = positions.getX(index);
    const v = positions.getY(index) + 0.5;
    const width = Math.pow(Math.sin(v * Math.PI), 0.76);
    positions.setXYZ(index, originalX * width, v, Math.cos(originalX * Math.PI) * Math.sin(v * Math.PI) * 0.08);
  }

  geometry.computeVertexNormals();
  return geometry;
}

function cylinderBetween(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  radialSegments = 8,
) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const length = direction.length();
  const geometry = new THREE.CylinderGeometry(radius * 0.86, radius, length, radialSegments, 1, false);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function createRose(
  spec: FlowerSpec,
  petalGeometry: THREE.BufferGeometry,
  materialCache: Map<number, THREE.MeshPhysicalMaterial>,
) {
  const flower = new THREE.Group();
  const baseColor = new THREE.Color(spec.color);
  const accentColor = new THREE.Color(spec.accent);

  const getMaterial = (color: number) => {
    const cached = materialCache.get(color);
    if (cached) return cached;
    const material = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.34,
      metalness: 0,
      clearcoat: 0.18,
      clearcoatRoughness: 0.42,
      sheen: 0.72,
      sheenColor: new THREE.Color(color).offsetHSL(0, -0.08, 0.09),
      sheenRoughness: 0.58,
      transmission: 0.045,
      thickness: 0.12,
      side: THREE.DoubleSide,
    });
    materialCache.set(color, material);
    return material;
  };

  const rings = [
    { count: 16, radius: 0.21, width: 0.66, height: 0.64, tilt: 0.03, z: -0.1 },
    { count: 12, radius: 0.15, width: 0.54, height: 0.58, tilt: 0.28, z: 0.02 },
    { count: 8, radius: 0.1, width: 0.4, height: 0.49, tilt: 0.58, z: 0.12 },
    { count: 5, radius: 0.045, width: 0.3, height: 0.39, tilt: 0.88, z: 0.2 },
  ];

  rings.forEach((ring, ringIndex) => {
    for (let petalIndex = 0; petalIndex < ring.count; petalIndex += 1) {
      const angle = (petalIndex / ring.count) * Math.PI * 2 + spec.twist + ringIndex * 0.37;
      const blend = (petalIndex % 4) / 5 + ringIndex * 0.07;
      const color = baseColor.clone().lerp(accentColor, Math.min(0.66, blend)).getHex();
      const petal = new THREE.Mesh(petalGeometry, getMaterial(color));
      const irregularity = 0.94 + Math.sin(petalIndex * 7.3 + spec.twist) * 0.055;
      petal.scale.set(ring.width * irregularity, ring.height * irregularity, 1);
      petal.position.set(Math.cos(angle) * ring.radius, Math.sin(angle) * ring.radius, ring.z);
      petal.rotateZ(angle - Math.PI / 2);
      petal.rotateX(ring.tilt + Math.sin(petalIndex * 3.1) * 0.045);
      flower.add(petal);
    }
  });

  const center = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 20, 14),
    getMaterial(accentColor.clone().lerp(new THREE.Color(0xd6b690), 0.26).getHex()),
  );
  center.scale.set(1, 1, 0.72);
  center.position.z = 0.22;
  flower.add(center);

  flower.position.set(...spec.position);
  flower.scale.setScalar(spec.scale);
  const position = new THREE.Vector3(...spec.position);
  const outward = new THREE.Vector3(position.x * 0.48, 0.22 + Math.max(0, position.y - 1.25) * 0.12, position.z);
  if (outward.lengthSq() < 0.12) outward.set(0, 0.24, 1);
  outward.normalize();
  flower.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), outward);
  return flower;
}

function addBouquetScene(scene: THREE.Scene) {
  const bouquet = new THREE.Group();
  bouquet.position.y = -0.35;
  scene.add(bouquet);

  const petalGeometry = createPetalGeometry();
  const leafGeometry = createLeafGeometry();
  const materialCache = new Map<number, THREE.MeshPhysicalMaterial>();
  const stemMaterial = new THREE.MeshStandardMaterial({ color: 0x405c51, roughness: 0.74, metalness: 0 });
  const leafMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x668277,
    roughness: 0.58,
    metalness: 0,
    clearcoat: 0.08,
    sheen: 0.18,
    sheenColor: new THREE.Color(0xa9bfb4),
    side: THREE.DoubleSide,
  });
  const tie = new THREE.Vector3(0, -0.82, 0);

  FLOWERS.forEach((spec, index) => {
    const flowerPosition = new THREE.Vector3(...spec.position);
    const rose = createRose(spec, petalGeometry, materialCache);
    bouquet.add(rose);

    const stemEnd = flowerPosition.clone().add(new THREE.Vector3(0, -0.16, 0));
    const stem = cylinderBetween(tie, stemEnd, 0.028, stemMaterial, 9);
    bouquet.add(stem);

    const direction = new THREE.Vector3().subVectors(stemEnd, tie);
    [0.42, 0.62].forEach((t, leafIndex) => {
      if ((index + leafIndex) % 3 === 1) return;
      const anchor = tie.clone().add(direction.clone().multiplyScalar(t));
      const leaf = new THREE.Mesh(leafGeometry, leafMaterial);
      const side = (index + leafIndex) % 2 ? 1 : -1;
      leaf.position.copy(anchor);
      leaf.scale.set(0.34 + (index % 3) * 0.035, 0.66 + leafIndex * 0.08, 1);
      leaf.rotation.set(0.28 * side, index * 0.72 + leafIndex * 1.9, side * (0.85 + index * 0.06));
      bouquet.add(leaf);
    });
  });

  const fillerMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xfff8ee,
    emissive: 0x49362e,
    emissiveIntensity: 0.35,
    roughness: 0.36,
    clearcoat: 0.22,
  });
  const fillerPositions: Array<[number, number, number]> = [
    [-1.72, 1.98, 0.3], [1.65, 2.02, 0.18], [-1.5, 1.62, -0.8], [1.45, 1.62, -0.72],
    [-0.42, 2.55, -0.42], [0.56, 2.46, -0.56], [-1.72, 1.16, 0.72], [1.68, 1.2, 0.68],
  ];

  fillerPositions.forEach((position, branchIndex) => {
    const end = new THREE.Vector3(...position);
    const branch = cylinderBetween(tie, end, 0.012, stemMaterial, 6);
    bouquet.add(branch);
    for (let budIndex = 0; budIndex < 7; budIndex += 1) {
      const angle = budIndex * 2.4 + branchIndex;
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.045 + (budIndex % 2) * 0.012, 10, 8), fillerMaterial);
      bud.position.copy(end).add(new THREE.Vector3(
        Math.cos(angle) * (0.12 + (budIndex % 3) * 0.045),
        Math.sin(angle * 0.8) * 0.13,
        Math.sin(angle) * (0.11 + (budIndex % 2) * 0.05),
      ));
      bouquet.add(bud);
    }
  });

  const paperMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xd9bdc8,
    roughness: 0.32,
    metalness: 0,
    transmission: 0.36,
    thickness: 0.08,
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const paperInnerMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xf4ebe5,
    roughness: 0.4,
    transmission: 0.24,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const paperOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 0.34, 2.34, 64, 1, true), paperMaterial);
  paperOuter.position.y = -0.05;
  paperOuter.rotation.y = 0.19;
  bouquet.add(paperOuter);
  const paperInner = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 0.3, 2.26, 64, 1, true), paperInnerMaterial);
  paperInner.position.y = 0.03;
  paperInner.rotation.y = -0.34;
  bouquet.add(paperInner);

  const rimMaterial = new THREE.MeshBasicMaterial({ color: 0xd7b6c2, transparent: true, opacity: 0.36 });
  const paperRim = new THREE.Mesh(new THREE.TorusGeometry(1.76, 0.012, 6, 96), rimMaterial);
  paperRim.position.y = 1.12;
  paperRim.rotation.x = Math.PI / 2;
  bouquet.add(paperRim);

  const ribbonMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xb9768d,
    roughness: 0.28,
    metalness: 0.04,
    sheen: 1,
    sheenColor: new THREE.Color(0xf2bdce),
    sheenRoughness: 0.34,
  });
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 16), ribbonMaterial);
  knot.position.set(0, -0.84, 0.4);
  knot.scale.set(1.25, 0.78, 0.62);
  bouquet.add(knot);

  const leftLoopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, -0.82, 0.39),
    new THREE.Vector3(-0.58, -0.53, 0.42),
    new THREE.Vector3(-0.84, -0.82, 0.32),
    new THREE.Vector3(-0.42, -1.02, 0.39),
    new THREE.Vector3(-0.02, -0.84, 0.4),
  ], true, "catmullrom", 0.45);
  const rightLoopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, -0.82, 0.39),
    new THREE.Vector3(0.58, -0.51, 0.42),
    new THREE.Vector3(0.82, -0.8, 0.33),
    new THREE.Vector3(0.4, -1.02, 0.39),
    new THREE.Vector3(0.02, -0.84, 0.4),
  ], true, "catmullrom", 0.45);
  [leftLoopCurve, rightLoopCurve].forEach((curve) => {
    bouquet.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.045, 10, true), ribbonMaterial));
  });
  const tailCurves = [
    new THREE.CatmullRomCurve3([new THREE.Vector3(-0.08, -0.92, 0.37), new THREE.Vector3(-0.28, -1.5, 0.4), new THREE.Vector3(-0.52, -2.02, 0.25)]),
    new THREE.CatmullRomCurve3([new THREE.Vector3(0.08, -0.92, 0.37), new THREE.Vector3(0.3, -1.46, 0.38), new THREE.Vector3(0.45, -2.08, 0.18)]),
  ];
  tailCurves.forEach((curve) => bouquet.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.032, 8, false), ribbonMaterial)));

  const sparkleCanvas = document.createElement("canvas");
  sparkleCanvas.width = 64;
  sparkleCanvas.height = 64;
  const sparkleContext = sparkleCanvas.getContext("2d");
  if (sparkleContext) {
    const gradient = sparkleContext.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.14, "rgba(255,240,228,.9)");
    gradient.addColorStop(0.45, "rgba(239,182,204,.28)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    sparkleContext.fillStyle = gradient;
    sparkleContext.fillRect(0, 0, 64, 64);
  }
  const sparkleTexture = new THREE.CanvasTexture(sparkleCanvas);
  const sparkleCount = 760;
  const positions = new Float32Array(sparkleCount * 3);
  for (let index = 0; index < sparkleCount; index += 1) {
    const radius = 2.1 + Math.random() * 3.8;
    const angle = Math.random() * Math.PI * 2;
    const height = -2.4 + Math.random() * 5.8;
    positions[index * 3] = Math.cos(angle) * radius * (0.65 + Math.random() * 0.5);
    positions[index * 3 + 1] = height;
    positions[index * 3 + 2] = Math.sin(angle) * radius * (0.65 + Math.random() * 0.5);
  }
  const sparkleGeometry = new THREE.BufferGeometry();
  sparkleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const sparkles = new THREE.Points(
    sparkleGeometry,
    new THREE.PointsMaterial({
      color: 0xffdce8,
      size: 0.105,
      map: sparkleTexture,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    }),
  );
  scene.add(sparkles);

  return { bouquet, sparkles };
}

export function BouquetExperience() {
  const mountRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [rotating, setRotating] = useState(true);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: THREE.WebGLRenderer | null = null;
    let composer: EffectComposer | null = null;
    let controls: OrbitControls | null = null;
    let animationId = 0;
    let resumeTimer = 0;
    let resizeObserver: ResizeObserver | null = null;

    try {
      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x09080c, 0.032);
      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
      camera.position.set(0.2, 0.62, 8.2);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      mount.appendChild(renderer.domElement);

      const ambient = new THREE.HemisphereLight(0xfff5ee, 0x140c16, 1.9);
      scene.add(ambient);
      const keyLight = new THREE.DirectionalLight(0xffeee6, 4.2);
      keyLight.position.set(4.5, 6.2, 5.8);
      scene.add(keyLight);
      const blushLight = new THREE.DirectionalLight(0xffa9c5, 2.6);
      blushLight.position.set(-5, 2.8, 3.2);
      scene.add(blushLight);
      const rimLight = new THREE.DirectionalLight(0xd7b88c, 3.2);
      rimLight.position.set(1.8, 3.5, -5.2);
      scene.add(rimLight);
      const baseLight = new THREE.PointLight(0xe6b7c7, 22, 10, 2);
      baseLight.position.set(0, -1.5, 2.8);
      scene.add(baseLight);

      const { bouquet, sparkles } = addBouquetScene(scene);

      controls = new OrbitControls(camera, renderer.domElement);
      controlsRef.current = controls;
      controls.target.set(0, 0.25, 0);
      controls.enableDamping = true;
      controls.dampingFactor = 0.055;
      controls.enablePan = false;
      controls.enableZoom = true;
      controls.minDistance = 5.9;
      controls.maxDistance = 10.2;
      controls.minPolarAngle = 0.42;
      controls.maxPolarAngle = Math.PI - 0.42;
      controls.autoRotate = !reducedMotion;
      controls.autoRotateSpeed = 0.72;
      controls.rotateSpeed = 0.62;
      controls.zoomSpeed = 0.7;
      controls.update();
      setRotating(!reducedMotion);

      const stopAutoRotate = () => {
        if (!controls) return;
        controls.autoRotate = false;
        setRotating(false);
        window.clearTimeout(resumeTimer);
      };
      const resumeAutoRotate = () => {
        if (reducedMotion) return;
        window.clearTimeout(resumeTimer);
        resumeTimer = window.setTimeout(() => {
          if (!controls) return;
          controls.autoRotate = true;
          setRotating(true);
        }, 5000);
      };
      controls.addEventListener("start", stopAutoRotate);
      controls.addEventListener("end", resumeAutoRotate);

      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.34, 0.5, 0.84));
      composer.addPass(new OutputPass());

      const resize = () => {
        if (!renderer || !composer) return;
        const width = Math.max(1, mount.clientWidth);
        const height = Math.max(1, mount.clientHeight);
        renderer.setSize(width, height, false);
        composer.setSize(width, height);
        camera.aspect = width / height;
        camera.fov = width < 680 ? 39 : 34;
        camera.updateProjectionMatrix();
      };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(mount);
      resize();

      const clock = new THREE.Clock();
      let firstFrame = true;
      const render = () => {
        const delta = Math.min(clock.getDelta(), 0.05);
        controls?.update(delta);
        const elapsed = clock.elapsedTime;
        bouquet.position.y = -0.35 + Math.sin(elapsed * 0.52) * 0.035;
        bouquet.rotation.z = Math.sin(elapsed * 0.37) * 0.012;
        sparkles.rotation.y = elapsed * 0.018;
        sparkles.rotation.x = Math.sin(elapsed * 0.07) * 0.04;
        composer?.render(delta);
        if (firstFrame) {
          firstFrame = false;
          setReady(true);
        }
        animationId = window.requestAnimationFrame(render);
      };
      render();

      return () => {
        window.clearTimeout(resumeTimer);
        window.cancelAnimationFrame(animationId);
        resizeObserver?.disconnect();
        controls?.dispose();
        controlsRef.current = null;
        composer?.dispose();
        scene.traverse((object) => {
          if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
            object.geometry?.dispose();
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material) => {
              if ("map" in material && material.map instanceof THREE.Texture) material.map.dispose();
              material.dispose();
            });
          }
        });
        renderer?.dispose();
        renderer?.domElement.remove();
      };
    } catch {
      setFailed(true);
      setReady(true);
      controlsRef.current = null;
      return () => {
        window.clearTimeout(resumeTimer);
        window.cancelAnimationFrame(animationId);
        resizeObserver?.disconnect();
        controls?.dispose();
        composer?.dispose();
        renderer?.dispose();
        renderer?.domElement.remove();
      };
    }
  }, []);

  const toggleRotation = () => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.autoRotate = !controls.autoRotate;
    setRotating(controls.autoRotate);
  };

  const resetView = () => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.reset();
    controls.autoRotate = true;
    setRotating(true);
  };

  return (
    <main className={`atelier ${ready ? "is-ready" : ""}`}>
      <div className="atelier-grain" aria-hidden="true" />
      <div className="atelier-glow atelier-glow--rose" aria-hidden="true" />
      <div className="atelier-glow atelier-glow--pearl" aria-hidden="true" />

      <header className="atelier-header">
        <div className="brand-orbit"><span>W</span></div>
        <p>QIXI · 2026</p>
        <div className="header-rule" />
        <p>FOR WAIWAI</p>
      </header>

      <section className="atelier-hero" aria-labelledby="bouquet-title">
        <div className="atelier-copy">
          <p className="edition"><span>ONE OF ONE</span> A living bouquet</p>
          <h1 id="bouquet-title">
            歪歪
            <span>七夕快乐</span>
          </h1>
          <p className="atelier-note">
            把温柔做成一束可以转动的花。<br />
            每一个角度，都在为你盛开。
          </p>
          <div className="bouquet-spec">
            <span>15 ROSES</span>
            <i />
            <span>360° BLOOM</span>
            <i />
            <span>FOREVER</span>
          </div>
        </div>

        <div className="bouquet-viewport-wrap">
          <div className="bouquet-viewport" ref={mountRef} aria-label="可旋转的完整三维花束" />
          <div className={`scene-loader ${ready ? "is-hidden" : ""}`} aria-live="polite">
            <span />
            <p>正在让花瓣盛开</p>
          </div>
          {failed && <p className="webgl-fallback">你的设备暂时无法显示 3D 花束，请换一个现代浏览器打开。</p>}
          <div className="orbit-guide" aria-hidden="true">
            <span className="orbit-guide__line" />
            <span className="orbit-guide__dot" />
            <span>DRAG TO ORBIT · 360°</span>
          </div>
        </div>

        <div className="scene-controls" aria-label="花束视角控制">
          <button type="button" onClick={toggleRotation} aria-pressed={rotating}>
            <span className={`control-status ${rotating ? "is-active" : ""}`} />
            {rotating ? "暂停旋转" : "继续旋转"}
          </button>
          <button type="button" onClick={resetView}>回到正面</button>
        </div>
      </section>

      <footer className="atelier-footer">
        <p>PEARL · BLUSH · EUCALYPTUS</p>
        <p>拖动查看完整花束 · 双指缩放</p>
      </footer>
    </main>
  );
}
