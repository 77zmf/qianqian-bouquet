import { CatmullRomCurve3, Color, Vector3 as V } from "three";
import { Surfaces, part } from "./botany";
import { addRoses } from "./roses";
import { addFoliage } from "./foliage";

const silk = new Color(0xf59a9e);

function ribbon(mesh: Surfaces, path: V[], width: number, twists: number[], loop: boolean) {
  const curve = new CatmullRomCurve3(path);
  mesh.patch(part.silk, 14, 62, (u, v) => {
    const t = loop ? v : v * (1 - .053 * (1 - Math.abs(u)) * v ** 13);
    const center = curve.getPoint(t);
    const along = curve.getTangent(t);
    const cross = new V(-along.y, along.x, 0).normalize();
    const phase = t * (twists.length - 1);
    const i = Math.min(Math.floor(phase), twists.length-2);
    const angle = twists[i] + (twists[i+1] - twists[i]) * (.5 - .5 * Math.cos((phase - i) * Math.PI));
    cross.applyAxisAngle(along, angle);
    const normal = along.clone().cross(cross);
    const flare = loop ? .33 + .77 * Math.sin(Math.PI*v) ** .64 : .5 + .55 * Math.min(1, v * 4);
    const crease = .19 * Math.sin(6*u+t*3) * (Math.exp(-v*6) + (loop ? Math.exp((v-1)*6) : 0)) + .052 * Math.cos(8*u + 4*t);
    center.addScaledVector(cross, u * width * flare).addScaledVector(normal, width * (u*u * .21 + crease));
    return [center, silk];
  });
}

function tieBow(mesh: Surfaces) {
  mesh.patch(part.silk, 38, 18, (u,v) => {
    const a = u * Math.PI;
    const r = .27 + .013*Math.cos(13*v + 2*a) + .025*v*v;
    return [new V(r*Math.cos(a), -1.24 + .44*v + .024*Math.cos(a), r*Math.sin(a)), silk];
  });
  for (const s of [-1, 1]) {
    const point = (x: number, y: number, z: number) => new V(s*x*(1+s*.055), y - x*s*.096 - .11, z + .08);
    ribbon(mesh, [
      point(.04,-.98,.26), point(.47,-.81,.27), point(.9,-.823,.18),
      point(.98,-.945,.27), point(.76,-1.069,.42), point(.43,-1.02,.46), point(.03,-.98,.32),
     ], .19, [-.28,.48,1.25,1.82,2.91,3.42], true);
    ribbon(mesh, [
      point(.04,-.97,.23), point(.36,-1.28,.35), point(.62,-1.61,.46),
      point(.91,-1.88,.29), point(.83,-2.20 - .095*s,.27),
    ], .198, [.3,-.24*s,.5*s,1.81*s,2.77*s], false);
  }
  mesh.patch(part.silk, 28, 18, (u,v) => {
    const a = Math.PI*u;
    const radius = (.14 + .049*Math.sin(v*Math.PI) + .022*Math.cos(15*v + Math.cos(a)));
    return [new V(.31*(v-.5), -1.092 + Math.sin(a)*radius, .37 + Math.cos(a)*radius*.88), silk];
  });
}

export function assemble() {
  const surface = new Surfaces();
  addRoses(surface);
  addFoliage(surface);
  tieBow(surface);
  return surface.geometry();
}
