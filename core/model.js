// Shared by the interactive workbench and the standalone Worlds compiler.
// Each part stores a name, solid, colour, centre, full dimensions and XYZ degrees.
export function buildModel(T, parts, own = (item) => item) {
  const root = new T.Group();
  const materials = new Map();
  for (const [name, kind, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, radius, finish] of parts) {
    let geometry;
    if (kind === 'roundbox') {
      // Project a subdivided box onto a smaller box with a spherical bevel.
      geometry = new T.BoxGeometry(w, h, d, 12, 12, 12);
      const r = Math.min(w / 2, h / 2, d / 2, radius ?? Math.min(w, h, d) * 0.22);
      const { position, normal } = geometry.attributes;
      const half = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
      const lo = half.clone().negate(),
        p = new T.Vector3(),
        q = new T.Vector3();
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        q.copy(p).clamp(lo, half);
        p.sub(q).normalize();
        normal.setXYZ(i, p.x, p.y, p.z);
        q.addScaledVector(p, r);
        position.setXYZ(i, q.x, q.y, q.z);
      }
    } else if (kind === 'sphere') geometry = new T.SphereGeometry(0.5, 32, 20);
    else if (kind === 'cone' || kind === 'cylinder')
      geometry = new T.CylinderGeometry(kind === 'cone' ? 0 : 0.5, 0.5, 1, 40);
    else if (kind === 'torus') geometry = new T.TorusGeometry(0.41, 0.09, 12, 48);
    else geometry = new T.BoxGeometry(1, 1, 1);
    if (kind !== 'roundbox') geometry.scale(w, h, kind === 'torus' ? d / 0.18 : d);
    const key = color + finish;
    if (!materials.has(key)) {
      const glow = finish === 'glow';
      materials.set(
        key,
        own(
          new T.MeshStandardMaterial({
            color,
            roughness: finish === 'glass' ? 0.16 : finish === 'metal' ? 0.28 : 0.38,
            metalness: finish === 'metal' ? 0.6 : finish === 'glass' ? 0.24 : 0.06,
            emissive: glow ? color : 0,
            emissiveIntensity: glow ? 1.6 : 0,
          }),
        ),
      );
    }
    const mesh = new T.Mesh(own(geometry), materials.get(key));
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.rotation.set((rx * Math.PI) / 180, (ry * Math.PI) / 180, (rz * Math.PI) / 180);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}
