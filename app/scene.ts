import { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createBouquet } from "./bouquet";

type State = { rotating: boolean; writing: boolean; reduced: boolean };
export type BouquetView = ReturnType<typeof mountScene>;

export function mountScene(
  canvas: HTMLCanvasElement, name: string, onChange: (state: State) => void, onLost: () => void,
) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, .1, 60);
  camera.position.set(0, 1.24, 8.12);
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) throw new Error("WebGL 2 unavailable");
  const { flowers, petals } = createBouquet(name, canvas.clientWidth < 540 ? .68 : 1);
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
  orbit.autoRotateSpeed = .68;
  orbit.rotateSpeed = .68;
  orbit.minDistance = 4.6;
  orbit.maxDistance = 12;
  orbit.update();
  orbit.saveState();

  let rotating = !motion.matches;
  let writing = false;
  let hidden = false;
  let last = 0;
  let elapsed = 0;
  let startTime = 0;
  let frameId = 0;
  let disposed = false;
  const emit = () => onChange({ rotating, writing, reduced: motion.matches });
  const stop = () => {
    cancelAnimationFrame(frameId);
    frameId = last = 0;
  };
  function schedule() {
    if (!frameId && !disposed && !document.hidden && !hidden) {
      frameId = requestAnimationFrame(draw);
    }
  }
  function draw(now: number) {
    frameId = 0;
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
    petals.material.opacity = Math.max(0, 1 - 4 * uniforms.scatter.value - 3 * uniforms.writing.value);
    petals.visible = petals.material.opacity > 0;
    orbit.autoRotate = rotating && !writing;
    orbit.update(delta);
    renderer.render(scene, camera);
    if (!motion.matches || rotating) schedule();
    else last = 0;
  }
  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const ratio = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = 2 * Math.atan(Math.max(2.96, 2.43 / camera.aspect) / 8.18) * 180 / Math.PI;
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
    pause(paused: boolean) {
      hidden = paused;
      onVisibility();
    },
    toggle() {
      rotating = !rotating;
      emit();
      schedule();
    },
    reset() {
      clearWords();
      orbit.autoRotate = false;
      const damp = orbit.enableDamping;
      orbit.enableDamping = false;
      orbit.update(0);
      orbit.reset();
      orbit.enableDamping = damp;
      emit();
      schedule();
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
