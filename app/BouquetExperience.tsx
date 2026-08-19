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

type ParticleBuilder = {
  positions: number[];
  colors: number[];
  sizes: number[];
  alphas: number[];
  phases: number[];
  drifts: number[];
  scatters: number[];
  glows: number[];
  random: () => number;
};

type ParticleOptions = {
  size?: number;
  alpha?: number;
  drift?: number;
  scatter?: number;
  glow?: number;
};

const FLOWERS: FlowerSpec[] = [
  { position: [0, 2.18, 0.08], scale: 1.08, color: 0xfff8f2, accent: 0xe9c9c0, twist: 0.2 },
  { position: [-0.82, 1.92, -0.42], scale: 0.95, color: 0xe9b7c6, accent: 0xd294aa, twist: 1.1 },
  { position: [0.84, 1.98, -0.34], scale: 0.98, color: 0xfff6ef, accent: 0xe7c6bd, twist: 2.2 },
  { position: [-1.34, 1.38, -0.08], scale: 0.96, color: 0xf1ccd6, accent: 0xc98fa3, twist: 0.7 },
  { position: [-0.48, 1.42, 0.35], scale: 1.16, color: 0xfffaf5, accent: 0xe9d2ca, twist: 1.6 },
  { position: [0.52, 1.48, 0.42], scale: 1.12, color: 0xe9b3c3, accent: 0xca8aa1, twist: 2.7 },
  { position: [1.36, 1.37, -0.02], scale: 0.92, color: 0xfff8f2, accent: 0xe3c6bd, twist: 0.4 },
  { position: [-1.12, 0.78, 0.48], scale: 1, color: 0xfff6f0, accent: 0xe7c8c2, twist: 2.9 },
  { position: [-0.18, 0.73, 0.76], scale: 1.12, color: 0xe5adbf, accent: 0xc8849d, twist: 0.9 },
  { position: [0.86, 0.76, 0.54], scale: 1, color: 0xfffaf5, accent: 0xe6cbc4, twist: 1.9 },
  { position: [-0.56, 0.63, -0.86], scale: 0.92, color: 0xedc2cf, accent: 0xcf91a7, twist: 0.1 },
  { position: [0.45, 0.72, -0.92], scale: 0.96, color: 0xfff5ef, accent: 0xe5c5bd, twist: 1.2 },
  { position: [-1.08, 1.06, -0.8], scale: 0.86, color: 0xfff8f2, accent: 0xe4c7c0, twist: 2.3 },
  { position: [1.08, 1.05, -0.76], scale: 0.88, color: 0xe7b2c2, accent: 0xc98aa0, twist: 3.1 },
  { position: [0.03, 1.31, -1.08], scale: 0.9, color: 0xfff8f1, accent: 0xe4c4bb, twist: 0.55 },
  { position: [-1.48, 1.78, 0.28], scale: 0.82, color: 0xe0acbd, accent: 0xb97891, twist: 1.84 },
  { position: [1.48, 1.77, 0.32], scale: 0.84, color: 0xfff7f1, accent: 0xdec0b9, twist: 0.94 },
  { position: [-0.02, 1.88, 0.92], scale: 0.88, color: 0xf0cbd5, accent: 0xc6889f, twist: 2.46 },
  { position: [0.02, 0.74, -1.34], scale: 0.78, color: 0xfff8f3, accent: 0xdec2bc, twist: 1.37 },
];

