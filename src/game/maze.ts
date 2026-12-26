// Maze floors in different shapes. A floor is cells joined by doorways; a
// doorway is shut with a wall until the generator opens it. Deterministic:
// only exact arithmetic and our own sine, so server and browser agree.
import type { Point, Segment } from "./level.ts";
import { PI, dcos, dsin, len } from "./math.ts";

export type Shape =
  | "square" | "tall" | "diamond" | "cross" | "isle" | "hex" | "ring"
  | "frame" | "pyramid" | "hourglass" | "twin" | "tri" | "star";

export type Edge = { a: number; b: number; segments: Segment[]; mx: number; my: number };

export type Floor = {
  cells: Point[];
  edges: Edge[];
  border: Segment[];
  outline: Point[][];
  posts: Point[];
  cellSize: number;
  round: boolean;
};

export function rng(seed: number) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const next = () => (s = (s * 48271) % 2147483647) / 2147483647;
  next();
  next();
  return {
    random: next,
    int: (n: number) => Math.floor(next() * n),
    pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)]!,
    shuffle: <T>(list: T[]) => {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [list[i], list[j]] = [list[j]!, list[i]!];
      }
      return list;
    },
  };
}
export type Rng = ReturnType<typeof rng>;

const key = (p: Point) => `${Math.round(p.x * 10)},${Math.round(p.y * 10)}`;

/** Join directed boundary pieces end to start into closed loops. */
function loops(border: Segment[]) {
  const from = new Map<string, Segment[]>();
  for (const s of border) {
    const k = key({ x: s.ax, y: s.ay });
    from.set(k, [...(from.get(k) ?? []), s]);
  }
  const used = new Set<Segment>();
  const out: Point[][] = [];
  for (const first of border) {
    if (used.has(first)) continue;
    const loop: Point[] = [];
    let at: Segment | undefined = first;
    while (at && !used.has(at)) {
      used.add(at);
      loop.push({ x: at.ax, y: at.ay });
      at = from.get(key({ x: at.bx, y: at.by }))?.find((s) => !used.has(s));
    }
    out.push(loop);
  }
  const area = (l: Point[]) => {
    let sum = 0;
    for (let i = 0; i < l.length; i++) {
      const a = l[i]!;
      const b = l[(i + 1) % l.length]!;
      sum += a.x * b.y - b.x * a.y;
    }
    return Math.abs(sum);
  };
  return out.sort((a, b) => area(b) - area(a));
}

