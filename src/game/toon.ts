// Cel-shaded building blocks: stepped light, ink outlines.
import * as THREE from "three";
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
    for (const material of [mesh.material].flat()) {
      if (material === ink || material === inkFront) continue;
      (material as THREE.MeshBasicMaterial).map?.dispose();
      material.dispose();
    }
  });
}
