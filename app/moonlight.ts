import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from "three";

export function lightBouquet(geometry: BufferGeometry, exposure: ArrayBuffer | null) {
  const length = 2 * geometry.getAttribute("position").count;
  // Slow networks and a stale CDN cache must never make the bouquet disappear.
  const light = exposure?.byteLength === length
    ? new Uint8Array(exposure) : new Uint8Array(length).fill(136);
  geometry.setAttribute("sky", new BufferAttribute(light, 2, true));
  const material = new ShaderMaterial({
    side: DoubleSide,
    vertexColors: true,
    uniforms: { dissolve: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 detail;
      attribute vec2 sky;
      varying vec3 pos, n, tint, shape;
      varying vec2 sun;
      void main() {
        pos = position;
        n = normal;
        tint = color;
        shape = detail;
        sun = sky;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float dissolve;
      varying vec3 pos, n, tint, shape;
      varying vec2 sun;
      float noise(vec2 p) {
        vec3 q = fract(vec3(p.xyx)*.1031);
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main() {
        float grain = noise(gl_FragCoord.xy);
        if (dissolve > 0. && grain < dissolve) discard;
        vec3 v = normalize(cameraPosition - pos);
        vec3 normal = normalize(n);
        if (dot(normal,v)<0.) normal *= -1.;
        vec3 key = normalize(vec3(-.64,.73,.51));
        vec3 rim = normalize(vec3(.86,.64,-.62));
        float view = max(0.,dot(v,normal));
        float grazing = pow(1.-view, 3.);
        float direct = max(0.,dot(key,normal));
        float through = max(0.,-dot(key,normal));
        float side = max(0.,dot(rim,normal));
        float halfDot = max(0., dot(normalize(key+v),normal));
        float skyLight = smoothstep(.04,.88,sun.x);
        float softBox = smoothstep(.01,.9,sun.y);
        vec3 fill = vec3(.72,.78,.99) * (.044 + .37 * skyLight);
        vec3 main = vec3(1.,.89,.76) * pow(softBox,1.17) * (.2 + 1.1 * direct);
        vec3 back = vec3(1.,.8,.68) * side * skyLight;
        vec3 c = tint * (fill + main + back * .48);
        float u = shape.x, t = shape.y;
        if (shape.z < .5) {
          // Thin, backlit edges and a pink bounce from neighbouring petals.
          float lip = smoothstep(.76, 1., t);
          float fold = u * (39. + t * 8.) + 1.6*sin(6.*u + t) + .42*sin(47.*u);
          float vein = sin(fold) * .012 + sin(fold * 3.7) * .007 + sin(fold * 9.) * .007;
          vec3 bounce = vec3(.151,.035,.057) * (.26 + .74*t);
          vec3 transmitted = vec3(1.,.64,.52) * (through * softBox * .64 + lip * (.02 + .125 * skyLight));
          vec3 pigment = mix(tint*tint, tint, .18 + .82 * pow(skyLight,.72));
          c = pigment * (bounce + .79*fill + main + transmitted + back*.65);
          float velvet = (.115*pow(halfDot, 8.) + .27*grazing) * (.28 + .72*softBox);
          c += vec3(1.,.77,.73) * velvet * (.22+.78*skyLight);
          float edge = smoothstep(.976,1.,t);
          c += tint * (edge * .16 + grazing * .09) * (.26 + skyLight);
          c += vec3(1.,.8,.69) * (.055 + .25*softBox) * smoothstep(.99,1.,t);
          float frost = pow(grain,16.) * (.05 + .24*grazing);
          c += vec3(1.,.78,.7) * frost * (softBox+.15) * lip;
          float fine = sin(86.*u + 4.*sin(6.*u+t) + t*6.);
          c *= 1. + vein * 1.36 + (grain - .5)*.064 + .012*fine;
          c += vec3(.042,.012,.008) * pow(t, 18.) * skyLight;
        } else if (shape.z < 1.5) {
          float mid = 1. - smoothstep(.0,.034,abs(u));
          float joint = abs(fract(7.*t-abs(u)*2.35 + u*u*.41 + .14*sin(10.*u+5.*t))-.5);
          float vein = (1.-smoothstep(.0,.058,joint)) * (1.-abs(u));
          c *= .67 + mid*.47 + vein*.22 + .16*through + grain*.07;
          c += vec3(.13,.17,.15) * (.44*pow(halfDot,19.) + .26*grazing) * skyLight;
        } else if (shape.z < 2.5) {
          c *= .83 + .086*sin(32.*u) + .042*sin(110.*u);
        } else if (shape.z < 3.5) {
          // Broad anisotropic satin highlights follow the woven edge.
          vec3 along = normalize(cross(dFdx(pos) * dFdy(u) - dFdy(pos) * dFdx(u), normal) + vec3(.000000001));
          float streak = abs(dot(along, normalize(v+key)));
          float sheen = exp(-streak*streak*19.) * (.22+.78*halfDot);
          float piping = smoothstep(.94,.98,abs(u));
          c += (.18*skyLight + .64*softBox) * vec3(1.,.84,.72) *
               (sheen + .36*grazing + .21*pow(halfDot,11.) + .69*piping);
          c *= 1. + .032 * cos(181.*u);
        } else if (shape.z < 4.5) {
          c *= 1.32 + .21*through;
        } else {
          float glint = pow(halfDot,22.) + pow(max(0., dot(normal,normalize(v+rim))),32.);
          float pool = pow(max(0.,dot(normal,normalize(v-key))),6.);
          c = tint * (.21 + .41 * through + 1.4*pool) + vec3(.88,.91,1.) * (.51*grazing+1.36*glint);
        }
        // Keep a gentle shoulder on ivory tips instead of clipping to white.
        c = max(c,vec3(.0));
        c = min(c,vec3(.78)) + .22 * (1.-exp(-max(c-.78,vec3(0.))/.22));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }
    `,
  });
  return new Mesh(geometry, material);
}