/** Cells of a polygon grid: corners in order, and the neighbour across each side. */
function tiled<T>(
  items: T[],
  id: (t: T) => string,
  centre: (t: T) => Point,
  cornersOf: Point[] | ((t: T) => Point[]),
  across: (t: T, side: number) => string,
  cellSize: number,
): Floor {
  const index = new Map(items.map((t, i) => [id(t), i]));
  const cells = items.map(centre);
  // Centre the whole floor on the board.
  const xs = cells.map((c) => c.x);
  const ys = cells.map((c) => c.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  for (const c of cells) {
    c.x -= cx;
    c.y -= cy;
  }
  const edges: Edge[] = [];
  const border: Segment[] = [];
  const posts = new Map<string, Point>();
  items.forEach((t, i) => {
    const c = cells[i]!;
    const corners = typeof cornersOf === "function" ? cornersOf(t) : cornersOf;
    for (let side = 0; side < corners.length; side++) {
      const a = corners[side]!;
      const b = corners[(side + 1) % corners.length]!;
      const seg = { ax: c.x + a.x, ay: c.y + a.y, bx: c.x + b.x, by: c.y + b.y };
      posts.set(key({ x: seg.ax, y: seg.ay }), { x: seg.ax, y: seg.ay });
      const other = index.get(across(t, side));
      if (other === undefined) border.push(seg);
      else if (other > i) edges.push({ a: i, b: other, segments: [seg], mx: (seg.ax + seg.bx) / 2, my: (seg.ay + seg.by) / 2 });
    }
  });
  return { cells, edges, border, outline: loops(border), posts: [...posts.values()], cellSize, round: false };
}

type IJ = [number, number];
const SIDES: IJ[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

function grid(cells: IJ[], size = 118) {
  const h = size / 2;
  return tiled<IJ>(
    cells,
    ([i, j]) => `${i},${j}`,
    ([i, j]) => ({ x: i * size, y: j * size }),
    [{ x: -h, y: -h }, { x: h, y: -h }, { x: h, y: h }, { x: -h, y: h }],
    ([i, j], side) => `${i + SIDES[side]![0]},${j + SIDES[side]![1]}`,
    size,
  );
}

function rectangle(w: number, h: number) {
  const out: IJ[] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push([i, j]);
  return out;
}

/** A connected clump grown at random, with no corner-only joins. */
function isle(count: number, r: Rng): IJ[] {
  const has = new Set(["0,0"]);
  const cells: IJ[] = [[0, 0]];
  const add = (i: number, j: number) => {
    has.add(`${i},${j}`);
    cells.push([i, j]);
  };
  const limit = count > 20 ? 3 : 2;
  while (cells.length < count) {
    const [i, j] = r.pick(cells);
    const [di, dj] = r.pick(SIDES);
    if (Math.abs(i + di) <= limit && Math.abs(j + dj) <= limit && !has.has(`${i + di},${j + dj}`)) add(i + di, j + dj);
  }
  for (let fixed = false; !fixed; ) {
    fixed = true;
    for (const [i, j] of cells) {
      for (const di of [-1, 1]) {
        if (has.has(`${i + di},${j + 1}`) && !has.has(`${i + di},${j}`) && !has.has(`${i},${j + 1}`)) {
          add(i, j + 1);
          fixed = false;
        }
      }
    }
  }
  return cells;
}

const R3 = Math.sqrt(3);
const HEX_SIDES: IJ[] = [[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1]];

function hexagon(rings: number, size = 74, tips = false) {
  const items: IJ[] = [];
  // A six-pointed star: one more cell beyond each corner of the hexagon.
  if (tips) for (const [q, p] of HEX_SIDES) items.push([q * (rings + 1), p * (rings + 1)]);
  for (let q = -rings; q <= rings; q++)
    for (let p = Math.max(-rings, -q - rings); p <= Math.min(rings, -q + rings); p++) items.push([q, p]);
  const w = (R3 / 2) * size;
  return tiled<IJ>(
    items,
    ([q, p]) => `${q},${p}`,
    ([q, p]) => ({ x: size * R3 * (q + p / 2), y: size * 1.5 * p }),
    [{ x: 0, y: -size }, { x: w, y: -size / 2 }, { x: w, y: size / 2 }, { x: 0, y: size }, { x: -w, y: size / 2 }, { x: -w, y: -size / 2 }],
    ([q, p], side) => `${q + HEX_SIDES[side]![0]},${p + HEX_SIDES[side]![1]}`,
    size * R3,
  );
}

/** Rows of square cells, each centred under the one above. */
function rows(widths: number[]) {
  return widths.flatMap((w, j) => Array.from({ length: w }, (_, i): IJ => [i - (w - 1) / 2, j]));
}

/** Triangle cells filling a hexagon `k` triangles to a side. */
function triangles(k: number, size: number): Floor {
  const h = (size * R3) / 2;
  const inside = (a: number, b: number) => Math.abs(a) <= k && Math.abs(b) <= k && Math.abs(a + b) <= k;
  type Tri = [number, number, 0 | 1]; // column, row, pointing which way
  const corner = (a: number, b: number): IJ => [a, b];
  const points = ([a, b, down]: Tri) => (down ? [corner(a + 1, b), corner(a + 1, b + 1), corner(a, b + 1)] : [corner(a, b), corner(a + 1, b), corner(a, b + 1)]);
  const place = ([a, b]: IJ) => ({ x: (a + b / 2) * size, y: b * h });
  const items: Tri[] = [];
  for (let b = -k; b < k; b++)
    for (let a = -k; a < k; a++)
      for (const down of [0, 1] as const) if (points([a, b, down]).every(([p, q]) => inside(p, q))) items.push([a, b, down]);
  const centre = (t: Tri) => {
    const p = points(t).map(place);
    return { x: (p[0]!.x + p[1]!.x + p[2]!.x) / 3, y: (p[0]!.y + p[1]!.y + p[2]!.y) / 3 };
  };
  /** The cell across each side, side n running from corner n to the next. */
  const across = ([a, b, down]: Tri, side: number) => {
    const next: Tri = down
      ? ([[a + 1, b, 0], [a, b + 1, 0], [a, b, 0]] as Tri[])[side]!
      : ([[a, b - 1, 1], [a, b, 1], [a - 1, b, 1]] as Tri[])[side]!;
    return next.join();
  };
  const corners = (t: Tri) => {
    const c = centre(t);
    return points(t).map(place).map((p) => ({ x: p.x - c.x, y: p.y - c.y }));
  };
  return tiled<Tri>(items, (t) => t.join(), centre, corners, across, size * 0.6);
}

/** Concentric rings round a middle room. */
function rings(count: number): Floor {
  const INNER = 74;
  const WIDTH = 112;
  const sectors = [1, 6, 12, 18].slice(0, count + 1);
  const UNITS = 36;
  const at = (radius: number, unit: number) => {
    const a = (unit / UNITS) * PI * 2 - PI / 2;
    return { x: radius * dcos(a), y: radius * dsin(a) };
  };
  const radius = (ring: number) => INNER + ring * WIDTH; // outer edge of a ring
  const cells: Point[] = [{ x: 0, y: 0 }];
  const first: number[] = [0];
  for (let ring = 1; ring <= count; ring++) {
    first[ring] = cells.length;
    const per = UNITS / sectors[ring]!;
    for (let s = 0; s < sectors[ring]!; s++) cells.push(at(radius(ring) - WIDTH / 2, (s + 0.5) * per));
  }
  const cellAt = (ring: number, unit: number) => (ring === 0 ? 0 : first[ring]! + Math.floor(unit / (UNITS / sectors[ring]!)));
  const edges = new Map<string, Edge>();
  const join = (a: number, b: number, seg: Segment) => {
    const k = `${a}-${b}`;
    const edge = edges.get(k) ?? { a, b, segments: [], mx: 0, my: 0 };
    edge.segments.push(seg);
    edges.set(k, edge);
  };
  const piece = (r: number, from: number) => {
    const a = at(r, from);
    const b = at(r, from + 1);
    return { ax: a.x, ay: a.y, bx: b.x, by: b.y };
  };
  const border: Segment[] = [];
  const posts: Point[] = [];
  for (let ring = 0; ring <= count; ring++) {
    for (let unit = 0; unit < UNITS; unit++) {
      if (ring < count) join(cellAt(ring, unit), cellAt(ring + 1, unit), piece(radius(ring), unit));
      else border.push(piece(radius(ring), unit));
    }
    if (ring === 0) continue;
    const per = UNITS / sectors[ring]!;
    for (let s = 0; s < sectors[ring]!; s++) {
      const unit = s * per;
      const a = at(radius(ring - 1), unit);
      const b = at(radius(ring), unit);
      posts.push(a, b);
      join(cellAt(ring, (unit + UNITS - 1) % UNITS), cellAt(ring, unit), { ax: a.x, ay: a.y, bx: b.x, by: b.y });
    }
  }
  for (const edge of edges.values()) {
    const m = edge.segments[Math.floor(edge.segments.length / 2)]!;
    const odd = edge.segments.length % 2;
    edge.mx = odd ? (m.ax + m.bx) / 2 : m.ax;
    edge.my = odd ? (m.ay + m.by) / 2 : m.ay;
  }
  return { cells, edges: [...edges.values()], border, outline: loops(border), posts, cellSize: WIDTH, round: true };
}

/** size 1 to 4: how big a floor to make. A ring can also be 0, one circle. */
export function makeFloor(shape: Shape, size: number, r: Rng): Floor {
  const s = Math.max(shape === "ring" ? 0 : 1, Math.min(4, size));
  if (shape === "square") return grid(rectangle(s + 2, s + 2));
  if (shape === "tall") return grid(rectangle(s + 2, s + 3));
  if (shape === "diamond") {
    const k = s < 3 ? 2 : 3;
    return grid(rectangle(k * 2 + 1, k * 2 + 1).filter(([i, j]) => Math.abs(i - k) + Math.abs(j - k) <= k), k === 3 ? 108 : 118);
  }
  if (shape === "cross") {
    const n = s < 2 ? 5 : s < 4 ? 6 : 7;
    const cut = n === 5 ? 1 : 2;
    return grid(rectangle(n, n).filter(([i, j]) => !((i < cut || i >= n - cut) && (j < cut || j >= n - cut))));
  }
  if (shape === "isle") return grid(isle([10, 15, 20, 26][s - 1]!, r));
  if (shape === "hex") return hexagon(s < 2 ? 1 : s < 4 ? 2 : 3);
  if (shape === "star") return hexagon(s < 3 ? 1 : 2, 78, true);
  if (shape === "tri") return s < 2 ? triangles(1, 230) : s < 4 ? triangles(2, 176) : triangles(3, 138);
  if (shape === "frame") {
    // A square with its middle cut out.
    const n = s + 3;
    const thick = n < 6 ? 1 : 2;
    return grid(rectangle(n, n).filter(([i, j]) => i < thick || j < thick || i >= n - thick || j >= n - thick), 112);
  }
  if (shape === "pyramid") return grid(rows([[1, 3, 5], [1, 3, 5, 7], [2, 4, 6, 6], [1, 3, 5, 7, 7]][s - 1]!), 112);
  if (shape === "hourglass") return grid(rows([[3, 1, 3], [5, 3, 1, 3, 5], [6, 4, 2, 4, 6], [7, 5, 3, 3, 5, 7]][s - 1]!), 112);
  if (shape === "twin") {
    // Two blocks with one short bridge between them.
    const [w, h] = [[2, 2], [2, 3], [3, 3], [3, 4]][s - 1]!;
    const mid = Math.floor((h! - 1) / 2);
    const block = rectangle(w!, h!);
    return grid([...block, [w!, mid], ...block.map(([i, j]): IJ => [i + w! + 1, j])], 112);
  }
  return rings(s < 1 ? 1 : s < 2 ? 2 : 3);
}

export const reachOf = (floor: Floor) => Math.max(...floor.outline[0]!.map((p) => len(p.x, p.y)));
