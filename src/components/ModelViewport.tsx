import { useEffect, useRef, useState, useMemo } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Boxes, Expand, Grid2X2, Minus, Plus, Scan, Shrink, Rotate3D, Mouse } from 'lucide-react';
import { quickModel } from '../../server/engine/parts';
import { objectParts } from '../../core/objects';
import { buildModel } from '../../core/model';

export const samples = [
  [
    'robot',
    'Mini bot',
    'A friendly little robot with a glossy white shell, orange headphones and glowing cyan eyes.',
  ],
  ['van', 'Camper van', 'A retro orange camper van'],
  ['headphones', 'Headphones', 'Purple headphones'],
  ['cactus', 'Cactus', 'A cute potted cactus'],
  ['camera', 'Retro camera', 'A vintage yellow camera'],
  ['rocket', 'Rocket', 'A little red rocket'],
  ['house', 'Cottage', 'A small cottage'],
];

type Command = 'in' | 'out' | 'fit' | 'rotate' | 'grid' | 'wire' | 'solid';
export function ModelViewport({ index, text }: { index: number; text: string }) {
  const [draft, setDraft] = useState('');
  const isSample = text === samples[index][2];
  useEffect(() => {
    if (isSample) {
      setDraft('');
      return;
    }
    const timer = setTimeout(() => setDraft(text), 280);
    return () => clearTimeout(timer);
  }, [text, isSample]);
  const live = useMemo(() => (draft && !isSample ? quickModel(draft) : null), [draft, isSample]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const control = useRef<(command: Command) => void>(() => {});
  const [wire, setWire] = useState(false);
  const [grid, setGrid] = useState(true);
  const [spin, setSpin] = useState(false);
  const [full, setFull] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === panel.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  useEffect(() => {
    const view = canvas.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({
        canvas: view,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
    } catch {
      setUnavailable(true);
      return;
    }
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(29, 1, 0.1, 120);
    const controls = new OrbitControls(camera, view);
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.minDistance = 3;
    controls.maxDistance = 30;
    controls.autoRotateSpeed = 2;
    const [kind, , prompt] = samples[index];
    const model: T.Group = buildModel(T, live || objectParts(kind, prompt));
    scene.add(model);
    const bounds = new T.Box3().setFromObject(model);
    const size = bounds.getSize(new T.Vector3());
    const factor = 5.7 / Math.max(size.x, size.y, size.z);
    const center = bounds.getCenter(new T.Vector3());
    model.scale.setScalar(factor);
    model.position.set(-center.x, -bounds.min.y, -center.z).multiplyScalar(factor);
    const height = size.y * factor;
    controls.target.set(0, height / 2 - 0.12, 0);
    const light = (color: number, intensity: number, x: number, y: number, z: number) => {
      const l = new T.DirectionalLight(color, intensity);
      l.position.set(x, y, z);
      scene.add(l);
    };
    scene.add(new T.HemisphereLight(0xe9efff, 0x9997b3, 1.28));
    light(0xfff3df, 2.06, -5, 8, 6);
    light(0xd6e9ff, 2.72, 4, 4, -5);
    light(0xffffff, 1.03, -3, 1, -4);
    // Soft studio contact shadows are transparent so the grid remains visible.
    const surface = document.createElement('canvas');
    surface.width = surface.height = 128;
    const ctx = surface.getContext('2d')!;
    const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, '#000e');
    fade.addColorStop(0.46, '#0007');
    fade.addColorStop(1, '#0000');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new T.CanvasTexture(surface);
    function shadow(x: number, w: number, d: number, y: number) {
      const mesh = new T.Mesh(
        new T.PlaneGeometry(w, d),
        new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, y, 0);
      scene.add(mesh);
    }
    shadow(0, 7, 4.5, 0.002);
    if (!index && !live) for (const side of [-1, 1]) shadow(side * 0.55, 2.15, 2.4, 0.007);
    // Fade the floor into the backdrop before it reaches the horizon.
    const floor = new T.Mesh(
      new T.PlaneGeometry(46, 46),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 plane;void main(){plane=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `
        varying vec2 plane;
        void main(){
          vec2 lines=abs(fract(plane-.5)-.5)/fwidth(plane);
          float strength=(1.-min(min(lines.x,lines.y),1.))*(1.-smoothstep(2.,15.,length(plane)));
          gl_FragColor=vec4(.52,.54,.6,.3*strength);
        }`,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const render = () => renderer.render(scene, camera);
    const fit = () => {
      const distance = Math.max(view.clientHeight < 460 ? 17.5 : 15.4, 15.5 / camera.aspect);
      camera.position
        .set(index === 0 ? 0.41 : 0.49, index === 0 ? 0.195 : 0.3, index === 0 ? 0.895 : 0.82)
        .normalize()
        .multiplyScalar(distance)
        .add(controls.target);
      controls.update();
      render();
    };
    const resize = () => {
      const w = view.clientWidth,
        h = view.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      fit();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(view);
    resize();
    let frame = 0,
      prev = 0;
    const loop = (now: number) => {
      if (now - prev > 30) {
        controls.update(Math.min((now - prev) / 1000, 0.1));
        prev = now;
      }
      if (controls.autoRotate) frame = requestAnimationFrame(loop);
    };
    controls.addEventListener('change', render);
    control.current = (cmd) => {
      if (cmd === 'fit') fit();
      if (cmd === 'in' || cmd === 'out') {
        camera.position
          .sub(controls.target)
          .multiplyScalar(cmd === 'in' ? 0.82 : 1.22)
          .add(controls.target);
        controls.update();
      }
      if (cmd === 'rotate') {
        controls.autoRotate = !controls.autoRotate;
        setSpin(controls.autoRotate);
        cancelAnimationFrame(frame);
        if (controls.autoRotate) frame = requestAnimationFrame(loop);
      }
      if (cmd === 'grid') {
        floor.visible = !floor.visible;
        setGrid(floor.visible);
      }
      if (cmd === 'wire' || cmd === 'solid') {
        model.children.forEach((mesh) => {
          ((mesh as T.Mesh).material as T.MeshStandardMaterial).wireframe = cmd === 'wire';
        });
        setWire(cmd === 'wire');
      }
      render();
    };
    setWire(false);
    setGrid(true);
    setSpin(false);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.LineSegments) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      texture.dispose();
      const gl = renderer.getContext();
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      renderer.dispose();
    };
  }, [index, live]);
  const tools = [
    ['out', 'Zoom out', Minus],
    ['in', 'Zoom in', Plus],
    ['fit', 'Reset view', Scan],
    ['rotate', 'Auto rotate', Rotate3D],
    ['grid', 'Show grid', Grid2X2],
  ] as const;
  return (
    <div ref={panel} className="model-view">
      {unavailable ? (
        <img
          className="model-poster"
          src={'/models/' + samples[index][0] + '.webp'}
          alt={samples[index][1]}
        />
      ) : (
        <>
          <canvas ref={canvas} aria-label={(live ? draft : samples[index][1]) + ' interactive 3D preview'} />
          <div className="view-mode float-group">
            <button aria-pressed={!wire} onClick={() => control.current('solid')}>
              <Box />
              Solid
            </button>
            <button aria-pressed={wire} onClick={() => control.current('wire')}>
              <Boxes />
              Wireframe
            </button>
          </div>
          {!isSample && (
            <div role="status" className="preview-note">
              {live ? 'Live 3D draft' : 'Example · ' + samples[index][1]}
            </div>
          )}
          <div className="float-group fullscreen">
            <button
              title={full ? 'Exit fullscreen' : 'Fullscreen'}
              onClick={() => (full ? document.exitFullscreen() : panel.current?.requestFullscreen())}
            >
              {full ? <Shrink /> : <Expand />}
            </button>
          </div>
          <div className="view-hint">
            <Mouse /> Drag to orbit <i /> Scroll to zoom
          </div>
          <div className="float-group view-tools">
            {tools.map(([cmd, label, Icon]) => (
              <button
                key={cmd}
                title={label}
                aria-label={label}
                aria-pressed={cmd === 'rotate' ? spin : cmd === 'grid' ? grid : undefined}
                onClick={() => control.current(cmd)}
              >
                <Icon />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
