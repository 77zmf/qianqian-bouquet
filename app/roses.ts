import { Color, Quaternion, Vector3 as V } from "three";
import { part, seededRandom, Surfaces, TAU } from "./botany";

const face = new V(0, 0, 1);
const dyes = [
  [0xc21c43, 0xfd4b63, 0xffa392], // garden pink
  [0xd53662, 0xff84aa, 0xffddda], // blush
  [0xe27874, 0xffb09b, 0xffebd5], // champagne
  [0x961035, 0xf62e6c, 0xff93ae], // damask
].map(row => row.map(hex => new Color(hex)));

export const roses = [
  // centre, direction of opening, radius, dye, opening of guard petals
  [ .08, 2.09, -.06,   .12,.78,.58,   .76, 1, .96],
  [-.61, 1.30,  .79,  -.32,.37,.97,   .79, 0, .9],
  [ .68, 1.44,  .76,   .36,.47,.92,   .72, 2, 1],
  [1.03, 1.39, -.34,   .88,.49,-.28,  .69, 3, .87],
  [-.04, 1.33,-1.02,  -.16,.48,-1,    .78, 0, .94],
  [-1.08,1.46, -.29,  -.86,.62,-.16,  .68, 2, .85],
  [ .08,  .48, 1.22,   .08,.2,1,      .78, 1, 1],
  [1.14,  .56,  .7,   .62,.08,.84,    .68, 3, .93],
  [-1.11, .53,  .66,  -.59,.22,.79,   .69, 2, .95],
  [1.45,  .7,  -.24,   1,.31,-.16,    .65, 1, .84],
  [-1.44, .67, -.38,  -1,.22,-.38,    .67, 3, .87],
  [-.59,  .49,-1.12,  -.51,.2,-.95,   .72, 1, 1],
  [ .64,  .56,-1.01,   .38,.29,-.91,  .7,  2, .96],
].map(([x,y,z,nx,ny,nz,radius,dye,opening]) => ({
  center: new V(x,y,z), normal: new V(nx,ny,nz).normalize(), radius, dye, opening,
}));

// A tightly rolled centre opens into increasingly wide, reflexed guard petals.
// Each petal has its own crease, lip roll, asymmetry, and small edge ripples.
export function addRoses(mesh: Surfaces) {
  const rand = seededRandom(1408);
  const ivory = new Color(0xfff8e9);
  const dew = seededRandom(9142);
  roses.forEach(({ center, normal, radius, dye, opening }, i) => {
    const orientation = new Quaternion().setFromUnitVectors(face, normal);
    const [heart, blush, edge] = dyes[dye];
    const count = 29 + Math.round(rand() * 5);
    const spin = rand() * TAU;
    const hand = i % 3 ? 1 : -1;
    // Softly bend the skirt into the available space between neighbours.
    // A shared weighted boundary stops petals slicing through the next head.
    const neighbours = roses.filter(r => r.center !== center && center.distanceTo(r.center) < 1.99)
      .map(other => {
        const axis = other.center.clone().sub(center);
        const gap = axis.length() * radius / (radius + other.radius);
        return { axis: axis.normalize(), gap };
      });
    const place = (p: V) => {
      p.multiplyScalar(radius).applyQuaternion(orientation);
      for (const { axis, gap } of neighbours) {
        const d = p.dot(axis) - gap + .14;
        if (d > 0) p.addScaledVector(axis, .14 * (1 - Math.exp(-d/.14)) - d);
      }
      return p.add(center);
    };

    for (let j = 0; j < count; j++) {
      const t = (j + .75) / count;
      const s = Math.sqrt(t);
      const azimuth = spin + hand * (j * 2.399963 + .24 * rand());
      const span = (1.98 - 1.20 * s) * (.94 + rand() * .16);
      const spread = (.009 + 1.04 * t ** 1.22) * (.97 + rand() * .07);
      const length = .55 - .03 * t - .34 * t ** 3 * opening + (rand() - .5) * (.05 + .15 * t);
      const tilt = (rand() - .5) * .34;
      const lip = (.055 + .132 * rand()) * t;
      const wave = rand() * TAU;
      const crease = rand() * 1.2 - .6;
      const color = heart.clone().lerp(blush, s * .86).offsetHSL(.018 * (rand() - .5), 0, .05 * (rand() - .5));
      const tip = blush.clone().lerp(edge, Math.min(1, s * (1.13 + .25 * rand())));

      function surface(u: number, v: number) {
        const corner = Math.abs(u) ** 5;
        u = .84*u + .16 * Math.sin(Math.PI*u/2);
        const u2 = u * u;
        const rolled = Math.max(0, (v - .68) / .32) ** 2;
        const scallop = Math.sin(u * 5 + wave) * .053 + Math.sin(u * 12 + azimuth) * .021
          + Math.cos(u * 20 + i) * .013 + Math.sin(u * 34 + j) * .007;
        const fold = Math.exp(-((u - crease) ** 2) * 36);
        const a = azimuth + hand * (span * u * (.53 + .47 * Math.sin(v * 1.93)) + .51 * (1 - v));
        // The inner edge tucks into the preceding petal; the outer one peels away.
        const rim = 1 + (.36 - .22 * t) * u - .197 * u2 + (scallop - .085 * fold) * s;
        const r = spread * ((.125 + .755 * Math.sin(v * 1.86)) * rim + .11 * v)
          * (1 - (1 - opening) * v * v) + rolled * lip * (.75 + .55 * Math.sin(u * 4 + wave));
        const height = -.63 + (length + .63) * Math.sin(v * (1.39 + .25 * t))
          + (tilt * u - (.12 + .12 * t) * u2 + .14 * corner + (scallop + .047 * fold) * s) * v ** 2
          - rolled * (.025 + lip * (1.14 + .69 * Math.cos(u * 5 + azimuth)))
          + (1 - opening) * .86 * t;
        return place(new V(r * Math.cos(a), r * Math.sin(a), height));
      }
      mesh.patch(part.petal, j < 8 ? 14 : 26, j < 8 ? 9 : 14, (u, v) => {
        const tint = color.clone().lerp(tip, v ** (2.8 + .45 * Math.sin(3*u + wave)));
        return [surface(u, v), tint];
      });
      if (t > .45 && rand() < .24) {
        const u = (rand()-.5) * 1.32, v = .82 + rand()*.15;
        const position = surface(u, v);
        const d = (.008 + rand() ** 2 * .019) * radius;
        mesh.bead(position, new V(d, d, d), tip, part.drop, 10);
        if (dew() < .43) {
          const size = d * .42;
          mesh.bead(surface(u + .12, v - .039), new V(size,size,size), tip, part.drop, 7);
        }
      }
    }

    // Sepals wrap around the base and curl out behind the bloom.
    for (let k = 0; k < 5; k++) {
      mesh.patch(part.leaf, 6, 9, (u, v) => {
        const a = spin + k * TAU / 5 + u * .58 * (1 - v);
        const r = .095 + .64 * v;
        const z = -.74 + .45 * v - .21 * v ** 5 + .07 * u * u;
        return [place(new V(r * Math.cos(a), r * Math.sin(a), z)), new Color(0x587b44)];
      });
    }
    mesh.bead(place(new V(0,0,-.65)), new V(.14,.14,.14), new Color(0x587139), part.stem);
    mesh.bead(place(new V(0,0,.16)), new V(.16,.16,.16), heart.clone().lerp(ivory, .008), part.petal);
  });
}
