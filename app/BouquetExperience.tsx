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
  pulses: number[];
  random: () => number;
};

type ParticleOptions = {
  size?: number;
  alpha?: number;
  drift?: number;
  scatter?: number;
  glow?: number;
  pulse?: number;
};

const FLOWERS: FlowerSpec[] = [
  { position: [0, 2.45, 0], scale: 0.88, color: 0xf1c3c1, accent: 0xc87376, twist: 0.2 },
  { position: [0, 1.84, 0.8], scale: 0.94, color: 0xffeee8, accent: 0xd88e8a, twist: 1.1 },
  { position: [0.76, 1.84, 0.25], scale: 0.92, color: 0xf1c3c1, accent: 0xc87376, twist: 2.2 },
  { position: [0.47, 1.84, -0.65], scale: 0.9, color: 0xffeee8, accent: 0xd88e8a, twist: 0.7 },
  { position: [-0.47, 1.84, -0.65], scale: 0.9, color: 0xf1c3c1, accent: 0xc87376, twist: 1.6 },
  { position: [-0.76, 1.84, 0.25], scale: 0.92, color: 0xf1c3c1, accent: 0xc87376, twist: 2.7 },
  { position: [0, 1.16, 1.18], scale: 0.96, color: 0xf1c3c1, accent: 0xc87376, twist: 0.4 },
  { position: [0.92, 1.16, 0.74], scale: 0.93, color: 0xffeee8, accent: 0xd88e8a, twist: 2.9 },
  { position: [1.15, 1.16, -0.26], scale: 0.9, color: 0xf1c3c1, accent: 0xc87376, twist: 0.9 },
  { position: [0.51, 1.16, -1.06], scale: 0.88, color: 0xffeee8, accent: 0xd88e8a, twist: 1.9 },
  { position: [-0.51, 1.16, -1.06], scale: 0.88, color: 0xf1c3c1, accent: 0xc87376, twist: 0.1 },
  { position: [-1.15, 1.16, -0.26], scale: 0.9, color: 0xffeee8, accent: 0xd88e8a, twist: 1.2 },
  { position: [-0.92, 1.16, 0.74], scale: 0.93, color: 0xf1c3c1, accent: 0xc87376, twist: 2.3 },
];

const FILLER_POSITIONS: Array<[number, number, number]> = [
  [-1.7, 1.18, 0.18], [1.66, 1.2, 0.14], [-1.42, 0.84, 0.7], [1.42, 0.86, 0.68],
  [-1.18, 0.78, -0.78], [1.16, 0.78, -0.76], [-0.56, 0.62, 0.98], [0.54, 0.62, 0.96],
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
  attribute float aPulse;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlow;

  float hash(float value) {
    return fract(sin(value) * 43758.5453123);
  }

  void main() {
    float introScatter = pow(1.0 - uReveal, 1.7) * 0.08;
    float scatterStrength = introScatter + uDisperse;
    float pulse = 1.0 + sin(uTime * 1.9635) * 0.03;
    vec3 transformed = position * (1.0 + (pulse - 1.0) * aPulse) + aScatter * scatterStrength;
    float frame = floor(uTime / 0.16);
    vec3 jitter = vec3(
      hash(frame * 11.17 + aPhase * 17.31),
      hash(frame * 19.73 + aPhase * 29.47),
      hash(frame * 31.91 + aPhase * 43.13)
    ) * 2.0 - 1.0;
    transformed += aDrift * jitter * (0.72 + uDisperse * 0.46);

    vec4 viewPosition = modelViewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * viewPosition;
    gl_PointSize = clamp(aSize * uPixelRatio * (300.0 / max(1.0, -viewPosition.z)), 1.0, 8.0);

    vColor = color;
    vAlpha = aAlpha * (0.86 + hash(frame * 13.07 + aPhase * 51.19) * 0.14);
    vGlow = aGlow;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlow;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);
    float squareCore = 1.0 - max(abs(centered.x), abs(centered.y)) * 2.0;
    float alpha = vAlpha * (0.84 + smoothstep(0.0, 0.72, squareCore) * 0.16);
    vec3 light = vColor * (0.96 + vGlow * 0.16);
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

function createBuilder(seed = 0x77a18b3): ParticleBuilder {
  return {
    positions: [], colors: [], sizes: [], alphas: [], phases: [], drifts: [], scatters: [], glows: [], pulses: [],
    random: mulberry32(seed),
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
  builder.pulses.push(options.pulse ?? 1);
}

function flowerQuaternion(spec: FlowerSpec) {
  const position = new THREE.Vector3(...spec.position);
  const outward = new THREE.Vector3(position.x, Math.max(0.18, (position.y - 1.02) * 0.62), position.z);
  if (Math.hypot(position.x, position.z) < 0.12) outward.z = 0.7;
  if (outward.lengthSq() < 0.12) outward.set(0, 0.24, 1);
  return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), outward.normalize());
}

