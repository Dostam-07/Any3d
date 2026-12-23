// Installed once in the exported document, after its renderer mounts.
// Keep pointer events inside the iframe, including for opaque shared previews.
export function installViewport(type) {
  const world = type === 'any3d-world';
  const pixel = type === 'any3d-pixel';
  const runtime = () => (pixel ? window.__pixel?.runtime : window.__any3d);
  const read = () => (world ? runtime()?.stats().camera : runtime()?.camera());
  const apply = (camera) => runtime()?.setCamera(camera);
  const post = (commit = false) => {
    const view = read();
    if (view && window.parent !== window)
      parent.postMessage({ type, view: { az: view.az, el: view.el }, commit, spinning }, '*');
  };
  let drag = null,
    spinning = false,
    frame = 0,
    angle = 0,
    last = 0;
  const stop = () => {
    spinning = false;
    cancelAnimationFrame(frame);
  };
  function spin(now) {
    if (!spinning) return;
    frame = requestAnimationFrame(spin);
    const dt = now - last;
    if (dt < (pixel ? 65 : 32)) return;
    last = now;
    const delta = Math.min(dt, 150) * 0.025;
    if (world) {
      angle = (angle + delta) % 360;
      runtime().setRotation(angle);
    } else {
      const current = read();
      apply({ az: (current.az + 360 - delta) % 360, el: current.el });
    }
  }
  function resetRotation() {
    if (angle && world) runtime().setRotation(0);
    angle = 0;
  }
  window.addEventListener('message', (event) => {
    const msg = event.data;
    if (event.source !== parent || msg?.type !== type) return;
    if (msg.camera) {
      stop();
      resetRotation();
      post();
    }
    if (typeof msg.spin === 'boolean') {
      stop();
      if (msg.spin) {
        spinning = true;
        last = performance.now();
        frame = requestAnimationFrame(spin);
      }
      post(!spinning && !world);
    }
    if (msg.viewRequest) post();
  });
  document.addEventListener('pointerdown', (event) => {
    const target = event.target.closest?.('svg,canvas');
    if (!target || event.button !== 0 || !event.isPrimary) return;
    const view = read();
    if (!view) return;
    stop();
    post();
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, view };
    if (!world) target.setPointerCapture?.(event.pointerId);
  });
  if (!world) {
    const style = document.createElement('style');
    style.textContent = 'canvas,svg{touch-action:none;cursor:grab}canvas:active,svg:active{cursor:grabbing}';
    document.head.appendChild(style);
    let pending = 0;
    document.addEventListener('pointermove', (event) => {
      if (!drag || event.pointerId !== drag.pointer) return;
      const az = drag.view.az + (event.clientX - drag.x) * 0.45;
      const el = drag.view.el - (event.clientY - drag.y) * 0.4;
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        apply({ az: ((az % 360) + 360) % 360, el: Math.min(85, Math.max(pixel ? 5 : -80, el)) });
      });
    });
  }
  function release(event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    const moved = Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 2;
    drag = null;
    if (moved) requestAnimationFrame(() => post(true));
  }
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);
  window.addEventListener('pagehide', stop);
  post();
}
