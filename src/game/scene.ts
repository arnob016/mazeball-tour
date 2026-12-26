// The 3D picture: a floating maze floor seen from a low angle, raised walls,
// district scenery around it. Reads the game state; changes nothing.
import * as THREE from "three";

import { BALLS, type BallId } from "./balls.ts";
import { BANDED, drawShine, MARK, SEE_THROUGH } from "./ballArt.ts";
import { BALLOON_RADIUS, BLAST_RADIUS, BOMB_RADIUS, BUMPER_RADIUS, CRATE_HALF, CRUMBLE_RADIUS, shrinesOf, WALL_RADIUS, type Level, type Segment, type Wall } from "./level.ts";
import { canvasTexture, crackTexture, paperTexture, stripeTexture, swirlTexture, topTexture, zoneTexture } from "./paint.ts";
import { buildHazards } from "./hazards.ts";
import { decorate } from "./props.ts";
import { buildShell } from "./shell.ts";
import { compassOpen, DT, gloomAt, timedOn, type State } from "./sim.ts";
import { SPIRITS, type Dot } from "./spirits.ts";
import { INK, THEMES } from "./theme.ts";
import { batch, disc, disposeScene, flat, ink, inked, toon } from "./toon.ts";

const HEIGHT = 26; // walls
const SLAB = 62; // thickness of the floor
const FOV = 28;
const LOOK = 1.12; // the ball is drawn a little bigger than it collides, to be found at a glance
const DROP = 22; // how far the view leans down to take in the underside
const TILT = (23 * Math.PI) / 180;

/** What to draw this frame. Positions are in board units. */
export type View = {
  angle: number; // board turn, radians clockwise
  x: number;
  y: number;
  state: State;
  ghost: { x: number; y: number } | null;
  now: number;
  /** Seconds since the run ended. */
  ended: number;
};

const length = (s: Segment) => Math.hypot(s.bx - s.ax, s.by - s.ay);

function arrowShape(size: number) {
  return new THREE.Shape(
    [[-0.9, 0.28], [0.05, 0.28], [0.05, 0.72], [1, 0], [0.05, -0.72], [0.05, -0.28], [-0.9, -0.28]].map(
      ([x, y]) => new THREE.Vector2(x! * size, y! * size),
    ),
  );
}