const FILLER_POSITIONS: Array<[number, number, number]> = [
  [-1.72, 1.98, 0.3], [1.65, 2.02, 0.18], [-1.5, 1.62, -0.8], [1.45, 1.62, -0.72],
  [-0.42, 2.55, -0.42], [0.56, 2.46, -0.56], [-1.72, 1.16, 0.72], [1.68, 1.2, 0.68],
];

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uReveal;
  uniform float uDisperse;
  uniform float uPixelRatio;

  attribute float aSize;
  attribute float aAlpha;
  attribute float aPhase;
  attribute vec3 aDrift;
  attribute vec3 aScatter;
  attribute float aGlow;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlow;

  void main() {
    float introScatter = pow(1.0 - uReveal, 1.7) * 0.38;
    float scatterStrength = introScatter + uDisperse;
    float pulse = 1.0 + sin(uTime * 1.9635) * 0.03;
    vec3 transformed = position * pulse + aScatter * scatterStrength;
    float steppedTime = floor(uTime / 0.16) * 0.16;
    vec3 flutter = vec3(
      sin(steppedTime * 2.15 + aPhase),
      cos(steppedTime * 2.63 + aPhase * 1.37),
      sin(steppedTime * 3.08 + aPhase * 0.71)
    );
    transformed += aDrift * flutter * (0.44 + uDisperse * 0.42);

    vec4 viewPosition = modelViewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * viewPosition;
    gl_PointSize = clamp(aSize * uPixelRatio * (300.0 / max(1.0, -viewPosition.z)), 1.0, 8.0);

    vColor = color;
    vAlpha = aAlpha * (0.78 + 0.22 * sin(aPhase + uTime * (1.4 + aGlow * 0.6)));
    vGlow = aGlow;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlow;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);
    float distanceToCenter = length(centered);
    if (distanceToCenter > 0.5) discard;

    float grain = smoothstep(0.5, 0.08, distanceToCenter);
    float core = smoothstep(0.24, 0.0, distanceToCenter);
    float alpha = vAlpha * (grain * 0.58 + core * (0.24 + vGlow * 0.12));
    vec3 light = vColor * (0.58 + core * (0.68 + vGlow * 0.18));
    gl_FragColor = vec4(light, alpha);
  }
