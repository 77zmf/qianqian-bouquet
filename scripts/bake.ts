// Orthographic depth maps from a Fibonacci sphere measure sky exposure at
// each vertex. The phone only loads two small values per vertex, and never
// builds shadow maps. Rebuild when geometry changes, not when the camera moves.
import { writeFileSync } from "node:fs";
import { Vector3 as V } from "three";
import { assemble } from "../app/bouquet";

const mesh = assemble();
const position = mesh.getAttribute("position");
const triangles = mesh.getIndex()!.array;
const count = position.count;
const size = 640;
const scale = size / 6.64;
const key = new V(-.64,.73,.51).normalize();
const map = new Float32Array(size * size);
const projected = new Float32Array(count * 3);
const exposure = new Float32Array(count * 2);
const samples = Number(process.argv[2] || 128);
let total = 0;

function rasterize() {
  const a = projected;
  for (let k = 0; k < triangles.length; k += 3) {
    const i = triangles[k]*3, j = triangles[k+1]*3, h = triangles[k+2]*3;
    const x = a[i], y = a[i+1], z = a[i+2];
    const bx = a[j]-x, by = a[j+1]-y, bz = a[j+2]-z;
    const cx = a[h]-x, cy = a[h+1]-y, cz = a[h+2]-z;
    const det = bx * cy - by * cx;
    if (Math.abs(det) < .00001) continue;
    const left = Math.ceil(Math.min(x,a[j],a[h])), right = Math.floor(Math.max(x,a[j],a[h]));
    const top = Math.ceil(Math.min(y,a[j+1],a[h+1])), bottom = Math.floor(Math.max(y,a[j+1],a[h+1]));
    for (let v = top; v <= bottom; v++) {
      for (let u = left; u <= right; u++) {
        const s = ((u-x)*cy - (v-y)*cx)/det;
        const t = ((v-y)*bx - (u-x)*by)/det;
        if (s < 0 || t < 0 || s+t > 1) continue;
        const index = u + v*size;
        map[index] = Math.max(map[index], z + s*bz + t*cz);
      }
    }
  }
}

for (let n = 0; n < samples; n++) {
  const axis = new V().setFromSphericalCoords(1, Math.acos(1-2*(n+.5)/samples), n*2.399963);
  const x = axis.clone().cross(new V(0,1,0)).normalize();
  const y = x.clone().cross(axis);
  const p = new V();
  const weight = Math.max(0, axis.dot(key)) ** 4;
  total += weight;
  map.fill(-10);
  for (let i = 0; i < count; i++) {
    p.fromBufferAttribute(position,i);
    projected[i*3] = p.dot(x) * scale + size/2;
    projected[i*3+1] = p.dot(y) * scale + size/2;
    projected[i*3+2] = p.dot(axis);
  }
  rasterize();
  for (let i = 0; i < count; i++) {
    const ix = Math.round(projected[3*i]), iy = Math.round(projected[3*i+1]);
    const depth = map[ix + iy*size] - projected[3*i+2];
    const visible = depth < .009 ? 1 : Math.max(0, 1 - (depth-.009)/.043);
    exposure[2*i] += visible;
    exposure[2*i+1] += weight * visible;
  }
}
const data = Uint8Array.from(exposure, (v,i)=>Math.round(255 * v / (i%2 ? total : samples)));
writeFileSync("public/moonlight.bin", data);
console.log(count, "vertices,", triangles.length/3, "triangles,", data.length, "baked bytes");