export class Scene3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 100, 9000);
  private board = new THREE.Group();
  private level!: Level;
  private moves: ((view: View, time: number) => void)[] = [];
  private shines = new Map<BallId, THREE.Texture>();
  private rolled = new THREE.Quaternion();
  private last = { x: 0, y: 0 };
  private size = { width: 1, height: 1 };
  /** Off for still pictures: no drop-in, no bobbing. */
  lively = true;
  /** Room left round the floor, in board units. A canvas with nothing beside
   * it needs more, or the scenery is cut off at its edges. */
  margin = 34;
  private born = -1;
  private ballAt = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  /** The canvas may be any shape; the floor is framed to fit, leaving room. */
  resize(width: number, height: number, pixelRatio = 1) {
    this.size = { width, height };
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.frame();
  }

  private frame() {
    const { width, height } = this.size;
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;
    const half = Math.tan((FOV * Math.PI) / 360);
    // Room for the whole floor however it is turned.
    const radius = Math.max(260, this.level?.reach ?? 470);
    const fill = aspect < 1 ? 1 : 0.97; // wide screens keep a sliver for the interface
    // More room up and down than across: the floor's thickness hangs below it.
    const distance = Math.max((radius + this.margin + DROP) / (half * fill), (radius + this.margin - 10) / (half * aspect));
    this.camera.position.set(0, -Math.sin(TILT) * distance, Math.cos(TILT) * distance);
    this.camera.lookAt(0, -10 - DROP, -16);
    this.camera.updateProjectionMatrix();
  }

  setLevel(level: Level, seed: number) {
    disposeScene(this.scene);
    for (const texture of this.shines.values()) texture.dispose();
    this.shines.clear();
    this.level = level;
    this.moves = [];
    this.rolled.identity();
    this.born = -1;
    this.last = { x: level.start.x, y: level.start.y };
    this.scene = new THREE.Scene();
    this.board = new THREE.Group();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8d86a8, 1.9));
    const sun = new THREE.DirectionalLight(0xfff0d8, 1.7);
    sun.position.set(-620, 520, 900);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = sun.shadow.camera;
    [s.left, s.right, s.top, s.bottom, s.near, s.far] = [-640, 640, 640, -640, 100, 2600];
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 1.2;
    this.scene.add(sun, this.board);
    this.buildFloor(seed);
    this.buildWalls();
    const shell = buildShell(level, seed, SLAB, HEIGHT);
    this.board.add(shell.group);
    // The collar's blinking and floating stop for people who ask for less motion.
    const still = !this.lively || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.moves.push((view) => shell.move(still ? 0 : view.now, view.angle));
    this.buildZones();
    this.buildFittings();
    this.buildCrates();
    buildHazards(level, (object, x, y, z) => this.put(object, x, y, z), this.moves);
    const islands = decorate(level, seed);
    this.board.add(islands);
    this.moves.push((view) => {
      if (this.lively) islands.children.forEach((island, i) => (island.position.z = Math.sin(view.now / 600 + i * 1.7) * 7));
    });
    this.buildBall();
    this.frame();
  }

  private put<T extends THREE.Object3D>(object: T, x: number, y: number, z: number) {
    object.position.set(x, -y, z);
    this.board.add(object);
    return object;
  }

  private buildFloor(seed: number) {
    const { level, board } = this;
    const theme = THEMES[level.stop];
    const points = (loop: { x: number; y: number }[]) => loop.map((p) => new THREE.Vector2(p.x, -p.y));
    const shape = new THREE.Shape(points(level.outline[0]!));
    for (const hole of level.outline.slice(1)) shape.holes.push(new THREE.Path(points(hole)));
    const slab = new THREE.ExtrudeGeometry(shape, { depth: SLAB, bevelEnabled: false });
    slab.translate(0, 0, -SLAB);
    const surface = topTexture(level.stop, seed);
    surface.repeat.set(1 / 1000, 1 / 1000);
    surface.offset.set(0.5, 0.5);
    const mesh = new THREE.Mesh(slab, [toon("#ffffff", surface), toon(theme.side)]);
    mesh.receiveShadow = true;
    board.add(mesh);
    const rims = level.outline.flatMap((loop) =>
      loop.map((p, i) => {
        const q = loop[(i + 1) % loop.length]!;
        return { ax: p.x, ay: p.y, bx: q.x, by: q.y };
      }),
    );
    batch(board, rims, toon(theme.trim), 6, 7, -26, 2);
    batch(board, rims, flat(INK), 6, 6, -SLAB - 2, 0);
    batch(board, rims, flat(INK), 5, 3, -2, 0);
  }

  private buildWalls() {
    const { level, board } = this;
    const theme = THEMES[level.stop];
    const of = (kind: Wall["kind"]) => level.walls.filter((w) => w.kind === kind);
    const thick = WALL_RADIUS * 2;

    batch(board, of("solid"), toon(theme.wall), thick, HEIGHT - 6, 0, 2.4);
    batch(board, of("solid"), toon(theme.cap), thick + 3, 6, HEIGHT - 6, 2);

    // Corner posts, topped with something from the district.
    const solid = of("solid");
    const posts = level.posts.filter((p) =>
      solid.some((w) => Math.hypot(w.ax - p.x, w.ay - p.y) < 1 || Math.hypot(w.bx - p.x, w.by - p.y) < 1),
    );
    const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, z: number, scale = 1) => {
      const mesh = new THREE.InstancedMesh(geometry, material, posts.length);
      const m = new THREE.Matrix4();
      posts.forEach((p, i) => mesh.setMatrixAt(i, m.makeScale(scale, scale, scale).setPosition(p.x, -p.y, z)));
      mesh.castShadow = material !== ink;
      board.add(mesh);
    };
    const topper: Record<Level["stop"], () => [THREE.BufferGeometry, string]> = {
      rooftop: () => [new THREE.SphereGeometry(7, 12, 8), "#d9775a"],
      arcade: () => [new THREE.BoxGeometry(10, 10, 10), "#ffd45a"],
      festival: () => [new THREE.SphereGeometry(9, 12, 10).scale(1, 1, 1.15), "#ff6a3d"],
      reef: () => [new THREE.IcosahedronGeometry(8, 0), "#ff9d8a"],
      onsen: () => [new THREE.SphereGeometry(9, 12, 8).scale(1, 1, 0.55), "#f8fbfd"],
      rift: () => [new THREE.OctahedronGeometry(9).scale(0.8, 0.8, 1.5), "#ffb14a"],
      inferno: () => [new THREE.ConeGeometry(8, 18, 6).rotateX(Math.PI / 2), "#ff7a2f"],
      frost: () => [new THREE.SphereGeometry(8, 12, 10), "#e4361f"],
      abyss: () => [new THREE.SphereGeometry(7, 12, 8), "#7ef0c8"],
      doom: () => [new THREE.DodecahedronGeometry(9), "#c9e03a"],
      hanabi: () => [disc(6, 14, 8), "#ffd23f"],
      sky: () => [new THREE.ConeGeometry(8, 16, 4).rotateX(Math.PI / 2), "#e8552f"],
    };
    instanced(disc(9, HEIGHT + 4, 10), toon(theme.wall), (HEIGHT + 4) / 2);
    instanced(disc(9, HEIGHT + 4, 10), ink, (HEIGHT + 4) / 2, 1.14);
    const [top, color] = topper[level.stop]();
    instanced(top, toon(color), HEIGHT + 10);
    instanced(top, ink, HEIGHT + 10, 1.25);

    this.buildCracked(of("cracked"));

    const paper = paperTexture();
    batch(board, of("paper"), new THREE.MeshToonMaterial({ map: paper, transparent: true, opacity: 0.92 }), 6, HEIGHT + 10, 0, 1.8);
    const lattice = stripeTexture("#fbf4e2", "#a8633c");
    lattice.repeat.set(3, 1);
    batch(board, of("paper"), toon("#ffffff", lattice), 12, 5, HEIGHT + 10, 1.8);
    batch(board, of("paper"), flat("#fbf4e2"), 26, 1, 0, 0);

    // Bamboo bars with daylight between them.
    const bars = of("grate");
    if (bars.length) {
      const at = bars.flatMap((w) => {
        const n = Math.max(2, Math.round(length(w) / 24));
        return Array.from({ length: n }, (_, i) => {
          const t = (i + 0.5) / n;
          return { x: w.ax + (w.bx - w.ax) * t, y: w.ay + (w.by - w.ay) * t };
        });
      });
      for (const [material, radius] of [[toon("#8dc449"), 5.5], [ink, 7.4]] as const) {
        const mesh = new THREE.InstancedMesh(disc(radius, HEIGHT + 4, 10), material, at.length);
        const m = new THREE.Matrix4();
        at.forEach((p, i) => mesh.setMatrixAt(i, m.makeTranslation(p.x, -p.y, (HEIGHT + 4) / 2)));
        mesh.castShadow = material !== ink;
        board.add(mesh);
      }
      batch(board, bars, toon("#5f8f34"), 5, 5, HEIGHT - 6, 1.4);
    }

    const hurdles = of("hurdle");
    if (hurdles.length) {
      const map = stripeTexture("#fdf6e6", "#e8457a");
      map.repeat.set(2, 1);
      batch(board, hurdles, toon("#ffffff", map), 8, 11, 0, 2);
    }

    // Gaps in the floor.
    batch(board, of("pit"), flat("#ffd23f"), 34, 1.2, 0, 0);
    batch(board, of("pit"), flat("#14111f"), 26, 1.6, 0.4, 0);

    this.buildDoors();
  }

  private buildCracked(walls: Wall[]) {
    if (!walls.length) return;
    const material = toon("#ffffff", crackTexture());
    const bits = new Map<number, Wall[]>();
    for (const w of walls) bits.set(w.bit, [...(bits.get(w.bit) ?? []), w]);
    for (const [bit, pieces] of bits) {
      const group = new THREE.Group();
      batch(group, pieces, material, WALL_RADIUS * 2, HEIGHT - 2);
      this.board.add(group);
      const rubble = new THREE.Group();
      for (const w of pieces)
        for (let i = 0; i < 7; i++) {
          const rock = inked(new THREE.DodecahedronGeometry(4 + (i % 3) * 2), toon("#c9925f"), 1.4);
          const t = (i + 0.5) / 7;
          rock.position.set(w.ax + (w.bx - w.ax) * t + ((i * 13) % 17) - 8, -(w.ay + (w.by - w.ay) * t + ((i * 29) % 19) - 9), 4);
          rubble.add(rock);
        }
      this.board.add(rubble);
      this.moves.push((view) => {
        const broken = !!(view.state.smashed & bit);
        group.visible = !broken;
        rubble.visible = broken;
      });
    }
  }

  /** Shutters, compass doors and one-way flaps: walls that come and go. */
  private buildDoors() {
    const { level, board } = this;
    const doors = new Map<string, Wall[]>();
    for (const w of level.walls)
      if (w.kind === "red" || w.kind === "blue" || w.kind === "compass" || w.kind === "oneway" || w.kind === "locked") {
        const k = `${w.kind}${w.mx},${w.my}`;
        doors.set(k, [...(doors.get(k) ?? []), w]);
      }
    for (const pieces of doors.values()) {
      const { kind, mx, my, nx, ny } = pieces[0]!;
      const door = new THREE.Group();
      const color = { red: "#e4361f", blue: "#2f7fe0", compass: "#ffc93c", oneway: "#c98a54", locked: "#f2a41f" }[kind as "red"];
      if (kind === "oneway") {
        batch(door, pieces, new THREE.MeshToonMaterial({ color, transparent: true, opacity: 0.55 }), 5, 16, 0, 1.6);
      } else {
        batch(door, pieces, toon(color), 10, HEIGHT - 4, 0, 2);
        batch(door, pieces, toon("#fdf6e6"), 12, 4, HEIGHT - 10, 0);
      }
      board.add(door);
      // A track in the door's colour, so it can be read when it is down.
      batch(board, pieces, flat(color), 12, 1, 0, 0);
      if (kind === "compass" || kind === "oneway") {
        const mark = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape(20)), flat(kind === "compass" ? "#ffc93c" : "#fdfcfb"));
        const edge = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape(25)), flat(INK));
        const holder = new THREE.Group();
        edge.position.set(-0.5, 0, 0);
        mark.position.z = 0.4;
        holder.add(edge, mark);
        holder.rotation.z = Math.atan2(-ny, nx);
        if (kind === "compass") {
          // The arrow floats over the door, where it stays readable.
          this.put(holder, mx, my, HEIGHT + 16);
          this.moves.push((view) => {
            const open = compassOpen({ nx, ny }, view.angle);
            holder.scale.setScalar(open ? 1.25 : 0.9);
          });
        } else this.put(holder, mx, my, HEIGHT + 4);
      }
      if (kind === "locked") {
        const lock = new THREE.Group();
        const body = inked(new THREE.BoxGeometry(24, 20, 9), toon("#ffd23f"), 2);
        const hoop = inked(new THREE.TorusGeometry(8, 3, 8, 16, Math.PI), toon("#cbd3e1"), 1.6);
        hoop.position.y = 10;
        const hole = new THREE.Mesh(new THREE.CircleGeometry(3.6, 12), flat(INK));
        hole.position.z = 5.2;
        lock.add(body, hoop, hole);
        this.put(lock, mx, my, HEIGHT + 12);
        this.moves.push((view) => {
          lock.visible = !view.state.keyed;
          door.visible = !view.state.keyed;
          lock.rotation.z = view.angle;
        });
        continue;
      }
      if (kind === "oneway") continue;
      this.moves.push((view) => {
        const open = kind === "red" ? view.state.lit : kind === "blue" ? !view.state.lit : compassOpen({ nx, ny }, view.angle);
        door.scale.z += ((open ? 0.05 : 1) - door.scale.z) * 0.3;
        door.visible = door.scale.z > 0.08;
      });
    }
  }

  private buildZones() {
    const { level } = this;
    for (const zone of level.zones) {
      const map = zoneTexture(zone.kind);
      map.center.set(0.5, 0.5);
      map.repeat.set(2, 2);
      const sheet = new THREE.Mesh(new THREE.CircleGeometry(zone.r, 48), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
      sheet.rotation.z = Math.atan2(-zone.dy, zone.dx);
      this.put(sheet, zone.x, zone.y, 1.4);
      if (zone.kind === "boost") this.moves.push((view) => (map.offset.x = -view.now / 500));
      if (zone.kind === "magnet") {
        // A horseshoe magnet, and rings that close in on it.
        const horseshoe = new THREE.Group();
        const bend = inked(new THREE.TorusGeometry(13, 5.5, 10, 20, Math.PI), toon("#e4361f"), 2);
        horseshoe.add(bend);
        for (const side of [-1, 1]) {
          const leg = inked(new THREE.BoxGeometry(11, 10, 11), toon("#e4361f"), 1.8);
          leg.position.set(side * 13, -5, 0);
          const tip = inked(new THREE.BoxGeometry(11, 8, 11), toon("#eef2f8"), 1.8);
          tip.position.set(side * 13, -14, 0);
          horseshoe.add(leg, tip);
        }
        this.put(horseshoe, zone.x, zone.y, 12);
        const rings = [0, 0.5].map(() => this.put(new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40), new THREE.MeshBasicMaterial({ color: "#3a4a8a", transparent: true, depthWrite: false })), zone.x, zone.y, 2.4));
        this.moves.push((view) => {
          horseshoe.rotation.z = view.angle;
          rings.forEach((ring, k) => {
            const t = (view.now / 900 + k / 2) % 1;
            ring.scale.setScalar(zone.r * (1 - t * 0.75));
            ring.material.opacity = 0.2 + t * 0.6;
          });
        });
      }
      if (zone.kind === "water") {
        const surface = new THREE.Mesh(new THREE.CircleGeometry(zone.r, 48), new THREE.MeshBasicMaterial({ color: "#bfeaff", transparent: true, opacity: 0.24, depthWrite: false }));
        this.put(surface, zone.x, zone.y, 22);
        this.moves.push((view) => {
          map.offset.x = view.now / 2400;
          surface.position.z = 22 + 2 * Math.sin(view.now / 350 + zone.x);
        });
      }
      if (zone.kind === "mud")
        for (let i = 0; i < 4; i++) {
          const bubble = this.put(new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), toon("#a59a4c")), zone.x + Math.cos(i * 1.7) * zone.r * 0.6, zone.y + Math.sin(i * 1.7) * zone.r * 0.6, 0);
          this.moves.push((view) => bubble.scale.setScalar(0.5 + 0.4 * Math.abs(Math.sin(view.now / 500 + i))));
        }
      if (zone.kind === "fan") {
        // A paper pinwheel on a short pole at the upwind side.
        const wheel = new THREE.Group();
        for (let i = 0; i < 4; i++) {
          const blade = inked(new THREE.ConeGeometry(9, 24, 3), toon(i % 2 ? "#43b8c8" : "#fdf6e6"), 1.6);
          blade.rotation.z = (i * Math.PI) / 2;
          blade.position.set(-Math.sin((i * Math.PI) / 2) * 13, Math.cos((i * Math.PI) / 2) * 13, 0);
          wheel.add(blade);
        }
        wheel.add(inked(disc(6, 12, 12), toon("#e4361f"), 1.6));
        const x = zone.x - zone.dx * zone.r * 0.8;
        const y = zone.y - zone.dy * zone.r * 0.8;
        const pole = inked(disc(3, 30, 8), toon("#8b5e44"), 1.2);
        this.put(pole, x, y, 15);
        this.put(wheel, x, y, 36);
        this.moves.push((view, time) => {
          const on = timedOn(zone, time);
          sheet.material.opacity = on ? 1 : 0.22; // faint while resting, so you can plan
          map.offset.x = -view.now / 220;
          wheel.rotation.z = on ? view.now / 50 : view.now / 900;
        });
      }
    }
  }

  private buildFittings() {
    const { level } = this;
    const theme = THEMES[level.stop];

    // The spirits to gather: each district has its own shape and colour.
    const kind = SPIRITS[level.stop];
    const SPIRIT_SIZE = 17;
    const outline = (dots: Dot[]) => new THREE.Shape(dots.map(([x, y]) => new THREE.Vector2(x * SPIRIT_SIZE, y * SPIRIT_SIZE)));
    level.wisps.forEach((w, i) => {
      const wisp = new THREE.Group();
      const body = new THREE.ExtrudeGeometry(outline(kind.outline), { depth: 9, bevelEnabled: false, curveSegments: 1 });
      body.translate(0, 0, -4.5);
      wisp.add(inked(body, flat(kind.color), 2.6));
      kind.marks.forEach((mark, n) => {
        const patch = new THREE.Mesh(new THREE.ShapeGeometry(outline(mark.points)), flat(mark.color));
        patch.position.z = 4.8 + n * 0.1;
        wisp.add(patch);
      });
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 6), flat(INK));
        eye.position.set(side * kind.eyes[0] * SPIRIT_SIZE, kind.eyes[1] * SPIRIT_SIZE, 5.4);
        wisp.add(eye);
      }
      this.put(wisp, w.x, w.y, 24);
      const ring = this.put(new THREE.Mesh(new THREE.RingGeometry(21, 25, 32), flat(kind.color)), w.x, w.y, 2);
      let caught = -1;
      this.moves.push((view) => {
        const gone = !!(view.state.wisps & (1 << i));
        caught = !gone ? -1 : caught < 0 ? view.now : caught;
        const t = gone ? Math.min(1, (view.now - caught) / 450) : 0;
        wisp.visible = ring.visible = t < 1;
        wisp.position.z = 24 + Math.sin(view.now / 320 + i * 2) * 4 + t * 90;
        wisp.scale.setScalar(gone ? (1 - t) * (1 + Math.sin(t * Math.PI) * 1.4) : 1);
        wisp.rotation.z = view.angle + t * 9;
        ring.scale.setScalar(gone ? 1 + t * 3 : 1 + 0.14 * Math.sin(view.now / 220 + i));
      });
    });

    this.buildGoal();
    this.buildKey();
    this.buildFoes();

    if (level.charm) {
      const charm = level.charm;
      const color = charm.ball ? BALLS[charm.ball].body : "#e4361f";
      const amulet = new THREE.Group();
      const pouch = inked(new THREE.BoxGeometry(20, 8, 26), toon(color), 2.2);
      const label = new THREE.Mesh(new THREE.PlaneGeometry(8, 16).rotateX(Math.PI / 2), flat("#ffd23f"));
      label.position.y = -5.2;
      const tie = inked(new THREE.TorusGeometry(6, 2, 8, 16).rotateX(Math.PI / 2), toon("#ffd23f"), 1.4);
      tie.position.z = 18;
      amulet.add(pouch, label, tie);
      amulet.scale.setScalar(1.3);
      this.put(amulet, charm.x, charm.y, 24);
      this.moves.push((view) => {
        amulet.visible = !view.state.charm;
        amulet.rotation.set(0, Math.sin(view.now / 500) * 0.35, view.angle);
      });
    }

    for (const shrine of shrinesOf(level)) {
      const type = BALLS[shrine.ball];
      this.put(inked(disc(30, 6, 8), toon("#cbc5b8"), 2), shrine.x, shrine.y, 3);
      this.put(new THREE.Mesh(new THREE.RingGeometry(19, 25, 32), flat(type.body)), shrine.x, shrine.y, 6.5);
      const statue = new THREE.Group();
      const orb = inked(new THREE.SphereGeometry(type.radius * 0.72, 20, 14), toon(type.body), 2);
      const band = new THREE.Mesh(new THREE.TorusGeometry(type.radius * 0.72, 1.8, 8, 32), flat(MARK[shrine.ball]));
      statue.add(orb, band);
      this.put(statue, shrine.x, shrine.y, 34);
      // Daily rooms take their shrines in turn: an arrow hangs over the next one.
      const turn = level.shrines?.indexOf(shrine) ?? -1;
      if (turn >= 0) {
        const arrow = inked(new THREE.ConeGeometry(17, 30, 4).rotateX(-Math.PI / 2), toon("#ffd23f"), 3);
        this.put(arrow, shrine.x, shrine.y, 92);
        this.moves.push((view) => {
          arrow.visible = turn === level.shrines!.findIndex((other) => other.ball === view.state.ball) + 1;
          arrow.position.z = 92 + Math.abs(Math.sin(view.now / 260)) * 18;
          arrow.rotation.z = view.angle;
        });
      }
      this.moves.push((view) => {
        statue.visible = view.state.ball !== shrine.ball;
        statue.position.z = 34 + Math.sin(view.now / 350) * 3;
        statue.rotation.z = view.angle;
      });
    }

    if (level.switchAt) {
      const at = level.switchAt;
      this.put(inked(disc(32, 5, 6), toon("#3a3f66"), 2), at.x, at.y, 2.5);
      const lamp = new THREE.Group();
      const red = toon("#e4361f");
      const body = inked(new THREE.SphereGeometry(13, 18, 12).scale(1, 1, 1.25), red, 2);
      const lid = inked(disc(8, 5, 12), toon("#2e3350"), 1.4);
      lid.position.z = 17;
      lamp.add(body, lid);
      this.put(lamp, at.x, at.y, 30);
      this.moves.push((view) => {
        red.color.set(view.state.lit ? "#ffe27a" : "#e4361f");
        lamp.scale.setScalar(view.state.onSwitch ? 1.2 : 1);
      });
    }

    level.glooms.forEach((g, i) => {
      // An inky blob with staring eyes.
      const blob = new THREE.Group();
      // Each new world has its own kind: imps, snow sprites, jellyfish, skulls.
      const skin = { inferno: "#201318", frost: "#4a86b8", abyss: "#3fbfa4", doom: "#e8e0c8" }[level.stop as "doom"] ?? "#4a2f6e";
      if (level.stop === "inferno")
        for (const side of [-1, 1]) {
          const horn = inked(new THREE.ConeGeometry(4, 13, 8).rotateX(Math.PI / 2), toon("#ffd97a"), 1.4);
          horn.position.set(side * 8, 5, g.r);
          blob.add(horn);
        }
      const body = inked(new THREE.SphereGeometry(g.r, 20, 14), toon(skin), 2.6);
      body.scale.set(1, 1, 0.85);
      blob.add(body);
      for (let k = 0; k < 6; k++) {
        const drip = inked(new THREE.SphereGeometry(level.stop === "abyss" ? 3.6 : 5, 10, 8), toon(skin), 1.6);
        drip.position.set(Math.cos(k * 1.05) * g.r * 0.95, Math.sin(k * 1.05) * g.r * 0.95, -8);
        blob.add(drip);
      }
      const eyes = new THREE.Group();
      const pupils: THREE.Mesh[] = [];
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(4.6, 10, 8), flat("#fdfcfb"));
        eye.position.set(side * 5.6, -3, g.r * 0.85);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(level.stop === "doom" ? 3.4 : 2, 8, 6), flat(INK));
        pupil.position.set(side * 5, -4, g.r * 0.85 + 4);
        eyes.add(eye, pupil);
        pupils.push(pupil);
      }
      blob.add(eyes);
      this.put(blob, g.x, g.y, 13);
      this.moves.push((view, time) => {
        const at = gloomAt(g, time);
        blob.position.set(at.x, -at.y, 13);
        const dx = this.ballAt.x - at.x;
        const dy = at.y - this.ballAt.y;
        const far = Math.hypot(dx, dy) || 1;
        const c = Math.cos(view.angle);
        const n = Math.sin(view.angle);
        pupils.forEach((pupil, k) => {
          pupil.position.x = (k ? 5.6 : -5.6) + ((dx * c + dy * n) / far) * 2.4;
          pupil.position.y = -3 + ((dy * c - dx * n) / far) * 2.4;
        });
        // They puff up when you come close.
        const near = far < 110 ? 1.22 : 1;
        const breathe = near * (1 + 0.07 * Math.sin(view.now / (near > 1 ? 70 : 190) + i));
        blob.scale.set(breathe, breathe, near * (2 - breathe / near));
        eyes.rotation.z = view.angle;
      });
    });

    level.crumbles.forEach((tile, i) => {
      const map = canvasTexture(128, 128, (c) => {
        c.fillStyle = "#b8a48c";
        c.fillRect(0, 0, 128, 128);
        c.strokeStyle = INK;
        c.lineWidth = 6;
        c.strokeRect(3, 3, 122, 122);
        c.lineWidth = 4;
        for (const path of [[64, 4, 56, 44, 76, 66, 60, 124], [56, 44, 4, 58], [76, 66, 124, 84]]) {
          c.beginPath();
          for (let k = 0; k < path.length; k += 2) c.lineTo(path[k]!, path[k + 1]!);
          c.stroke();
        }
      });
      const size = CRUMBLE_RADIUS * 1.7;
      const slab = this.put(new THREE.Mesh(new THREE.PlaneGeometry(size, size), flat("#ffffff", map)), tile.x, tile.y, 1.2);
      const hole = this.put(new THREE.Mesh(new THREE.CircleGeometry(CRUMBLE_RADIUS, 9), flat("#14111f")), tile.x, tile.y, 1.3);
      this.moves.push((view) => {
        const fallen = !!(view.state.crumbled & (1 << i));
        slab.visible = !fallen;
        hole.visible = fallen;
        slab.rotation.z = view.state.standing === i ? Math.sin(view.now / 30) * 0.06 : 0;
      });
    });

    level.bumpers.forEach((b, i) => {
      // A little taiko drum.
      const drum = new THREE.Group();
      drum.add(inked(disc(BUMPER_RADIUS + 1, 24, 20), toon("#c0392b"), 2.4));
      const skin = inked(disc(BUMPER_RADIUS - 1, 4, 20), toon("#fdf6e6"), 1.6);
      skin.position.z = 14;
      const mark = new THREE.Mesh(new THREE.RingGeometry(4, 7, 20), flat(theme.accent));
      mark.position.z = 16.5;
      drum.add(skin, mark);
      this.put(drum, b.x, b.y, 12);
      let hit = -1000;
      this.moves.push((view) => {
        if (view.state.bumped === i) hit = view.now;
        const t = Math.max(0, 1 - (view.now - hit) / 180);
        drum.scale.set(1 + t * 0.35, 1 + t * 0.35, 1 - t * 0.3);
      });
    });
  }

  /** Crates: a shadow warns where one is coming, then it drops in. */
  private buildCrates() {
    this.level.crates.forEach((crate, i) => {
      const map = canvasTexture(128, 128, (c) => {
        c.fillStyle = "#c8905a";
        c.fillRect(0, 0, 128, 128);
        c.strokeStyle = INK;
        c.lineWidth = 7;
        c.strokeRect(4, 4, 120, 120);
        c.strokeRect(22, 22, 84, 84);
        c.beginPath();
        c.moveTo(22, 106);
        c.lineTo(106, 22);
        c.stroke();
      });
      const size = CRATE_HALF * 2;
      const turn = -Math.atan2(crate.uy, crate.ux);
      const box = this.put(inked(new THREE.BoxGeometry(size, size, size), toon("#ffffff", map), 2.6), crate.x, crate.y, size / 2);
      const shade = new THREE.MeshBasicMaterial({ color: INK, transparent: true, depthWrite: false });
      const shadow = this.put(new THREE.Mesh(new THREE.PlaneGeometry(size + 14, size + 14), shade), crate.x, crate.y, 2);
      box.rotation.z = shadow.rotation.z = turn;
      box.visible = shadow.visible = false;
      let landed = -1;
      this.moves.push((view) => {
        const down = !!(view.state.crates & (1 << i));
        if (!down) landed = -1;
        else if (landed < 0) landed = view.now;
        const coming = !down && view.state.tick >= crate.at - 2 * 120;
        shadow.visible = coming;
        if (coming) shade.opacity = 0.3 + 0.2 * Math.sin(view.now / 90);
        box.visible = down;
        const fall = down ? Math.max(0, 1 - (view.now - landed) / 260) : 0;
        box.position.z = size / 2 + fall * fall * 520;
      });
    });
  }

  /** The way home: a shrine gate, sealed until every spirit is gathered. */
  private buildKey() {
    const at = this.level.keyAt;
    if (!at) return;
    const gold = () => toon("#ffd23f");
    const key = new THREE.Group();
    const bow = inked(new THREE.TorusGeometry(9, 3.6, 10, 20), gold(), 2);
    bow.position.y = 9;
    const shaft = inked(new THREE.BoxGeometry(5.5, 24, 5.5), gold(), 1.8);
    shaft.position.y = -10;
    key.add(bow, shaft);
    for (const y of [-14, -21]) {
      const tooth = inked(new THREE.BoxGeometry(9, 4, 5), gold(), 1.4);
      tooth.position.set(6, y, 0);
      key.add(tooth);
    }
    this.put(key, at.x, at.y, 26);
    const ring = this.put(new THREE.Mesh(new THREE.RingGeometry(22, 26, 32), flat("#f2a41f")), at.x, at.y, 2);
    this.moves.push((view) => {
      key.visible = ring.visible = !view.state.keyed;
      key.position.z = 26 + Math.sin(view.now / 330) * 3;
      key.rotation.z = view.angle + 0.5;
      ring.scale.setScalar(1 + 0.12 * Math.sin(view.now / 240));
    });
  }

  /** Bombs and balloons, wherever the run has them now. */
  private buildFoes() {
    const { level } = this;
    [...level.bombs, ...level.balloons].forEach((start, i) => {
      const bomb = i < level.bombs.length;
      const body = new THREE.Group();
      let spark: THREE.Mesh | undefined;
      if (bomb) {
        body.add(inked(new THREE.SphereGeometry(BOMB_RADIUS + 1, 18, 12), toon("#2b2d42"), 2.6));
        const band = new THREE.Mesh(new THREE.TorusGeometry(BOMB_RADIUS + 1, 2.4, 8, 24), flat("#e4361f"));
        const cap = inked(disc(5, 7, 10), toon("#cbd3e1"), 1.4);
        cap.position.set(0, 0, BOMB_RADIUS + 3);
        spark = new THREE.Mesh(new THREE.OctahedronGeometry(6), flat("#ffd23f"));
        spark.position.set(3, 4, BOMB_RADIUS + 11);
        const glint = new THREE.Mesh(new THREE.SphereGeometry(3.4, 8, 6), flat("#ffffff"));
        glint.position.set(-6, 5, BOMB_RADIUS);
        body.add(band, cap, spark, glint);
      } else {
        body.add(inked(new THREE.SphereGeometry(BALLOON_RADIUS - 2, 18, 12), toon("#e8457a"), 2.4));
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const thorn = inked(new THREE.ConeGeometry(3.6, 9, 6).rotateZ(-Math.PI / 2), toon("#fdf6e6"), 1.2);
          thorn.position.set(Math.cos(a) * (BALLOON_RADIUS + 1), Math.sin(a) * (BALLOON_RADIUS + 1), 0);
          thorn.rotation.z = a;
          body.add(thorn);
        }
        for (const side of [-1, 1]) {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(2.4, 8, 6), flat(INK));
          eye.position.set(side * 4.5, 1, BALLOON_RADIUS - 2);
          body.add(eye);
        }
      }
      body.scale.setScalar(1.25); // drawn bigger than it collides, like the ball
      this.put(body, start.x, start.y, BOMB_RADIUS);
      const flash = this.put(new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: bomb ? "#ffd23f" : "#ffffff", transparent: true, depthWrite: false, depthTest: false })), start.x, start.y, 30);
      flash.renderOrder = 9;
      let burst = -1;
      this.moves.push((view) => {
        const gone = !!(view.state.gone & (1 << i));
        const x = view.state.foes[i * 4]!;
        const y = view.state.foes[i * 4 + 1]!;
        burst = !gone ? -1 : burst < 0 ? view.now : burst;
        const t = gone ? (view.now - burst) / 320 : 1;
        body.visible = !gone;
        flash.visible = gone && t < 1;
        if (flash.visible) {
          flash.position.set(x, -y, 30);
          flash.scale.setScalar((bomb ? BLAST_RADIUS : 30) * (0.3 + 0.7 * t));
          flash.material.opacity = 0.85 * (1 - t);
        }
        body.position.set(x, -y, bomb ? BOMB_RADIUS : BALLOON_RADIUS + 5 + Math.sin(view.now / 260 + i) * 2.5);
        body.rotation.z = view.angle;
        if (spark) {
          spark.scale.setScalar(0.7 + 0.45 * Math.abs(Math.sin(view.now / 90 + i)));
          spark.rotation.z = view.now / 120;
        }
      });
    });
  }

  private buildGoal() {
    const { level } = this;
    const { x, y } = level.goal;
    const all = (1 << level.wisps.length) - 1;
    this.put(inked(disc(31, 4, 32), toon("#b9b3a6"), 2), x, y, 2);
    const swirl = swirlTexture("#6fe8d8");
    const well = this.put(new THREE.Mesh(new THREE.CircleGeometry(25, 32), flat("#ffffff", swirl)), x, y, 4.6);
    const gate = new THREE.Group();
    const red = toon("#e4361f");
    for (const side of [-1, 1]) {
      const post = inked(disc(4.5, 48, 10), red, 1.8);
      post.position.set(side * 20, 0, 22);
      gate.add(post);
    }
    const beamTop = inked(new THREE.BoxGeometry(60, 10, 8), toon("#2e3350"), 1.8);
    beamTop.position.z = 47;
    const beamLow = inked(new THREE.BoxGeometry(50, 7, 6), red, 1.6);
    beamLow.position.z = 35;
    // Paper charms on a rope bar the way until the spirits are home.
    const seal = new THREE.Group();
    const rope = inked(new THREE.BoxGeometry(40, 3, 3), toon("#ffd23f"), 1.2);
    rope.position.z = 26;
    seal.add(rope);
    for (const side of [-1, 0, 1]) {
      const slip = inked(new THREE.BoxGeometry(8, 2, 17), toon("#fdf6e6"), 1.4);
      slip.position.set(side * 11, -1, 16);
      seal.add(slip);
    }
    gate.add(beamTop, beamLow, seal);
    const lean = new THREE.Group();
    lean.add(gate);
    gate.rotation.x = -0.9;
    gate.position.y = -16;
    this.put(lean, x, y, 6);
    const pulse = this.put(new THREE.Mesh(new THREE.RingGeometry(33, 39, 40), flat("#ffd23f")), x, y, 5);
    let opened = -1;
    this.moves.push((view) => {
      const ready = view.state.wisps === all;
      opened = !ready ? -1 : opened < 0 ? view.now : opened;
      const t = ready ? Math.min(1, (view.now - opened) / 500) : 0;
      seal.visible = t < 1;
      seal.position.z = 20 + t * 70;
      seal.scale.setScalar(1 - t);
      well.visible = ready;
      well.rotation.z = -view.now / 400;
      well.scale.setScalar(ready ? t + Math.sin(t * Math.PI) * 0.6 : 0);
      pulse.visible = ready;
      pulse.scale.setScalar(1 + (((view.now - opened) / 900) % 1) * 0.7);
      lean.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.35);
      // The gate stands square to the screen however the floor turns.
      lean.rotation.z = view.angle;
    });
  }

  /** The shine, and the outline of a see-through ball, stay upright on screen. */
  private shineTexture(ball: BallId) {
    let texture = this.shines.get(ball);
    if (!texture) {
      texture = canvasTexture(128, 128, (c) => {
        c.translate(64, 64);
        if (SEE_THROUGH[ball]) {
          c.strokeStyle = INK;
          c.lineWidth = 5;
          if (ball === "yurei") c.setLineDash([18, 12]);
          c.beginPath();
          c.arc(0, 0, 61, 0, Math.PI * 2);
          c.stroke();
        }
        drawShine(c, 60);
      });
      this.shines.set(ball, texture);
    }
    return texture;
  }

  /** Each ball carries a marking, so you can see it roll. */
  private coat(id: BallId) {
    return canvasTexture(256, 128, (c) => {
      c.fillStyle = BALLS[id].body;
      c.fillRect(0, 0, 256, 128);
      c.fillStyle = MARK[id];
      const dot = (x: number, y: number, r: number) => {
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      };
      if (BANDED[id]) {
        c.fillRect(0, 42, 256, 44);
        if (id === "kabu") for (let x = 0; x < 256; x += 64) c.fillRect(x, 0, 16, 44); // crests
        if (id === "goro") {
          c.fillStyle = BALLS.goro.body; // rivets punched out of the band
          for (let x = 16; x < 256; x += 42) dot(x, 64, 8);
        }
      } else if (id === "mochi") {
        for (let i = 0; i < 26; i++) dot((i * 61) % 256, 16 + ((i * 37) % 96), 6 + (i % 3) * 3);
      } else if (id === "pyon") {
        c.fillRect(0, 44, 256, 9);
        c.fillRect(0, 76, 256, 9);
      } else c.fillRect(0, 54, 256, 20);
    });
  }

  private buildBall() {
    // One body per kind; the one in play is shown.
    const bodies = new Map<BallId, THREE.Mesh>();
    const ball = new THREE.Group();
    const head = new THREE.Group(); // the shine stays upright on screen
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flat("#ffffff", this.shineTexture("pom")));
    shine.material.depthWrite = false;
    head.add(shine);
    const body = (id: BallId) => {
      let mesh = bodies.get(id);
      if (mesh) return mesh;
      const type = BALLS[id];
      const material = toon("#ffffff", this.coat(id));
      // A see-through ball cannot wear the ink shell (the dark would show
      // through); its outline comes with the shine instead.
      const clear = SEE_THROUGH[id];
      if (clear) material.opacity = clear;
      mesh = inked(new THREE.SphereGeometry(type.radius + 1, 32, 24), material, clear ? 0 : 3);
      onTop(mesh, 13);
      bodies.set(id, mesh);
      ball.add(mesh);
      return mesh;
    };
    const ghost = new THREE.Mesh(new THREE.SphereGeometry(16, 20, 16), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.4, depthWrite: false }));
    this.board.add(ball, ghost);
    this.scene.add(head);
    // The ball is always drawn on top: it rests against the near wall, which
    // would otherwise hide half of it.
    const onTop = (object: THREE.Object3D, order: number) =>
      object.traverse((part) => {
        if (!(part instanceof THREE.Mesh)) return;
        const mesh = part as THREE.Mesh;
        const material = (mesh.material as THREE.Material).clone();
        material.depthTest = false;
        material.transparent = true;
        mesh.material = material;
        mesh.renderOrder = material.side === THREE.BackSide ? order - 1 : order;
      });
    onTop(shine, 14);
    // Afterimages when it is flying, dust and a squash when it hits.
    const dot = new THREE.CircleGeometry(1, 16);
    const speck = (color: string, order: number) => {
      const mesh = new THREE.Mesh(dot, new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false }));
      mesh.renderOrder = order;
      mesh.visible = false;
      this.board.add(mesh);
      return mesh;
    };
    const trail = Array.from({ length: 10 }, () => speck("#ffffff", 8));
    const past: { x: number; y: number }[] = [];
    const dust = Array.from({ length: 24 }, (_, i) => ({ mesh: speck(i % 2 ? "#fffdf6" : "#ffe9a8", 10), born: -1000, x: 0, y: 0, dx: 0, dy: 0 }));
    let nextDust = 0;
    let was = { vx: 0, vy: 0, tick: 0 };
    let back = -1000; // when the ball last reappeared at the start
    const calm = !this.lively || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let hit = { at: -1000, angle: 0, force: 0 };
    const axis = new THREE.Vector3();
    const spin = new THREE.Quaternion();
    const spot = new THREE.Vector3();
    this.moves.push((view) => {
      const { state } = view;
      const type = BALLS[state.ball];
      const r = type.radius + 1;
      let { x, y } = view;
      let scale = 1;
      let z = type.rolls ? r : r + 6 + Math.sin(view.now / 220) * 2;
      if (state.status === "won") {
        const t = Math.min(1, view.ended / 0.35);
        x += (this.level.goal.x - x) * t;
        y += (this.level.goal.y - y) * t;
        scale = 1 - 0.55 * t;
        z += 14 * t;
      }
      if (state.status === "dead" && state.cause === "fall") scale = Math.max(0.05, 1 - view.ended * 2.4);
      // A ball that is burned, zapped or caught is thrown up the screen, then gone.
      if (state.status === "dead" && state.cause === "lava") scale = Math.max(0.05, 1 - view.ended * 1.5);
      else if (state.status === "dead" && state.cause !== "fall" && state.cause !== "gloom" && !calm) {
        const t = Math.min(1, view.ended / 0.6);
        const hop = Math.sin(t * Math.PI) * 90;
        x -= Math.sin(view.angle) * hop;
        y -= Math.cos(view.angle) * hop;
        scale = t < 0.5 ? 1 + t * 0.7 : Math.max(0.05, 1.35 - (t - 0.5) * 2.6);
      }
      // Roll by the distance covered.
      const dx = x - this.last.x;
      const dy = y - this.last.y;
      const moved = Math.hypot(dx, dy);
      if (moved > 0.01 && moved < 80 && type.rolls) {
        axis.set(dy / moved, dx / moved, 0);
        this.rolled.premultiply(spin.setFromAxisAngle(axis, moved / r));
      }
      this.last = { x, y };
      const now = body(state.ball);
      for (const mesh of bodies.values()) mesh.visible = mesh === now;
      this.ballAt = { x, y };
      if (state.tick < was.tick) {
        back = view.now;
        was = { vx: 0, vy: 0, tick: 0 };
        past.length = 0;
      }
      if (state.tick === 0) was = { vx: 0, vy: 0, tick: 0 };
      if (state.tick !== was.tick) {
        const jx = state.vx - was.vx;
        const jy = state.vy - was.vy;
        const jolt = Math.hypot(jx, jy);
        if (jolt > 170 && view.now - hit.at > 120) {
          hit = { at: view.now, angle: Math.atan2(-jy, jx), force: Math.min(1, jolt / 600) };
          for (let k = 0; k < 4 + hit.force * 4; k++) {
            const puff = dust[nextDust++ % dust.length]!;
            const spread = hit.angle + Math.PI + (k % 2 ? 1 : -1) * (0.7 + k * 0.17);
            Object.assign(puff, { born: view.now, x: x + Math.cos(spread) * r, y: -y + Math.sin(spread) * r, dx: Math.cos(spread), dy: Math.sin(spread) });
          }
        }
        was = { vx: state.vx, vy: state.vy, tick: state.tick };
        past.unshift({ x, y });
        past.length = Math.min(past.length, trail.length + 1);
      }
      for (const puff of dust) {
        const t = (view.now - puff.born) / 380;
        puff.mesh.visible = t >= 0 && t < 1;
        puff.mesh.position.set(puff.x + puff.dx * t * 34, puff.y + puff.dy * t * 34, 14);
        puff.mesh.scale.setScalar(6 * (1 - t) + 1);
      }
      const fast = Math.min(1, Math.max(0, (Math.hypot(state.vx, state.vy) - 100) / 260)) * (state.status === "playing" ? 1 : 0);
      trail.forEach((ghostly, k) => {
        const spot = past[k + 1];
        ghostly.visible = !!spot && fast > 0;
        if (!spot) return;
        ghostly.position.set(spot.x, -spot.y, z - 2);
        ghostly.scale.setScalar(r * (1 - (k + 1) / 12));
        ghostly.material.color.set(type.body);
        ghostly.material.opacity = fast * 0.75 * (1 - k / trail.length);
      });
      // Pop back in after a retry, overshooting a touch.
      const pop = Math.min(1, (view.now - back) / 280);
      if (!calm && pop < 1) scale *= 1 + 2.7 * (pop - 1) ** 3 + 1.7 * (pop - 1) ** 2;
      scale *= state.ball === "mame" ? LOOK * 1.18 : LOOK; // Bead is tiny
      const wobble = Math.max(0, 1 - (view.now - hit.at) / 220);
      const squish = Math.sin(wobble * Math.PI) * 0.3 * hit.force;
      ball.rotation.z = squish ? hit.angle : 0;
      now.quaternion.setFromAxisAngle(axis.set(0, 0, 1), -ball.rotation.z).multiply(this.rolled);
      ball.position.set(x, -y, z);
      const squashed = state.status === "dead" && state.cause === "gloom";
      ball.scale.set(scale * (squashed ? 1.4 : 1 - squish), scale * (squashed ? 1.4 : 1 + squish * 0.7), scale * (squashed ? 0.35 : 1));
      this.board.updateMatrixWorld();
      head.position.copy(ball.getWorldPosition(spot));
      head.quaternion.copy(this.camera.quaternion);
      head.scale.setScalar(scale);
      shine.scale.setScalar(r * (64 / 60));
      shine.position.set(0, 0, r + 3);
      const map = this.shineTexture(state.ball);
      const shown = shine.material as THREE.MeshBasicMaterial;
      if (shown.map !== map) shown.map = map;
      ghost.visible = !!view.ghost;
      if (view.ghost) ghost.position.set(view.ghost.x, -view.ghost.y, 17);
    });
  }

  /** Where a board point lands, as fractions of the canvas from the top left. */
  project(x: number, y: number, angle: number) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const v = new THREE.Vector3(x * c - y * s, -(x * s + y * c), 16).project(this.camera);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
  }

  render(view: View) {
    this.board.rotation.z = -view.angle;
    if (this.born < 0) this.born = view.now;
    const t = this.lively ? Math.min(1, (view.now - this.born) / 700) : 1;
    // Fall in, overshoot a touch, settle.
    const eased = 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
    this.board.scale.setScalar(0.55 + 0.45 * eased);
    this.board.rotation.z += (1 - eased) * 1.3;
    this.board.position.z = (1 - eased) * 320 + (this.lively ? Math.sin(view.now / 1300) * 4 : 0);
    const time = view.state.tick * DT;
    for (const move of this.moves) move(view, time);
    this.renderer.render(this.scene, this.camera);
  }

  /** For a canvas that will not be used again: give its context back. */
  release() {
    this.dispose();
    this.renderer.forceContextLoss();
  }

  dispose() {
    disposeScene(this.scene);
    for (const texture of this.shines.values()) texture.dispose();
    this.shines.clear();
    this.renderer.dispose();
  }
}
