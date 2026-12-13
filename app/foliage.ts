import { Color, Quaternion, Vector3 as V } from "three";
import { part, seededRandom, Surfaces, TAU } from "./botany";
import { roses } from "./roses";

const green = new Color(0x637036);
const twig = new Color(0x90a269);
const sage = new Color(0x849c7c);
const ivory = new Color(0xfff5dd);
const up = new V(0, 1, 0);

function leaf(mesh: Surfaces, start: V, dir: V, width: number, tint: Color, round = false) {
  const axis = dir.clone().normalize();
  const transverse = axis.clone().cross(new V(0, .34, .95)).normalize();
  const normal = transverse.clone().cross(axis);
  const sign = Math.sin(start.x * 31 + start.y * 22);
  mesh.patch(part.leaf, 8, 14, (u, v) => {
    const w = Math.pow(Math.max(.0001, Math.sin(v * Math.PI)), round ? .44 : .72)
      * (round ? .78 + .44 * v : 1.18 - .44 * v);
    const fold = (.27 * Math.abs(u) + .26 * u * sign * (v - .45) + .28) * w - .48 * v * v;
    const p = start.clone().addScaledVector(dir, v).addScaledVector(transverse, width * w * u)
      .addScaledVector(normal, width * fold);
    p.y += width * (.56 * Math.sin(v * Math.PI) - .28 * v);
    return [p, tint.clone().multiplyScalar(.58 + .55 * v)];
  });
}

function floret(mesh: Surfaces, center: V, scale: number, rand: () => number) {
  const axis = new V(rand() - .5, rand(), rand() - .25).normalize();
  const q = new Quaternion().setFromUnitVectors(up, axis);
  const start = rand() * TAU;
  // Five tiny cupped lobes and a warm pollen centre.
  mesh.patch(part.lace, 20, 3, (u,v) => {
    const a = Math.PI * u + start;
    const r = (.1 + .9 * v) * (.82 + .18 * Math.cos(5 * (a - start)));
    const h = v * v * .47 + .24 * v * Math.sin(5 * a);
    const p = new V(Math.cos(a)*r, h, Math.sin(a)*r).multiplyScalar(scale).applyQuaternion(q).add(center);
    return [p, new Color(0xffce80).lerp(ivory, Math.min(1, v * 2.3))];
  });
}

