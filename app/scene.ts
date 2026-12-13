import { PerspectiveCamera, Raycaster, Scene, Sphere, Vector2, Vector3, WebGLRenderer } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { assemble } from "./bouquet";
import { lightBouquet } from "./moonlight";
import { fireflies, starCloud } from "./particles";
import { roses } from "./roses";

export type BouquetState = { rotating: boolean; writing: boolean; focused: boolean };
export type BouquetView = ReturnType<typeof mountScene>;

export function mountScene(
  canvas: HTMLCanvasElement, name: string, exposure: ArrayBuffer | null, onChange: (state: BouquetState) => void, onLost: () => void,
) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, .1, 60);
  camera.position.set(0, 1.24, 8.12);
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) throw new Error("WebGL 2 unavailable");
  const geometry = assemble();
  const petals = lightBouquet(geometry, exposure);
  const flowers = starCloud(geometry, name, canvas.clientWidth < 540 ? .72 : 1);
  const renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  const uniforms = flowers.material.uniforms;
  scene.add(flowers, petals);

  const orbit = new OrbitControls(camera, canvas);
  orbit.target.set(0, .18, 0);
  orbit.enableDamping = !motion.matches;
  orbit.dampingFactor = .09;
  orbit.enablePan = false;
  orbit.minPolarAngle = .24;
  orbit.maxPolarAngle = Math.PI - .24;
  orbit.autoRotateSpeed = .37;
  orbit.rotateSpeed = .68;
  orbit.minDistance = 4.6;
  orbit.maxDistance = 12;
  orbit.update();

  const home = { eye: camera.position.clone(), target: orbit.target.clone() };
  const full = { eye: home.eye.clone(), target: home.target.clone() };
  let travel: { from: Vector3; to: Vector3; start: Vector3; end: Vector3; time: number } | null = null;
  let focused = false;
  let rotating = !motion.matches;
  let writing = false;
  let hidden = false;
  let last = 0;
  let elapsed = 0;
  let startTime = 0;
  let frameId = 0;
  let disposed = false;
  const emit = () => onChange({ rotating, writing, focused });
  const stop = () => {
    cancelAnimationFrame(frameId);
    frameId = last = 0;
  };
  function schedule() {
    if (!frameId && !disposed && !document.hidden && !hidden) {
      frameId = requestAnimationFrame(draw);
    }
  }
  function moveTo(eye: Vector3, target: Vector3, close: boolean) {
    clearWords();
    orbit.autoRotate = false;
    orbit.enableDamping = false;
    orbit.update(0);
    orbit.enableDamping = !motion.matches;
    orbit.enabled = false;
    focused = close;
    travel = { from: camera.position.clone(), to: eye.clone(), start: orbit.target.clone(), end: target.clone(), time: performance.now() };
    orbit.minDistance = close ? 1.9 : 4.6;
    orbit.maxDistance = close ? 5 : 12;
    emit();
    schedule();
  }
  function zoom(rose = roses[6]) {
    if (focused) return moveTo(full.eye, full.target, false);
    full.eye.copy(camera.position);
    full.target.copy(orbit.target);
    const target = rose.center.clone().addScaledVector(rose.normal, .15);
    const direction = camera.position.clone().sub(target).normalize().lerp(rose.normal, .76).normalize();
    moveTo(target.clone().addScaledVector(direction, 3.95 * rose.radius), target, true);
  }
  // A short, single-finger tap hits the closest blossom. Ignore drags and pinches.
  let tap: { x: number; y: number; id: number } | null = null;
  function down(e: PointerEvent) {
    tap = e.isPrimary && e.button === 0 && !travel && !writing ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
  }
  function cancelTap() { tap = null; }
  function moved(e: PointerEvent) {
    if (tap && Math.hypot(tap.x - e.clientX, tap.y - e.clientY) > 7) cancelTap();
  }
  function up(e: PointerEvent) {
    moved(e);
    if (!tap || tap.id !== e.pointerId) return;
    cancelTap();
    if (focused) return zoom();
    const rect = canvas.getBoundingClientRect();
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(2*(e.clientX-rect.left)/rect.width-1, 1-2*(e.clientY-rect.top)/rect.height), camera);
    const hit = new Vector3();
    let closest = Infinity;
    let found;
    for (const rose of roses) {
      const sphere = new Sphere(rose.center.clone().addScaledVector(rose.normal, .12), rose.radius * .94);
      if (ray.ray.intersectSphere(sphere, hit) && camera.position.distanceTo(hit) < closest) {
        closest = camera.position.distanceTo(hit);
        found = rose;
      }
    }
    if (found) zoom(found);
  }
  function draw(now: number) {
    frameId = 0;
    if (last && now - last < 30 && !motion.matches && !travel && !writing) return schedule();
    const delta = last ? Math.min((now - last) / 1000, .08) : 0;
    last = now;
    if (!motion.matches) uniforms.clockTime.value += delta;
    if (writing && !motion.matches) {
      elapsed += Math.min(.25, Math.max(0, (now - startTime) / 1000));
      startTime = now;
      const t = Math.min(1, elapsed / 4.8);
      const stage = Math.min(1, Math.min(t, 1 - t) / .34);
      uniforms.scatter.value = Math.sin(stage * Math.PI) ** 2;
      uniforms.writing.value = stage * stage * (3 - 2 * stage);
      if (t >= 1) {
        writing = false;
        emit();
      }
    }
    const dissolve = Math.min(1, uniforms.writing.value * 7);
    petals.material.uniforms.dissolve.value = dissolve;
    petals.visible = dissolve < 1;
    flowers.visible = !focused || writing;
    const count = flowers.geometry.getAttribute("position").count;
    flowers.geometry.setDrawRange(writing ? 0 : count - fireflies, writing ? count : fireflies);
    if (travel) {
      const t = motion.matches ? 1 : Math.max(0, Math.min(1, (now - travel.time) / 780));
      const ease = t*t*(3-2*t);
      camera.position.lerpVectors(travel.from, travel.to, ease);
      orbit.target.lerpVectors(travel.start, travel.end, ease);
      camera.lookAt(orbit.target);
      if (t === 1) {
        travel = null;
        orbit.enabled = true;
        orbit.update(0);
      }
    } else {
      orbit.autoRotate = rotating && !writing && !focused;
      orbit.update(delta);
    }
    renderer.render(scene, camera);
    if (travel || (!motion.matches && (writing || !focused)) || (rotating && !focused && !writing)) schedule();
    else last = 0;
  }
  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const ratio = Math.min(Math.max(devicePixelRatio || 1, 1.5), 2, Math.sqrt(2200000 / (width * height)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = 2 * Math.atan(Math.max(3.02, 2.52 / camera.aspect) / 8.18) * 180 / Math.PI;
    camera.updateProjectionMatrix();
    uniforms.pixelScale.value = ratio * Math.max(.77, Math.min(width / 550, height / 570, 1.6));
    uniforms.aspect.value = camera.aspect;
    schedule();
  }
  function clearWords() {
    writing = false;
    elapsed = uniforms.scatter.value = uniforms.writing.value = 0;
  }
  function motionChanged() {
    orbit.enableDamping = !motion.matches;
    rotating = !motion.matches;
    clearWords();
    emit();
    schedule();
  }
  function onVisibility() {
    stop();
    schedule();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    observer.disconnect();
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("pointercancel", cancelTap);
    canvas.removeEventListener("pointermove", moved);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointerdown", down);
    motion.removeEventListener("change", motionChanged);
    orbit.removeEventListener("change", schedule);
    orbit.dispose();
    petals.geometry.dispose();
    petals.material.dispose();
    flowers.geometry.dispose();
    flowers.material.dispose();
    renderer.dispose();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  orbit.addEventListener("change", schedule);
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("pointercancel", cancelTap);
  canvas.addEventListener("pointermove", moved);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointerdown", down);
  motion.addEventListener("change", motionChanged);
  try {
    resize();
    renderer.render(scene, camera);
    emit();
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    dispose,
    relight(data: ArrayBuffer) {
      const sky = geometry.getAttribute("sky");
      if (disposed || data.byteLength !== sky.array.length) return;
      sky.array.set(new Uint8Array(data));
      sky.needsUpdate = true;
      schedule();
    },
    pause(paused: boolean) {
      hidden = paused;
      onVisibility();
    },
    zoom,
    toggle() {
      if (focused) return zoom();
      rotating = !rotating;
      emit();
      schedule();
    },
    reset() {
      moveTo(home.eye, home.target, false);
    },
    sign() {
      if (writing) clearWords();
      else {
        writing = true;
        startTime = performance.now();
        if (motion.matches) uniforms.writing.value = 1;
      }
      emit();
      schedule();
    },
  };
}
