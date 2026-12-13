import { BufferGeometry, Color, Float32BufferAttribute, Vector3 as V } from "three";

export const TAU = 2 * Math.PI;
export const part = { petal: 0, leaf: 1, stem: 2, silk: 3, lace: 4, drop: 5 } as const;
export type Sample = (u: number, v: number) => [V, Color];

// Parameterised surfaces share one indexed mesh. Keep the vertex order stable:
// the offline sky visibility map uses exactly the same parametrisation.
export class Surfaces {
  private points: number[] = [];
  private colors: number[] = [];
  private params: number[] = [];
  private faces: number[] = [];

  patch(kind: number, cols: number, rows: number, sample: Sample) {
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const u = 2 * i / cols - 1, v = j / rows;
        const [p, c] = sample(u, v);
        const n = this.points.length / 3;
        this.points.push(p.x, p.y, p.z);
        this.colors.push(c.r, c.g, c.b);
        this.params.push(u, v, kind);
        if (!i || !j) continue;
        const prev = n - cols - 1;
        this.faces.push(prev-1, prev, n, prev-1, n, n-1);
      }
    }
  }

  stalk(a: V, b: V, r: number, tint: Color, taper = .72, sides = 5) {
    const axis = b.clone().sub(a).normalize();
    const x = axis.clone().cross(Math.abs(axis.z) < .9 ? new V(0,0,1) : new V(1,0,0)).normalize();
    const y = axis.clone().cross(x);
    this.patch(part.stem, sides, 1, (u, v) => {
      const radius = r * (v ? taper : 1);
      const p = (v ? b : a).clone().addScaledVector(x, radius * Math.cos(u * Math.PI))
        .addScaledVector(y, radius * Math.sin(u * Math.PI));
      return [p, tint];
    });
  }

  bead(center: V, radius: V, color: Color, kind: number, sides = 8) {
    this.patch(kind, sides, Math.ceil(sides * .66), (u, v) => {
      const r = Math.sin(Math.PI * v);
      return [new V(Math.cos(u*Math.PI)*r, Math.sin(u*Math.PI)*r, Math.cos(v*Math.PI))
        .multiply(radius).add(center), color];
    });
  }

  geometry() {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.points, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    g.setAttribute("detail", new Float32BufferAttribute(this.params, 3));
    g.setIndex(this.faces);
    g.computeVertexNormals();
    return g;
  }
}

export function seededRandom(seed: number) {
  return () => {
    let value = seed += 0x6d2b79f5;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
