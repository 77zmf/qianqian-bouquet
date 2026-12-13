import * as THREE from "three";

// All stars share a single draw call. Positions are in bouquet space.
export function seededRandom(seed: number) {
  return () => {
    let value = seed += 0x6d2b79f5;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export class Stardust {
  random = seededRandom(93217);
  private points: number[] = [];
  private colors: number[] = [];
  private specs: number[] = [];

  add(point: THREE.Vector3, color: THREE.Color, size: number, opacity: number, haze = 0) {
    const rand = this.random;
    this.points.push(
      point.x + (rand() - 0.5) * haze,
      point.y + (rand() - 0.5) * haze,
      point.z + (rand() - 0.5) * haze,
    );
    this.colors.push(color.r, color.g, color.b);
    this.specs.push(size * (0.72 + rand() * 0.58), opacity, rand() * Math.PI * 2);
  }

  geometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.points, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute("spec", new THREE.Float32BufferAttribute(this.specs, 3));
    return geo;
  }
}

// Sample text once; the shader projects these points into camera space even
// when the visitor has turned the bouquet around or zoomed in.
export function writeName(geometry: THREE.BufferGeometry, name: string) {
  const mask = document.createElement("canvas");
  mask.width = 512;
  mask.height = 256;
  const pen = mask.getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("Cannot create the letter mask");
  pen.font = '210px "Songti SC", "Noto Serif CJK SC", serif';
  pen.textBaseline = "middle";
  pen.textAlign = "center";
  pen.fillText(name, 256, 137, 468);
  const pixels = pen.getImageData(0, 0, mask.width, mask.height).data;
  const filled: number[] = [];
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] > 105) filled.push(i >> 2);
  }
  if (!filled.length) throw new Error("Empty letter mask");
  const rand = seededRandom(712);
  const letters = new Float32Array(geometry.getAttribute("position").count * 2);
  for (let i = 0; i < letters.length; i += 2) {
    const index = filled[Math.floor(rand() * filled.length)];
    const blur = rand() ** 8 * 25;
    letters[i] = (index % 512 - 256 + (rand() - 0.5) * blur) / 256;
    letters[i + 1] = (128 - Math.floor(index / 512) + (rand() - 0.5) * blur) / 256;
  }
  geometry.setAttribute("letter", new THREE.BufferAttribute(letters, 2));
}

export function starlight() {
  return new THREE.ShaderMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    uniforms: {
      clockTime: { value: 0 },
      pixelScale: { value: 1 },
      aspect: { value: 1 },
      scatter: { value: 0 },
      writing: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float clockTime, pixelScale, aspect, scatter, writing;
      attribute vec3 spec;
      attribute vec2 letter;
      varying vec4 light;
      void main() {
        float phase = spec.z;
        float wave = sin(clockTime * 1.6 + phase);
        vec3 p = position + 0.007 * vec3(wave, cos(clockTime + phase), sin(phase));
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vec4 clip = projectionMatrix * mv;
        vec2 aim = letter * min(1., aspect) * vec2(1. / aspect, 1.);
        // Leave a few sparks floating around the strokes.
        float trace = writing * step(0.28, phase);
        vec2 uv = mix(clip.xy / clip.w, aim, trace);
        float angle = phase * 19. + scatter * 1.4;
        uv += vec2(cos(angle) / aspect, sin(angle)) * scatter * (0.15 + phase * 0.18);
        gl_Position = vec4(uv * clip.w, clip.zw);
        float sparkle = pow(max(0., sin(clockTime * 2.2 + phase * 35.)), 12.);
        float size = mix(spec.x * 8.0 / max(2., -mv.z), 1.32, trace);
        gl_PointSize = clamp((size + sparkle * .42) * pixelScale, 1., 14.);
        vec3 tint = mix(color, vec3(1., .63, .58), trace * .75);
        float depth = clamp(.96 + mv.z * .095 + length(cameraPosition) * .095, .55, 1.1);
        float vignette = 1. - smoothstep(.8, 1., max(abs(uv.x),abs(uv.y)));
        light = vec4(tint * depth * (.97 + sparkle * .32),
                     mix(spec.y, .42, trace) * (.93 + wave * .07) * (1. - .82 * scatter) * mix(1., vignette, min(1., scatter * 3.)));
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec4 light;
      void main() {
        vec2 d = gl_PointCoord * 2. - 1.;
        float fade = 1. - smoothstep(.1, 1., dot(d,d));
        gl_FragColor = vec4(light.rgb, light.a * fade);
        #include <colorspace_fragment>
      }
    `,
  });
}
