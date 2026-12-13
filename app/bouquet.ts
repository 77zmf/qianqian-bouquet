import { CatmullRomCurve3, Color, Points, Vector3 } from "three";
import { Stardust, starlight, writeName } from "./particles";
import { addRoses, addSprigs } from "./roses";

function addRibbon(dust: Stardust, density: number) {
  const rand = dust.random;
  const pink = new Color(0xff90ac);
  const cream = new Color(0xffe0c8);
  for (const s of [-1, 1]) {
    const loops = [
      [[0,-.97,.25],[.43,-.7,.36],[.78,-.66,.24],[.83,-.88,.28],[.51,-1.08,.39],[0,-.97,.25]],
      [[0,-.97,.25],[.3,-1.26,.31],[.38,-1.76,.36],[.67,-2.04 + s * .18,.08]],
    ];
    for (const nodes of loops) {
      const path = new CatmullRomCurve3(nodes.map(([x,y,z]) => new Vector3(x*s,y,z)));
      for (let j = 0; j < 1800 * density; j++) {
        const t = rand();
        const edge = j % 5 === 0;
        const offset = edge ? (j % 2 ? 1 : -1) : rand() * 2 - 1;
        const tangent = path.getTangentAt(t);
        const cross = new Vector3(-tangent.y, tangent.x, 0).normalize().applyAxisAngle(tangent, t * 4.4);
        const point = path.getPointAt(t).addScaledVector(cross, offset * .088);
        dust.add(point, edge ? cream : pink, edge ? 1.95 : 1.6, edge ? .96 : .71, .019);
      }
    }
  }
  for (let i = 0; i < 790 * density; i++) {
    const p = new Vector3().setFromSphericalCoords(1, Math.acos(rand() * 2 - 1), rand() * Math.PI * 2);
    p.multiply(new Vector3(.16,.12,.12)).add(new Vector3(0,-.97,.27));
    dust.add(p, pink.clone().lerp(cream, rand()), 1.8, .78);
  }
}

export function createBouquet(name: string, density: number) {
  const dust = new Stardust();
  addSprigs(dust, density);
  const petals = addRoses(dust, density);
  addRibbon(dust, density);
  const geometry = dust.geometry();
  writeName(geometry, name);
  const flowers = new Points(geometry, starlight());
  flowers.frustumCulled = false;
  return { flowers, petals };
}