function addRoseParticles(builder: ParticleBuilder, spec: FlowerSpec, quality: number) {
  const random = builder.random;
  const warmWhite = new THREE.Color(0xffeee8);
  const creamPink = new THREE.Color(0xf5d3cf);
  const palePink = new THREE.Color(0xf1c3c1);
  const dustyPink = new THREE.Color(0xe3a5a2);
  const deepCoral = new THREE.Color(0xc87376);
  const shadowCoral = new THREE.Color(0xa94f60);
  const flowerTint = new THREE.Color(spec.color);
  const accentTint = new THREE.Color(spec.accent);
  const transform = flowerQuaternion(spec);
  const flowerPosition = new THREE.Vector3();
  const rings = [
    { count: 17, radius: 0.22, width: 0.62, height: 0.58, tilt: -0.02, z: -0.12, samples: 18, haze: 0.075, color: warmWhite.clone().lerp(flowerTint, 0.22) },
    { count: 14, radius: 0.17, width: 0.56, height: 0.55, tilt: 0.2, z: -0.03, samples: 20, haze: 0.064, color: creamPink.clone().lerp(flowerTint, 0.24) },
    { count: 11, radius: 0.12, width: 0.47, height: 0.5, tilt: 0.42, z: 0.06, samples: 22, haze: 0.052, color: palePink.clone().lerp(flowerTint, 0.2) },
    { count: 8, radius: 0.072, width: 0.38, height: 0.43, tilt: 0.68, z: 0.14, samples: 24, haze: 0.04, color: dustyPink.clone().lerp(accentTint, 0.26) },
    { count: 5, radius: 0.03, width: 0.29, height: 0.36, tilt: 0.92, z: 0.21, samples: 26, haze: 0.03, color: deepCoral.clone().lerp(accentTint, 0.32) },
  ];

  rings.forEach((ring, ringIndex) => {
    for (let petalIndex = 0; petalIndex < ring.count; petalIndex += 1) {
      const angle = (petalIndex / ring.count) * Math.PI * 2 + spec.twist + ringIndex * 0.37;
      const petalColor = ring.color.clone().lerp(deepCoral, (petalIndex % 5) * 0.018);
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
        return point.multiplyScalar(spec.scale * 0.72).applyQuaternion(transform).add(flowerPosition);
      };

      for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex += 1) {
        const v = Math.pow(random(), 0.82);
        const u = random() * 2 - 1;
        const point = createPetalPoint(u, v);
        const diffusion = Math.pow(random(), 3.2) * ring.haze;
        point.add(randomUnitVector(random).multiplyScalar(diffusion));
        const shade = petalColor.clone().offsetHSL(0, -0.015 + random() * 0.025, -0.045 + random() * 0.09);
        addParticle(builder, point, shade, {
          size: 0.024 + random() * 0.012,
          alpha: 0.38 + ringIndex * 0.055,
          drift: 0.01 + ring.haze * 0.08,
          glow: 0.03 + random() * 0.11,
        });
        if (random() < 0.07) {
          const mistPoint = point.clone().add(
            randomUnitVector(random).multiplyScalar(ring.haze * (0.32 + Math.pow(random(), 0.48))),
          );
          addParticle(builder, mistPoint, shade.clone().lerp(warmWhite, 0.34), {
            size: 0.014 + random() * 0.007,
            alpha: 0.07 + random() * 0.06,
            drift: 0.035 + ring.haze * 0.08,
            glow: 0.02,
          });
        }
      }

      const edgeColor = [
        new THREE.Color(0xdfaaa8),
        new THREE.Color(0xd98f91),
        deepCoral,
        new THREE.Color(0xb85c69),
        shadowCoral,
      ][ringIndex];
      const edgeSamples = Math.max(5, Math.floor((8 + ringIndex) * quality));
      for (let edgeIndex = 0; edgeIndex < edgeSamples; edgeIndex += 1) {
        const progress = edgeIndex / Math.max(1, edgeSamples - 1);
        [-0.96, 0.96].forEach((side) => {
          const edgePoint = createPetalPoint(side, 0.12 + progress * 0.84);
          edgePoint.add(randomUnitVector(random).multiplyScalar(random() * 0.008));
          addParticle(builder, edgePoint, edgeColor, {
            size: 0.038 + random() * 0.014,
            alpha: 0.86 + ringIndex * 0.025,
            drift: 0.018,
            glow: 0.04,
          });
        });
      }

      const lipSamples = Math.max(4, Math.floor((6 + ringIndex) * quality));
      for (let lipIndex = 0; lipIndex < lipSamples; lipIndex += 1) {
        const u = THREE.MathUtils.lerp(-0.88, 0.88, lipIndex / Math.max(1, lipSamples - 1));
        const lipPoint = createPetalPoint(u, 0.96);
        lipPoint.add(randomUnitVector(random).multiplyScalar(random() * 0.006));
        addParticle(builder, lipPoint, edgeColor.clone().lerp(warmWhite, ringIndex < 2 ? 0.22 : 0.05), {
          size: 0.04 + random() * 0.014,
          alpha: 0.9,
          drift: 0.016,
          glow: 0.05,
        });
      }
    }
  });

  const centerColor = shadowCoral.clone().lerp(accentTint, 0.22);
  const centerCount = Math.floor(250 * quality);
  const centerPointsPerArm = Math.max(1, Math.ceil(centerCount / 5));
  for (let index = 0; index < centerCount; index += 1) {
    const arm = index % 5;
    const progress = Math.floor(index / 5) / Math.max(1, centerPointsPerArm - 1);
    const radius = 0.018 + progress * 0.15;
    const angle = spec.twist + arm * (Math.PI * 2 / 5) + progress * Math.PI * 3.4;
    const point = new THREE.Vector3(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
      0.22 + Math.cos(progress * Math.PI) * 0.025,
    );
    point.multiplyScalar(spec.scale * 0.78).applyQuaternion(transform).add(flowerPosition);
    point.add(randomUnitVector(random).multiplyScalar(random() * 0.014));
    addParticle(builder, point, centerColor, {
      size: 0.033 + random() * 0.012,
      alpha: 0.92,
      drift: 0.018,
      glow: 0.07 + random() * 0.1,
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

function addFoliageCloud(builder: ParticleBuilder, quality: number) {
  const random = builder.random;
  const centers = [
    [-1.58, 0.78, 0.05], [-1.22, 0.63, 0.58], [-0.7, 0.52, 0.84], [-0.12, 0.48, 0.92],
    [0.5, 0.5, 0.86], [1.08, 0.6, 0.62], [1.56, 0.78, 0.08], [-1.18, 0.7, -0.66],
    [-0.48, 0.54, -0.88], [0.28, 0.52, -0.94], [1.04, 0.68, -0.7],
  ] as const;
  const colors = [0x9da097, 0xa7a79f, 0xb2afa7, 0xb8b4aa];

  centers.forEach((center, clusterIndex) => {
    const clusterColor = new THREE.Color(colors[clusterIndex % colors.length]);
    const count = Math.floor(540 * quality);
    for (let index = 0; index < count; index += 1) {
      const direction = randomUnitVector(random);
      const depth = Math.pow(random(), 0.4);
      const point = direction.multiply(new THREE.Vector3(0.46, 0.25, 0.34)).multiplyScalar(depth)
        .add(new THREE.Vector3(...center));
      point.add(randomUnitVector(random).multiplyScalar(Math.pow(random(), 2.7) * 0.16));
      addParticle(builder, point, clusterColor.clone().offsetHSL(0, -0.015, -0.06 + random() * 0.12), {
        size: 0.016 + random() * 0.01,
        alpha: 0.14 + random() * 0.15,
        drift: 0.04 + random() * 0.03,
        scatter: 0.78,
        glow: 0.02,
      });
    }
  });

  const veilCount = Math.floor(1700 * quality);
  for (let index = 0; index < veilCount; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 1.0 + Math.pow(random(), 0.62) * 0.78;
    const point = new THREE.Vector3(
      Math.cos(angle) * radius,
      0.46 + Math.sin(angle * 2.0) * 0.13 + (random() - 0.5) * 0.46,
      Math.sin(angle) * radius * 0.7,
    );
    addParticle(builder, point, new THREE.Color(index % 3 ? 0xb3a79e : 0xe9c6c1), {
      size: 0.014 + random() * 0.008,
      alpha: 0.08 + random() * 0.08,
      drift: 0.085,
      scatter: 0.7,
      glow: 0.01,
    });
  }
}

function addGuideFrameParticles(builder: ParticleBuilder, quality: number) {
  const corners = [
    new THREE.Vector3(-2.5, -2.18, -2.5), new THREE.Vector3(2.5, -2.18, -2.5),
    new THREE.Vector3(-2.5, 3.18, -2.5), new THREE.Vector3(2.5, 3.18, -2.5),
    new THREE.Vector3(-2.5, -2.18, 2.5), new THREE.Vector3(2.5, -2.18, 2.5),
    new THREE.Vector3(-2.5, 3.18, 2.5), new THREE.Vector3(2.5, 3.18, 2.5),
  ];
  const edges = [
    [0, 1], [0, 2], [1, 3], [2, 3], [4, 5], [4, 6], [5, 7], [6, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const color = new THREE.Color(0x77737b);
  const edgeCount = Math.floor(118 * quality);
  edges.forEach(([startIndex, endIndex]) => {
    for (let index = 0; index < edgeCount; index += 1) {
      const t = index / Math.max(1, edgeCount - 1);
      addParticle(builder, corners[startIndex].clone().lerp(corners[endIndex], t), color, {
        size: 0.018,
        alpha: 0.3,
        drift: 0.006,
        scatter: 0.38,
        glow: 0,
        pulse: 0,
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

function createParticleGeometry(builder: ParticleBuilder) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(builder.positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(builder.colors, 3));
  geometry.setAttribute("aSize", new THREE.Float32BufferAttribute(builder.sizes, 1));
  geometry.setAttribute("aAlpha", new THREE.Float32BufferAttribute(builder.alphas, 1));
  geometry.setAttribute("aPhase", new THREE.Float32BufferAttribute(builder.phases, 1));
  geometry.setAttribute("aDrift", new THREE.Float32BufferAttribute(builder.drifts, 3));
  geometry.setAttribute("aScatter", new THREE.Float32BufferAttribute(builder.scatters, 3));
  geometry.setAttribute("aGlow", new THREE.Float32BufferAttribute(builder.glows, 1));
  geometry.setAttribute("aPulse", new THREE.Float32BufferAttribute(builder.pulses, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

function createParticleBouquet(quality: number) {
  const builder = createBuilder(0x31c9a72);
  const flowerBuilders = FLOWERS.map((spec, flowerIndex) => {
    const flowerBuilder = createBuilder(0x77a18b3 + flowerIndex * 0x1f123bb);
    addRoseParticles(flowerBuilder, spec, quality);
    return { flowerBuilder, spec };
  });
  const tie = new THREE.Vector3(0, -0.82, 0);
  const stemColor = new THREE.Color(0x74464d);
  const leafColor = new THREE.Color(0xa7a79f);
  const fillerColor = new THREE.Color(0xffeee8);

  FLOWERS.forEach((spec, flowerIndex) => {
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

  FLOWERS.forEach((_, stemIndex) => {
    const fan = (stemIndex - (FLOWERS.length - 1) / 2) / FLOWERS.length;
    const bottom = new THREE.Vector3(
      fan * 0.62 + Math.sin(stemIndex * 2.17) * 0.045,
      -1.98 - (stemIndex % 4) * 0.04,
      Math.cos(stemIndex * 1.71) * 0.22,
    );
    addCylinderParticles(builder, tie, bottom, 0.021, stemColor, Math.floor(130 * quality), {
      size: 0.019 + (stemIndex % 3) * 0.002,
      alpha: 0.34,
      drift: 0.032,
      glow: 0.01,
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
        size: 0.021, alpha: 0.38, drift: 0.055, glow: 0.06,
      });
    }
  });

  addFoliageCloud(builder, quality);

  const ribbonColor = new THREE.Color(0xf7ddd8);
  addSphereParticles(builder, new THREE.Vector3(0, -0.84, 0.4), new THREE.Vector3(0.23, 0.14, 0.12), ribbonColor, Math.floor(540 * quality), {
    size: 0.024, alpha: 0.62, drift: 0.035, glow: 0.08,
  });
  const ribbonCurves = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, -0.82, 0.39), new THREE.Vector3(-0.48, -0.57, 0.42),
      new THREE.Vector3(-0.68, -0.82, 0.32), new THREE.Vector3(-0.34, -1.02, 0.39), new THREE.Vector3(-0.02, -0.84, 0.4),
    ], true, "catmullrom", 0.45),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, -0.82, 0.39), new THREE.Vector3(0.48, -0.55, 0.42),
      new THREE.Vector3(0.67, -0.8, 0.33), new THREE.Vector3(0.34, -1.02, 0.39), new THREE.Vector3(0.02, -0.84, 0.4),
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
      size: 0.023, alpha: 0.58, drift: 0.04, glow: 0.08,
    });
  });

  const ambientCount = Math.floor(360 * quality);
  for (let index = 0; index < ambientCount; index += 1) {
    const radius = 1.8 + builder.random() * 1.1;
    const angle = builder.random() * Math.PI * 2;
    const point = new THREE.Vector3(
      Math.cos(angle) * radius * (0.76 + builder.random() * 0.24),
      0.28 + builder.random() * 2.7,
      Math.sin(angle) * radius * (0.76 + builder.random() * 0.24),
    );
    addParticle(builder, point, new THREE.Color(index % 3 ? 0xf1c3c1 : 0xffeee8), {
      size: 0.014 + builder.random() * 0.009,
      alpha: 0.1 + builder.random() * 0.14,
      drift: 0.12,
      scatter: 0.45,
      glow: 0.04,
    });
  }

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

  const bouquet = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  let count = 0;

  const guideBuilder = createBuilder(0x4147c61);
  addGuideFrameParticles(guideBuilder, quality);
  const guideGeometry = createParticleGeometry(guideBuilder);
  const guidePoints = new THREE.Points(guideGeometry, material);
  guidePoints.renderOrder = -2;
  bouquet.add(guidePoints);
  geometries.push(guideGeometry);
  count += guideBuilder.sizes.length;

  const structureGeometry = createParticleGeometry(builder);
  const structurePoints = new THREE.Points(structureGeometry, material);
  structurePoints.renderOrder = 0;
  bouquet.add(structurePoints);
  geometries.push(structureGeometry);
  count += builder.sizes.length;

  flowerBuilders.forEach(({ flowerBuilder, spec }) => {
    const flowerGeometry = createParticleGeometry(flowerBuilder);
    const flowerPoints = new THREE.Points(flowerGeometry, material);
    flowerPoints.position.set(...spec.position);
    flowerPoints.renderOrder = 1;
    bouquet.add(flowerPoints);
    geometries.push(flowerGeometry);
    count += flowerBuilder.sizes.length;
  });

  bouquet.position.y = -0.35;
  return { bouquet, material, geometries, count };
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
      renderer.toneMappingExposure = 1.16;
      mount.appendChild(renderer.domElement);

      const { bouquet, material, geometries, count } = createParticleBouquet(quality);
      material.uniforms.uPixelRatio.value = pixelRatio;
      scene.add(bouquet);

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
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.12, 0.24, 0.94));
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
        material.uniforms.uReveal.value = reducedMotion ? 1 : easeOutCubic(Math.min(1, elapsed / 1.0));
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
        geometries.forEach((geometry) => geometry.dispose());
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
          <p className="bloom-index" aria-hidden="true">13 / RADIAL BLOOM STUDIES</p>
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
