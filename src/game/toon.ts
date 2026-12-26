// Cel-shaded building blocks: stepped light, ink outlines.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Segment } from "./level.ts";
import { INK } from "./theme.ts";

const ramp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([120, 120, 190, 255, 255]), 5, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

export const toon = (color: THREE.ColorRepresentation, map?: THREE.Texture) =>
  new THREE.MeshToonMaterial({ color, map: map ?? null, gradientMap: ramp });
export const flat = (color: THREE.ColorRepresentation, map?: THREE.Texture) =>
  new THREE.MeshBasicMaterial({ color, map: map ?? null, transparent: !!map });
export const ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const inkFront = new THREE.MeshBasicMaterial({ color: INK });

/** A lit mesh with an ink outline (a slightly larger shell drawn inside out). */
export function inked(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], line = 2.4) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  if (line > 0) {
    geometry.computeBoundingBox();
    const size = geometry.boundingBox!.getSize(new THREE.Vector3());
    const centre = geometry.boundingBox!.getCenter(new THREE.Vector3());
    const scale = new THREE.Vector3(
      1 + (line * 2) / Math.max(1, size.x),
      1 + (line * 2) / Math.max(1, size.y),
      1 + (line * 2) / Math.max(1, size.z),
    );
    const shell = new THREE.Mesh(geometry, ink);
    shell.scale.copy(scale);
    shell.position.set(centre.x * (1 - scale.x), centre.y * (1 - scale.y), centre.z * (1 - scale.z));
    mesh.add(shell);
  }
  return mesh;
}

const long = (s: Segment) => Math.hypot(s.bx - s.ax, s.by - s.ay);
const heading = (s: Segment) => Math.atan2(-(s.by - s.ay), s.bx - s.ax);

/** A box lying along a segment, standing from z to z + height. */
function beam(s: Segment, thick: number, height: number, z = 0, extra = thick) {
  const g = new THREE.BoxGeometry(long(s) + extra, thick, height);
  g.rotateZ(heading(s));
  g.translate((s.ax + s.bx) / 2, -(s.ay + s.by) / 2, z + height / 2);
  return g;
}

/** Many boxes drawn as one mesh, with one ink outline round them all. */
export function batch(group: THREE.Group, items: Segment[], material: THREE.Material, thick: number, height: number, z = 0, line = 2.2) {
  if (!items.length) return;
  const mesh = new THREE.Mesh(mergeGeometries(items.map((s) => beam(s, thick, height, z))), material);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  if (line) group.add(new THREE.Mesh(mergeGeometries(items.map((s) => beam(s, thick + line * 2, height + line * 2, z - line, thick + line * 2))), ink));
}

/** A thick ink line through points. */
export function inkLine(points: THREE.Vector3[], width: number, closed = true) {
  const curve = new THREE.CatmullRomCurve3(points, closed, "centripetal");
  return new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 2, width, 5, closed), inkFront);
}

/** Standing disc or post: its axis points up out of the board. */
export const disc = (radius: number, height: number, segments = 24, top = radius) =>
  new THREE.CylinderGeometry(top, radius, height, segments).rotateX(Math.PI / 2);

export function disposeScene(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const mesh = object as THREE.Mesh;
    mesh.geometry.dispose();
    if (object instanceof THREE.InstancedMesh) object.dispose(); // its per-copy buffers
    for (const material of [mesh.material].flat()) {
      if (material === ink || material === inkFront) continue;
      (material as THREE.MeshBasicMaterial).map?.dispose();
      material.dispose();
    }
  });
}
