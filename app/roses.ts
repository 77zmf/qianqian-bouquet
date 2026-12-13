import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MathUtils, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from "three";
import { Stardust } from "./particles";

const tau = Math.PI * 2;
const front = new Vector3(0, 0, 1);
const pearl = new Color(0xfff3df);
const palettes = [
  [0xce154d, 0xff5279, 0xffcfce],
  [0xe43f73, 0xff93ac, 0xffeee1],
  [0xe55961, 0xffab88, 0xffeed8],
].map(row => row.map(hex => new Color(hex)));

export const roses = [
  // x, y, z, radius, palette
  [0.08, 2.09, 0, .70, 1],
  [-.64, 1.39, .75, .73, 0], [.62, 1.37, .78, .74, 1],
  [.99, 1.45, -.41, .63, 0], [-.11, 1.47, -.99, .75, 1], [-1, 1.54, -.39, .65, 2],
  [0, .56, 1.13, .75, 0], [1.08, .57, .73, .65, 2], [-1.11, .59, .66, .64, 1],
  [1.4, .69, -.3, .55, 1], [-1.37, .69, -.35, .59, 0],
  [-.64, .58, -1.02, .72, 2], [.66, .53, -1, .71, 0],
] as const;

export function addRoses(dust: Stardust, density: number) {
  const random = dust.random;
  const surface: number[] = [];
  const tints: number[] = [];
  const indices: number[] = [];
  roses.forEach(([x, y, z, size, palette], index) => {
    const center = new Vector3(x, y, z);
    const normal = new Vector3(x * .58, .1 + (y - .56) * .31, z || .67).normalize();
    const rotation = new Quaternion().setFromUnitVectors(front, normal);
    const [heart, blush, edge] = palettes[palette];
    const spin = index * 2.4;
    // The fine surface between the particles occludes the backs of petals.
    // Its vertices and the dust use the same rolled, cupped petal shape.
    for (let petal = 0; petal < 19; petal++) {
      const t = (petal + 1) / 19;
      const angle = spin + petal * 2.39996;
      const arc = 1.52 - .69 * t;
      const radius = .055 + 1.02 * t;
      const base = heart.clone().lerp(blush, t * .32);
      const tip = blush.clone().lerp(edge, .22 + t * .74);
      const petalPoint = (u: number, v: number) => {
        const shape = 1 - u * u * .29 + Math.sin(u * 7 + angle) * .027;
        const r = radius * shape * (.32 + .68 * v ** 1.75);
        const a = angle + u * arc * (.68 + .32 * v) + .48 * (1 - v);
        const h = -.42 + (.96 - .38 * t) * v - u * u * .18
          + Math.sin(u * 5 + spin + petal) * .042 * v - Math.max(0, v - .82) ** 2 * 3.1 * t;
        return new Vector3(r * Math.cos(a), r * Math.sin(a), h)
          .multiplyScalar(size).applyQuaternion(rotation).add(center);
      };
      const cols = 20, rows = 12;
      for (let j = 0; j <= rows; j++) {
        for (let k = 0; k <= cols; k++) {
          const u = k / cols * 2 - 1, v = j / rows;
          const point = petalPoint(u, v);
          const c = base.clone().lerp(tip, v ** 5).multiplyScalar((.18 + .67 * v ** 3) * (1 - u * u * .55));
          const id = surface.length / 3;
          surface.push(point.x, point.y, point.z);
          tints.push(c.r, c.g, c.b);
          if (j && k) indices.push(id-1,id,id-cols-1,id-cols-1,id-cols-2,id-1);
        }
      }
      const count = Math.round((96 + 390 * t) * density);
      for (let j = 0; j < count; j++) {
        const rim = j < count * .27;
        const u = random() * 2 - 1;
        const v = rim ? 1 : Math.sqrt(random());
        const point = petalPoint(u, v);
        const color = base.clone().lerp(tip, v ** 2.4);
        if (rim) color.lerp(pearl, .08 + random() * .26);
        dust.add(point, color, rim ? 1.55 : 1.49, rim ? .96 : .56, rim ? .013 : .034);
        if (random() < .016) dust.add(point, pearl, 2.3, .8, .22);
      }
    }
  });
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(surface, 3));
  geo.setAttribute("color", new Float32BufferAttribute(tints, 3));
  geo.setIndex(indices);
  const petals = new Mesh(geo, new MeshBasicMaterial({
    side: DoubleSide, vertexColors: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1,
  }));
  petals.renderOrder = -1;
  return petals;
}

export function addSprigs(dust: Stardust, density: number) {
  const random = dust.random;
  const silver = new Color(0x94b9af);
  const stem = new Color(0x6e9d96);
  const knot = new Vector3(0, -.97, 0);
  const branch = (a: Vector3, b: Vector3, width: number, count: number) => {
    for (let j = 0; j < count * density; j++) {
      const p = a.clone().lerp(b, random());
      dust.add(p, stem.clone().lerp(silver, random()), 1.42, .69, width);
    }
  };
  roses.forEach(([x,y,z], i) => {
    const end = new Vector3(x, y, z);
    branch(knot, end, .07, 435);
    branch(knot, new Vector3(-x * .26, -2.15 - random() * .25, -z * .23), .062, 310);
    for (const side of [-1,1]) {
      const anchor = knot.clone().lerp(end, .49);
      const dir = new Vector3(x + side * .68, .38 + random() * .45, z).normalize();
      const lateral = new Vector3().crossVectors(dir, front).normalize();
      const length = .79 + random() * .38;
      for (let j = 0; j < 470 * density; j++) {
        const t = random();
        const u = j % 4 === 0 ? 0 : random() * 2 - 1;
        const point = anchor.clone().addScaledVector(dir, t * length)
          .addScaledVector(lateral, Math.sin(t * Math.PI) * .19 * u);
        point.y += .15 * Math.sin(t * Math.PI);
        point.z += Math.abs(u) * .057 * Math.cos(i);
        dust.add(point, u === 0 ? silver : stem, 1.36, u === 0 ? .9 : .45, .018);
      }
    }
  });
  for (let i = 0; i < 15; i++) {
    const a = tau * i / 15;
    const top = new Vector3(Math.cos(a) * 1.96, .35 + random() * 1.22, Math.sin(a) * 1.5);
    const fork = knot.clone().lerp(top, .75);
    branch(knot, fork, .035, 225);
    for (let j = 0; j < 8; j++) {
      const tip = top.clone().add(new Vector3(random() - .5, random() - .5, random() - .5).multiplyScalar(.62));
      branch(fork, tip, .012, 60);
      for (let n = 0; n < 27 * density; n++) {
        dust.add(tip, pearl, 1.4 + random() * 1.65, .84, .095);
      }
      dust.add(tip, pearl, 6.8, .16);
    }
  }
  for (let i = 0; i < 790 * density; i++) {
    const angle = random() * tau;
    const radius = MathUtils.lerp(1.7, 3.1, random());
    const p = new Vector3(Math.cos(angle) * radius, random() * 3.65 - .6, Math.sin(angle) * radius * .66);
    dust.add(p, pearl, random() * 2 + .84, random() * .72);
  }
}