export function addFoliage(mesh: Surfaces) {
  const rand = seededRandom(13503);
  const tie = new V(0, -.96, 0);
  roses.forEach(({ center, normal, radius }, i) => {
    const a = i * 2.4;
    const distance = Math.sqrt(i) * .053;
    const knot = tie.clone().add(new V(Math.cos(a)*distance, 0, Math.sin(a)*distance));
    const socket = center.clone().addScaledVector(normal, -.67 * radius);
    const foot = new V(knot.x - socket.x * .32 + .085 * Math.sin(i*3.3), -2.1 - .37 * rand(), knot.z - socket.z * .36);
    const t = green.clone().offsetHSL(.05 * (rand() - .5), .015, rand() * .09);
    mesh.stalk(foot, knot, .042, t, .98, 8);
    mesh.stalk(knot, socket, .041, t, .83, 8);
    mesh.bead(foot, new V(.042, .018, .042), new Color(0xd9c798), part.stem, 6);
    const radial = new V(center.x,0,center.z).normalize();
    const tangent = new V(-radial.z,0,radial.x);
    for (const side of [1,-1]) {
      const base = knot.clone().lerp(socket, .36 + .26 * rand());
      const dir = radial.clone().multiplyScalar(.68 + rand() * .35).addScaledVector(tangent, side * .68);
      dir.y = .08 + rand() * .28;
      leaf(mesh, base, dir, .16 + rand() * .11, new Color(i % 3 ? 0x456e4a : 0x486650));
    }
  });
  // A collar of folded rose leaves hides the radial stalks in profile.
  for (let i=0; i<17; i++) {
    const angle = i*TAU/17, c = Math.cos(angle), s = Math.sin(angle);
    const start = new V(.31*c, -.67 + .075*s, .31*s);
    const tip = new V(1.18*c, .39 + .14*Math.cos(4*angle), 1.18*s);
    mesh.stalk(tie, start, .023, green);
    leaf(mesh, start, tip, .25, new Color(0x45673f));
    const base = new V(.66*c, .08, .66*s);
    mesh.stalk(start, base, .015, twig);
    leaf(mesh, base, new V(.63*c, 1.12, .63*s), .29, new Color(0x456338));
  }

  // Low stems fan out below the blooms. Taller ones grow behind the
  // upper ring; reserve the centre of the bouquet for the roses.
  const sprays = [
    [-1.58,1.86,-.29], [-1.98,1.13,.08], [-1.96,.37,.2],
    [-1.55,-.04,.86], [-.85,-.05,1.39], [.04,-.105,1.56], [.81,-.09,1.41],
    [1.5,-.05,1.04], [2.02,.43,.2], [2.06,1.22,-.17], [1.42,1.89,-.54],
    [1.48,-.08,-1.14], [.71,-.14,-1.36], [-.46,-.21,-1.37], [-1.36,-.01,-1.14],
    [-.72,2.23,-.58], [.86,2.11,-.78],
  ];
  sprays.forEach(([x,y,z],i) => {
    const radial = new V(x,0,z).normalize();
    const tangent = new V(-radial.z,0,radial.x);
    const top = new V(x,y,z);
    const twigBase = top.clone().lerp(tie,.45);
    const tip = top.clone().addScaledVector(radial,.055);
    if (y < .1) tip.y -= .05;
    const root = tie.clone().addScaledVector(radial,.17);
    root.y += .14;
    mesh.stalk(root, twigBase, .014, twig);
    mesh.stalk(twigBase, tip, .011, twig, .35);
    for (let j = 0; j < 5; j++) {
      const start = twigBase.clone().lerp(tip, .23 + j * .19);
      const dir = radial.clone().multiplyScalar(.13 + rand() * .18)
        .addScaledVector(tangent,(j % 2 ? 1 : -1) * (.17 + rand() * .19));
      dir.y = y < .1 ? -.11 + .19*rand() : .13 + .19*rand();
      if (y > 1.6) dir.multiplyScalar(.77);
      leaf(mesh, start, dir, .083 + .056 * rand(), i % 2 ? sage : new Color(0x568470), true);
    }
    for (let j = 0; j < 4; j++) {
      const fork = top.clone().addScaledVector(tangent,(rand()-.5)*.55)
        .addScaledVector(radial,(rand()-.45)*.28);
      fork.y += (rand()-.38) * (y < .1 ? .24 : .66);
      const anchor = twigBase.clone().lerp(tip,.4 + .32 * rand());
      mesh.stalk(anchor, fork, .006, twig, .43, 4);
      for (let k = 0; k < 7; k++) {
        const sprout = fork.clone().add(new V(rand() - .5, rand() - .38, rand() - .5).multiplyScalar(.32));
        mesh.stalk(fork, sprout, .0036, twig, .5, 3);
        floret(mesh, sprout, .014 + rand() * .036, rand);
      }
    }
  });

  // Small lacy clusters tuck into the triangular gaps between blooms.
  for (const [x,y,z] of [[-.03,1.79,.89],[-.08,1.06,1.32],[.81,.973,1.065],[-.86,.966,.93],
    [.75,1.02,-1.22],[-.75,1,-1.23],[.04,.85,-1.48],[1.52,1.08,.06],[-1.51,1.09,.09]]) {
    const tip = new V(x,y,z);
    const fork = tip.clone().multiplyScalar(.89);
    fork.y -= .12;
    const limb = fork.clone().lerp(tie,.4);
    mesh.stalk(tie, limb, .009, twig);
    mesh.stalk(limb, fork, .006, twig);
    for (let n = 0; n < 23; n++) {
      const sprout = tip.clone().add(new V(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(.31));
      mesh.stalk(fork,sprout,.0022,twig,.45,3);
      floret(mesh, sprout, .018 + rand()*.023, rand);
    }
  }
}