`;

function mulberry32(seed: number) {
  return () => {
    let value = seed += 0x6d2b79f5;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function createBuilder(): ParticleBuilder {
  return {
    positions: [], colors: [], sizes: [], alphas: [], phases: [], drifts: [], scatters: [], glows: [],
    random: mulberry32(0x77a18b3),
  };
}

function randomUnitVector(random: () => number) {
  const z = random() * 2 - 1;
  const angle = random() * Math.PI * 2;
  const radius = Math.sqrt(Math.max(0, 1 - z * z));
  return new THREE.Vector3(Math.cos(angle) * radius, z, Math.sin(angle) * radius);
}

function addParticle(builder: ParticleBuilder, position: THREE.Vector3, color: THREE.Color, options: ParticleOptions = {}) {
  const random = builder.random;
  const driftStrength = options.drift ?? 0.11;
  const scatterStrength = options.scatter ?? 1;
  const drift = randomUnitVector(random).multiplyScalar(driftStrength * (0.45 + random() * 0.8));
  const scatter = randomUnitVector(random).multiplyScalar(scatterStrength * (2 + random() * 3.8));
  scatter.add(position.clone().normalize().multiplyScalar(scatterStrength * random() * 1.15));

  builder.positions.push(position.x, position.y, position.z);
  builder.colors.push(color.r, color.g, color.b);
  builder.sizes.push((options.size ?? 0.055) * (0.78 + random() * 0.5));
  builder.alphas.push((options.alpha ?? 0.82) * (0.8 + random() * 0.2));
  builder.phases.push(random() * Math.PI * 2);
  builder.drifts.push(drift.x, drift.y, drift.z);
  builder.scatters.push(scatter.x, scatter.y, scatter.z);
  builder.glows.push(options.glow ?? 0.04);
}

function flowerQuaternion(spec: FlowerSpec) {
  const position = new THREE.Vector3(...spec.position);
  const outward = new THREE.Vector3(
    position.x * 0.3,
    0.2 + Math.max(0, position.y - 1.25) * 0.1,
    0.82 + position.z * 0.2,
  );
  if (outward.lengthSq() < 0.12) outward.set(0, 0.24, 1);
  return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), outward.normalize());
}

function addRoseParticles(builder: ParticleBuilder, spec: FlowerSpec, quality: number) {
  const random = builder.random;
  const baseColor = new THREE.Color(spec.color).lerp(new THREE.Color(0xe9c6c1), 0.34);
  const accentColor = new THREE.Color(spec.accent).lerp(new THREE.Color(0xc97875), 0.32);
  const transform = flowerQuaternion(spec);
  const flowerPosition = new THREE.Vector3(...spec.position);
  const rings = [
    { count: 15, radius: 0.21, width: 0.7, height: 0.66, tilt: 0.02, z: -0.11, samples: 62, haze: 0.12 },
    { count: 12, radius: 0.15, width: 0.57, height: 0.6, tilt: 0.28, z: 0.01, samples: 66, haze: 0.1 },
    { count: 8, radius: 0.09, width: 0.44, height: 0.52, tilt: 0.58, z: 0.13, samples: 72, haze: 0.08 },
    { count: 5, radius: 0.04, width: 0.32, height: 0.42, tilt: 0.86, z: 0.22, samples: 78, haze: 0.065 },
  ];

  rings.forEach((ring, ringIndex) => {
    for (let petalIndex = 0; petalIndex < ring.count; petalIndex += 1) {
      const angle = (petalIndex / ring.count) * Math.PI * 2 + spec.twist + ringIndex * 0.37;
      const petalColor = baseColor.clone().lerp(
        accentColor,
        Math.min(0.68, ringIndex * 0.14 + (petalIndex % 4) * 0.07),
      );
      const sampleCount = Math.max(12, Math.floor(ring.samples * quality));
      const irregularity = 0.94 + Math.sin(petalIndex * 7.3 + spec.twist) * 0.055;

      const createPetalPoint = (u: number, v: number) => {
        const widthProfile = Math.pow(Math.sin(Math.PI * Math.min(0.98, v * 0.94 + 0.035)), 0.72);
        const x = u * widthProfile * ring.width * 0.5 * irregularity;
        const y = v * ring.height * irregularity;
        const edgeCurl = Math.pow(Math.abs(u), 2) * 0.11 * v;
        const cup = Math.cos(u * Math.PI * 0.5) * Math.sin(v * Math.PI) * 0.17 + edgeCurl;
        const tipCurl = Math.pow(Math.max(0, v - 0.72), 2) * 1.18;
        const point = new THREE.Vector3(x, y, cup - tipCurl);
        point.applyAxisAngle(new THREE.Vector3(1, 0, 0), ring.tilt);
        point.applyAxisAngle(new THREE.Vector3(0, 0, 1), angle - Math.PI / 2);
        point.add(new THREE.Vector3(Math.cos(angle) * ring.radius, Math.sin(angle) * ring.radius, ring.z));
        return point.multiplyScalar(spec.scale).applyQuaternion(transform).add(flowerPosition);
      };

      for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex += 1) {
        const v = Math.pow(random(), 0.82);
        const u = random() * 2 - 1;
        const point = createPetalPoint(u, v);
        const diffusion = Math.pow(random(), 3.1) * ring.haze;
        point.add(randomUnitVector(random).multiplyScalar(diffusion));
      const shade = petalColor.clone().offsetHSL(0, -0.02 + random() * 0.03, -0.035 + random() * 0.07);
        addParticle(builder, point, shade, {
          size: 0.023 + random() * 0.012,
          alpha: 0.34 + ringIndex * 0.035,
          drift: 0.03 + ring.haze * 0.1,
          glow: 0.08 + random() * 0.16,
        });
        if (random() < 0.34) {
          const mistPoint = point.clone().add(randomUnitVector(random).multiplyScalar(0.035 + random() * ring.haze));
          addParticle(builder, mistPoint, shade.clone().lerp(new THREE.Color(0xffeee8), 0.28), {
            size: 0.016 + random() * 0.008,
            alpha: 0.12,
            drift: 0.12,
            glow: 0.04,
          });
        }
      }
    }
  });

  const centerColor = accentColor.clone().lerp(new THREE.Color(0xe9c6aa), 0.3);
  const centerCount = Math.floor(230 * quality);
  for (let index = 0; index < centerCount; index += 1) {
    const radius = Math.sqrt(random()) * 0.17;
    const angle = index * 2.39996 + spec.twist;
    const point = new THREE.Vector3(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
      0.21 + Math.sqrt(Math.max(0, 0.0289 - radius * radius)) * 0.6,
    );
    point.multiplyScalar(spec.scale).applyQuaternion(transform).add(flowerPosition);
    point.add(randomUnitVector(random).multiplyScalar(Math.pow(random(), 2.4) * 0.07));
    addParticle(builder, point, centerColor, {
      size: 0.02 + random() * 0.012,
      alpha: 0.48,
      drift: 0.12,
      glow: 0.18 + random() * 0.24,
    });
  }
}

function addCylinderParticles(
  builder: ParticleBuilder,
  start: THREE.Vector3,
  end: THREE.Vector3,
  radius: number,
  color: THREE.Color,
  count: number,
  options: ParticleOptions = {},
) {
  const random = builder.random;
  const direction = new THREE.Vector3().subVectors(end, start);
  const helper = Math.abs(direction.clone().normalize().y) > 0.85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const sideA = new THREE.Vector3().crossVectors(direction, helper).normalize();
  const sideB = new THREE.Vector3().crossVectors(direction, sideA).normalize();

  for (let index = 0; index < count; index += 1) {
    const t = random();
    const angle = random() * Math.PI * 2;
    const point = start.clone().lerp(end, t)
      .addScaledVector(sideA, Math.cos(angle) * radius)
      .addScaledVector(sideB, Math.sin(angle) * radius);
    addParticle(builder, point, color, options);
  }
}

function addLeafParticles(
  builder: ParticleBuilder,
  anchor: THREE.Vector3,
  direction: THREE.Vector3,
  color: THREE.Color,
  count: number,
  scale = 1,
) {
  const random = builder.random;
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  const createLeafPoint = (u: number, v: number) => {
    const width = Math.pow(Math.sin(v * Math.PI), 0.74) * 0.2 * scale;
    return new THREE.Vector3(
      u * width,
      v * 0.72 * scale,
      Math.cos(u * Math.PI * 0.5) * Math.sin(v * Math.PI) * 0.08 * scale,
    ).applyQuaternion(quaternion).add(anchor);
  };
  for (let index = 0; index < count; index += 1) {
    const v = random();
    const u = random() * 2 - 1;
    addParticle(builder, createLeafPoint(u, v), color.clone().offsetHSL(0, 0, -0.035 + random() * 0.07), {
      size: 0.022 + random() * 0.01, alpha: 0.3, drift: 0.11, glow: 0.05,
    });
  }
}

function addSphereParticles(
  builder: ParticleBuilder,
  center: THREE.Vector3,
  radii: THREE.Vector3,
  color: THREE.Color,
  count: number,
  options: ParticleOptions = {},
) {
  const random = builder.random;
  for (let index = 0; index < count; index += 1) {
    const direction = randomUnitVector(random);
    const depth = Math.pow(random(), 0.22);
    addParticle(builder, direction.multiply(radii).multiplyScalar(depth).add(center), color, options);
  }
}

function addWrapperParticles(builder: ParticleBuilder, quality: number) {
  const random = builder.random;
  const panelColors = [0xe9c6c1, 0xd8aaa4, 0xcfa09c, 0xead4cf, 0xb68d8a, 0xdfb8b2, 0xc9aaa6];
  const panelAngles = [-0.18, 0.72, 1.62, 2.5, 3.35, 4.22, 5.18];

  panelAngles.forEach((angle, panelIndex) => {
    const color = new THREE.Color(panelColors[panelIndex]);
    const normal = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const tangent = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    const topCenter = new THREE.Vector3(normal.x * (1.42 + panelIndex % 2 * 0.08), 1.08, normal.z * (1.42 + panelIndex % 2 * 0.08));
    const base = new THREE.Vector3(normal.x * 0.23, -1.48, normal.z * 0.23);
    const halfWidth = 0.66 + (panelIndex % 3) * 0.08;
    const faceCount = Math.floor(760 * quality);

    for (let index = 0; index < faceCount; index += 1) {
      const t = Math.pow(random(), 0.82);
      const across = random() * 2 - 1;
      const point = base.clone().lerp(topCenter, t)
        .addScaledVector(tangent, across * halfWidth * Math.pow(t, 0.78))
        .addScaledVector(normal, Math.sin(t * Math.PI) * (0.04 + panelIndex % 2 * 0.018));
      point.y += Math.sin(across * Math.PI) * 0.035 * t;
      addParticle(builder, point, color.clone().offsetHSL(0, -0.01, -0.035 + random() * 0.07), {
        size: 0.023,
        alpha: 0.11 + (panelIndex % 2) * 0.025,
        drift: 0.075,
        scatter: 0.82,
      });
    }

    const edgeColor = color.clone().lerp(new THREE.Color(0xfff4ee), 0.48);
    const edgeCount = Math.floor(150 * quality);
    [-1, 1].forEach((side) => {
      for (let index = 0; index < edgeCount; index += 1) {
        const t = index / Math.max(1, edgeCount - 1);
        const point = base.clone().lerp(topCenter, t)
          .addScaledVector(tangent, side * halfWidth * Math.pow(t, 0.78))
          .addScaledVector(normal, Math.sin(t * Math.PI) * 0.05);
        addParticle(builder, point, edgeColor, { size: 0.025, alpha: 0.27, drift: 0.07, glow: 0.08 });
      }
    });

    const topEdgeCount = Math.floor(180 * quality);
    for (let index = 0; index < topEdgeCount; index += 1) {
      const across = THREE.MathUtils.lerp(-1, 1, index / Math.max(1, topEdgeCount - 1));
      const point = topCenter.clone().addScaledVector(tangent, across * halfWidth);
      point.y += Math.sin(across * Math.PI) * 0.04;
      addParticle(builder, point, edgeColor, { size: 0.027, alpha: 0.32, drift: 0.075, glow: 0.1 });
    }
  });

  const champagne = new THREE.Color(0xcbb798);
  const spiralCount = Math.floor(620 * quality);
  for (let index = 0; index < spiralCount; index += 1) {
    const t = index / Math.max(1, spiralCount - 1);
    const y = THREE.MathUtils.lerp(-1.42, 0.96, t);
    const angle = 0.2 + t * Math.PI * 3.1;
    const radius = THREE.MathUtils.lerp(0.28, 1.45, t);
    addParticle(builder, new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius), champagne, {
      size: 0.034, alpha: 0.38, drift: 0.02, glow: 0.28,
    });
  }
}

function addGuideFrameParticles(builder: ParticleBuilder, quality: number) {
  const corners = [
    new THREE.Vector3(-2.2, -2.05, -2.2), new THREE.Vector3(2.2, -2.05, -2.2),
    new THREE.Vector3(-2.2, 2.82, -2.2), new THREE.Vector3(2.2, 2.82, -2.2),
    new THREE.Vector3(-2.2, -2.05, 2.2), new THREE.Vector3(2.2, -2.05, 2.2),
    new THREE.Vector3(-2.2, 2.82, 2.2), new THREE.Vector3(2.2, 2.82, 2.2),
  ];
  const edges = [
    [0, 1], [0, 2], [1, 3], [2, 3], [4, 5], [4, 6], [5, 7], [6, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const color = new THREE.Color(0x92939a);
  const edgeCount = Math.floor(92 * quality);
  edges.forEach(([startIndex, endIndex]) => {
    for (let index = 0; index < edgeCount; index += 1) {
      const t = index / Math.max(1, edgeCount - 1);
      addParticle(builder, corners[startIndex].clone().lerp(corners[endIndex], t), color, {
        size: 0.014,
        alpha: 0.11,
        drift: 0.006,
        scatter: 0.38,
        glow: 0,
      });
    }
  });
}

function addTubeParticles(
  builder: ParticleBuilder,
  curve: THREE.CatmullRomCurve3,
  radius: number,
  color: THREE.Color,
  count: number,
  options: ParticleOptions = {},
) {
  const random = builder.random;
  for (let index = 0; index < count; index += 1) {
    const t = random();
    const center = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const helper = Math.abs(tangent.y) > 0.82 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const sideA = new THREE.Vector3().crossVectors(tangent, helper).normalize();
    const sideB = new THREE.Vector3().crossVectors(tangent, sideA).normalize();
    const angle = random() * Math.PI * 2;
    const depth = Math.sqrt(random()) * radius;
    const point = center.addScaledVector(sideA, Math.cos(angle) * depth).addScaledVector(sideB, Math.sin(angle) * depth);
    addParticle(builder, point, color, options);
  }
}

function createParticleBouquet(quality: number) {
  const builder = createBuilder();
  const tie = new THREE.Vector3(0, -0.82, 0);
  const stemColor = new THREE.Color(0x70464b);
  const leafColor = new THREE.Color(0xa99a91);
  const fillerColor = new THREE.Color(0xe9c6c1);

  FLOWERS.forEach((spec, flowerIndex) => {
    addRoseParticles(builder, spec, quality);
    const stemEnd = new THREE.Vector3(...spec.position).add(new THREE.Vector3(0, -0.16, 0));
    addCylinderParticles(builder, tie, stemEnd, 0.026, stemColor, Math.floor(150 * quality), {
      size: 0.023, alpha: 0.42, drift: 0.1, glow: 0.03,
    });

    const stemDirection = new THREE.Vector3().subVectors(stemEnd, tie);
    [0.42, 0.62].forEach((t, leafIndex) => {
      if ((flowerIndex + leafIndex) % 3 === 1) return;
      const anchor = tie.clone().add(stemDirection.clone().multiplyScalar(t));
      const side = (flowerIndex + leafIndex) % 2 ? 1 : -1;
      const outward = new THREE.Vector3(
        side * (0.42 + (flowerIndex % 3) * 0.08),
        0.48 + leafIndex * 0.12,
        Math.sin(flowerIndex * 1.67 + leafIndex) * 0.6,
      );
      addLeafParticles(builder, anchor, outward, leafColor, Math.floor(145 * quality), 0.92 + (flowerIndex % 3) * 0.07);
    });
  });

  FILLER_POSITIONS.forEach((position, branchIndex) => {
    const end = new THREE.Vector3(...position);
    addCylinderParticles(builder, tie, end, 0.012, stemColor, Math.floor(95 * quality), {
      size: 0.035, alpha: 0.63, drift: 0.055,
    });
    for (let budIndex = 0; budIndex < 7; budIndex += 1) {
      const angle = budIndex * 2.4 + branchIndex;
      const budPosition = end.clone().add(new THREE.Vector3(
        Math.cos(angle) * (0.12 + (budIndex % 3) * 0.045),
        Math.sin(angle * 0.8) * 0.13,
        Math.sin(angle) * (0.11 + (budIndex % 2) * 0.05),
      ));
      addSphereParticles(builder, budPosition, new THREE.Vector3(0.052, 0.052, 0.052), fillerColor, Math.floor(34 * quality), {
        size: 0.055, alpha: 0.94, drift: 0.055, glow: 0.72,
      });
    }
  });

  addWrapperParticles(builder, quality);
  addGuideFrameParticles(builder, quality);

  const ribbonColor = new THREE.Color(0xe8c8c5);
  addSphereParticles(builder, new THREE.Vector3(0, -0.84, 0.4), new THREE.Vector3(0.23, 0.14, 0.12), ribbonColor, Math.floor(540 * quality), {
    size: 0.047, alpha: 0.9, drift: 0.035, glow: 0.14,
  });
  const ribbonCurves = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, -0.82, 0.39), new THREE.Vector3(-0.58, -0.53, 0.42),
      new THREE.Vector3(-0.84, -0.82, 0.32), new THREE.Vector3(-0.42, -1.02, 0.39), new THREE.Vector3(-0.02, -0.84, 0.4),
    ], true, "catmullrom", 0.45),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, -0.82, 0.39), new THREE.Vector3(0.58, -0.51, 0.42),
      new THREE.Vector3(0.82, -0.8, 0.33), new THREE.Vector3(0.4, -1.02, 0.39), new THREE.Vector3(0.02, -0.84, 0.4),
    ], true, "catmullrom", 0.45),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, -0.92, 0.37), new THREE.Vector3(-0.28, -1.5, 0.4), new THREE.Vector3(-0.52, -2.02, 0.25),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, -0.92, 0.37), new THREE.Vector3(0.3, -1.46, 0.38), new THREE.Vector3(0.45, -2.08, 0.18),
    ]),
  ];
  ribbonCurves.forEach((curve, index) => {
    addTubeParticles(builder, curve, index < 2 ? 0.052 : 0.038, ribbonColor, Math.floor((index < 2 ? 620 : 420) * quality), {
      size: 0.045, alpha: 0.9, drift: 0.04, glow: 0.18,
    });
  });

  const ambientCount = Math.floor(820 * quality);
  for (let index = 0; index < ambientCount; index += 1) {
    const radius = 2.15 + builder.random() * 3.6;
    const angle = builder.random() * Math.PI * 2;
    const point = new THREE.Vector3(
      Math.cos(angle) * radius * (0.7 + builder.random() * 0.35),
      -2.35 + builder.random() * 5.65,
      Math.sin(angle) * radius * (0.7 + builder.random() * 0.35),
    );
    addParticle(builder, point, new THREE.Color(index % 3 ? 0xf1c9d7 : 0xffeee1), {
      size: 0.038 + builder.random() * 0.045,
      alpha: 0.25 + builder.random() * 0.32,
      drift: 0.22,
      scatter: 0.45,
      glow: 0.9,
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(builder.positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(builder.colors, 3));
  geometry.setAttribute("aSize", new THREE.Float32BufferAttribute(builder.sizes, 1));
  geometry.setAttribute("aAlpha", new THREE.Float32BufferAttribute(builder.alphas, 1));
  geometry.setAttribute("aPhase", new THREE.Float32BufferAttribute(builder.phases, 1));
  geometry.setAttribute("aDrift", new THREE.Float32BufferAttribute(builder.drifts, 3));
  geometry.setAttribute("aScatter", new THREE.Float32BufferAttribute(builder.scatters, 3));
  geometry.setAttribute("aGlow", new THREE.Float32BufferAttribute(builder.glows, 1));
  geometry.computeBoundingSphere();

  const material = new THREE.ShaderMaterial({
    vertexColors: true,
    uniforms: {
      uTime: { value: 0 }, uReveal: { value: 0 }, uDisperse: { value: 0 }, uPixelRatio: { value: 1 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.position.y = -0.35;
  return { points, material, count: builder.sizes.length };
}

function easeOutCubic(value: number) {
  return 1 - Math.pow(1 - value, 3);
}

export function BouquetExperience() {
  const mountRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const scatterRef = useRef<(() => void) | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [rotating, setRotating] = useState(true);
  const [scattering, setScattering] = useState(false);
  const [pointCount, setPointCount] = useState(0);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const quality = window.innerWidth < 640 ? 0.62 : window.innerWidth < 1000 ? 0.78 : 1;
    let renderer: THREE.WebGLRenderer | null = null;
    let composer: EffectComposer | null = null;
    let controls: OrbitControls | null = null;
    let animationId = 0;
    let resumeTimer = 0;
    let resizeObserver: ResizeObserver | null = null;
    let disposed = false;

    try {
      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x09080c, 0.029);
      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
      camera.position.set(0.2, 0.62, 8.2);
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
      renderer.setPixelRatio(pixelRatio);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      mount.appendChild(renderer.domElement);

      const { points, material, count } = createParticleBouquet(quality);
      material.uniforms.uPixelRatio.value = pixelRatio;
      scene.add(points);

      controls = new OrbitControls(camera, renderer.domElement);
      controlsRef.current = controls;
      controls.target.set(0, 0.18, 0);
      controls.enableDamping = true;
      controls.dampingFactor = 0.055;
      controls.enablePan = false;
      controls.enableZoom = true;
      controls.minDistance = 5.9;
      controls.maxDistance = 10.2;
      controls.minPolarAngle = 0.42;
      controls.maxPolarAngle = Math.PI - 0.42;
      controls.autoRotate = !reducedMotion;
      controls.autoRotateSpeed = 2.2;
      controls.rotateSpeed = 0.62;
      controls.zoomSpeed = 0.7;
      controls.update();
      controls.saveState();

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
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.26, 0.42, 0.9));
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

      const startedAt = performance.now();
      let previousFrame = startedAt;
      let scatterStartedAt = -1;
      let firstFrame = true;
      scatterRef.current = () => {
        if (scatterStartedAt >= 0 || reducedMotion) return;
        scatterStartedAt = performance.now();
        setScattering(true);
      };

      const render = (now: number) => {
        const delta = Math.min((now - previousFrame) / 1000, 0.05);
        previousFrame = now;
        const elapsed = (now - startedAt) / 1000;
        material.uniforms.uTime.value = elapsed;
        material.uniforms.uReveal.value = reducedMotion ? 1 : easeOutCubic(Math.min(1, elapsed / 2.8));
        if (scatterStartedAt >= 0) {
          const progress = Math.min(1, (now - scatterStartedAt) / 1850);
          material.uniforms.uDisperse.value = Math.sin(progress * Math.PI) * 1.05;
          if (progress >= 1) {
            scatterStartedAt = -1;
            material.uniforms.uDisperse.value = 0;
            if (!disposed) setScattering(false);
          }
        }
        controls?.update(delta);
        points.position.y = -0.35 + Math.sin(elapsed * 0.52) * 0.035;
        points.rotation.z = Math.sin(elapsed * 0.37) * 0.012;
        composer?.render(delta);
        if (firstFrame) {
          firstFrame = false;
          setPointCount(count);
          setRotating(!reducedMotion);
          setReady(true);
        }
        animationId = window.requestAnimationFrame(render);
      };
      animationId = window.requestAnimationFrame(render);

      return () => {
        disposed = true;
        window.clearTimeout(resumeTimer);
        window.cancelAnimationFrame(animationId);
        resizeObserver?.disconnect();
        controls?.dispose();
        controlsRef.current = null;
        scatterRef.current = null;
        composer?.dispose();
        points.geometry.dispose();
        material.dispose();
        renderer?.dispose();
        renderer?.domElement.remove();
      };
    } catch {
      window.queueMicrotask(() => {
        if (disposed) return;
        setFailed(true);
        setReady(true);
      });
      controlsRef.current = null;
      scatterRef.current = null;
      return () => {
        disposed = true;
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
          <p className="edition"><span>DIFFUSION BLOOM</span> A cloud of petals</p>
          <h1 id="bouquet-title">
            歪歪
            <span>七夕快乐</span>
          </h1>
          <p className="atelier-note">
            把想念写成一场粉白粒子雨。<br />
            靠近时是微光，远看便成一束花。
          </p>
          <div className="bouquet-spec">
            <span>{pointCount ? `${Math.round(pointCount / 1000)}K LIGHT PARTICLES` : "PARTICLE VEIL"}</span>
            <i />
            <span>360° BLOOM</span>
            <i />
            <span>ROSE CLOUD</span>
          </div>
          <p className="atelier-signature"><span /> FOR WAIWAI, IN EVERY FRAME</p>
        </div>

        <div className="bouquet-viewport-wrap">
          <p className="bloom-index" aria-hidden="true">19 / DIFFUSION FIELD STUDIES</p>
          <div className="bouquet-viewport" ref={mountRef} aria-label="完全由粒子组成的可旋转三维花束" />
          <div className={`scene-loader ${ready ? "is-hidden" : ""}`} aria-live="polite">
            <span />
            <p>正在让粒子漂浮成花</p>
          </div>
          {failed && <p className="webgl-fallback">你的设备暂时无法显示 3D 粒子花束，请换一个现代浏览器打开。</p>}
          <div className="orbit-guide" aria-hidden="true">
            <span className="orbit-guide__line" />
            <span className="orbit-guide__dot" />
            <span>DRAG TO ORBIT · 360°</span>
          </div>
        </div>

        <div className="scene-controls" aria-label="花束视角与粒子控制">
          <button type="button" onClick={toggleRotation} aria-pressed={rotating}>
            <span className={`control-status ${rotating ? "is-active" : ""}`} />
            {rotating ? "暂停旋转" : "继续旋转"}
          </button>
          <button type="button" onClick={() => scatterRef.current?.()} disabled={scattering}>
            {scattering ? "正在重组" : "散开重组"}
          </button>
          <button type="button" onClick={resetView}>回到正面</button>
        </div>
      </section>

      <footer className="atelier-footer">
        <p>DIFFUSION · PARTICLE CLOUD · 360°</p>
        <p>拖动查看完整花束 · 双指缩放</p>
      </footer>
    </main>
  );
}
