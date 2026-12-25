// The moving dangers, built in 3D: lava, throwers and their shots, whirlpools,
// sweeping beams and whatever is hunting you. Reads the state; changes nothing.
import * as THREE from "three";

import { SHOT_RADIUS, WHIRL_RADIUS, type Level, type Shooter } from "./level.ts";
import { canvasTexture, swirlTexture } from "./paint.ts";
import { beamEnd, shotAt, timedOn } from "./sim.ts";
import { INK } from "./theme.ts";
import { disc, flat, ink, inked, toon } from "./toon.ts";
import type { View } from "./scene.ts";

type Move = (view: View, time: number) => void;
type Put = <T extends THREE.Object3D>(object: T, x: number, y: number, z: number) => T;

const ball = (radius: number, color: string, line = 2.2) => inked(new THREE.SphereGeometry(radius, 18, 12), toon(color), line);

function lavaTexture() {
  return canvasTexture(128, 128, (c) => {
    c.fillStyle = "#ff6a1f";
    c.fillRect(0, 0, 128, 128);
    for (const [color, spots] of [
      ["#ffd23f", [[40, 46, 20], [88, 80, 26], [96, 30, 10], [30, 100, 12]]],
      ["#fff2a8", [[40, 46, 8], [88, 80, 11]]],
    ] as const) {
      c.fillStyle = color;
      for (const [x, y, r] of spots) {
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
}

/** An oni's head or a snowman, depending on what it throws. */
function thrower(shooter: Shooter) {
  const g = new THREE.Group();
  if (shooter.kind === "fire") {
    // A blue oni, so it stands out on the red rock. Face upward, to be seen.
    g.add(ball(16, "#3f7fd9", 2.8));
    for (const side of [-1, 1]) {
      const horn = inked(new THREE.ConeGeometry(5, 18, 8).rotateX(Math.PI / 2), toon("#fdf6e6"), 1.6);
      horn.position.set(side * 10, 7, 18);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(4.4, 10, 8), flat("#ffe45a"));
      eye.position.set(side * 6, -4, 15);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), flat(INK));
      pupil.position.set(side * 6, -5, 19);
      g.add(horn, eye, pupil);
    }
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(14, 5, 3), flat(INK));
    mouth.position.set(0, -12, 11);
    g.add(mouth);
  } else {
    const body = ball(14, "#fdfdfd");
    body.position.z = -6;
    const head = ball(10, "#fdfdfd");
    head.position.z = 13;
    const nose = inked(new THREE.ConeGeometry(2.6, 11, 8).rotateX(Math.PI / 2), toon("#f08a24"), 1);
    nose.position.set(0, -9, 13);
    nose.rotation.x = Math.PI / 2;
    const hat = inked(disc(8, 10, 12), toon("#2f7a52"), 1.6);
    hat.position.z = 26;
    g.add(body, head, nose, hat);
  }
  return g;
}

export function buildHazards(level: Level, put: Put, moves: Move[]) {
  for (const pool of level.lava) {
    const map = lavaTexture();
    map.center.set(0.5, 0.5);
    put(new THREE.Mesh(new THREE.RingGeometry(pool.r - 2, pool.r + 7, 36), flat(INK)), pool.x, pool.y, 1);
    const surface = put(new THREE.Mesh(new THREE.CircleGeometry(pool.r, 36), new THREE.MeshBasicMaterial({ map })), pool.x, pool.y, 1.5);
    const bubbles = [0, 1, 2].map((i) => put(ball(7, "#ffb03a", 1.4), pool.x + Math.cos(i * 2.2) * pool.r * 0.55, pool.y + Math.sin(i * 2.2) * pool.r * 0.55, 0));
    moves.push((view, time) => {
      const on = timedOn(pool, time);
      // It glows and shudders for a moment before it wells up.
      const soon = !on && timedOn(pool, time + 0.7);
      const flicker = soon && Math.floor(view.now / 90) % 2 === 0;
      surface.material.color.set(on ? "#ffffff" : flicker ? "#e8552f" : soon ? "#8a2a20" : "#4a1c1c");
      map.rotation = view.now / 3000;
      bubbles.forEach((b, i) => {
        b.visible = on;
        b.scale.setScalar(0.35 + Math.abs(Math.sin(view.now / 260 + i * 2)));
        b.position.z = 3;
      });
    });
  }

  const posed = new Set<string>();
  for (const shooter of level.shooters) {
    const at = `${shooter.x},${shooter.y}`;
    const big = shooter.guardian;
    // A keeper has several lines but one body; it looks down whichever comes next.
    if (!posed.has(at)) {
      posed.add(at);
      const lines = level.shooters.filter((s) => `${s.x},${s.y}` === at);
      const body = thrower(shooter);
      body.scale.setScalar(big ? 1.9 : 1);
      put(body, shooter.x, shooter.y, big ? 74 : 24);
      if (big) put(new THREE.Mesh(new THREE.RingGeometry(22, 28, 32), flat("#ffd23f")), shooter.x, shooter.y, 2);
      else put(inked(disc(19, 8, 8), toon("#6d665a"), 2), shooter.x, shooter.y, 4);
      moves.push((view, time) => {
        const wait = (s: Shooter) => (time < s.offset ? s.offset - time : s.period - ((time - s.offset) % s.period));
        const next = lines.reduce((best, s) => (wait(s) < wait(best) ? s : best));
        const charge = Math.max(0, 1 - wait(next) / 0.6);
        body.rotation.z = Math.atan2(next.dx, -next.dy) + Math.PI;
        body.scale.setScalar((big ? 1.9 : 1) * (1 + charge * 0.28 + (charge ? Math.sin(view.now / 25) * 0.05 : 0)));
        if (big) body.position.z = 74 + Math.sin(view.now / 420) * 6;
      });
    }
    // The line it throws down, faintly, so it can be planned round.
    const track = new THREE.Mesh(new THREE.PlaneGeometry(shooter.range, 7), new THREE.MeshBasicMaterial({ color: shooter.kind === "fire" ? "#ffd23f" : "#3f7fb5", transparent: true, opacity: 0.5, depthWrite: false }));
    track.rotation.z = Math.atan2(-shooter.dy, shooter.dx);
    put(track, shooter.x + (shooter.dx * shooter.range) / 2, shooter.y + (shooter.dy * shooter.range) / 2, 2.4);
    const fire = shooter.kind === "fire";
    const shot = new THREE.Group();
    shot.add(ball(SHOT_RADIUS + 3, fire ? "#ffd23f" : "#fdfdfd", 3.6));
    if (fire) {
      const core = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), flat("#fffbe0"));
      core.position.z = 9;
      shot.add(core);
    }
    const tail = [1, 2, 3].map((i) => put(ball((SHOT_RADIUS * (4 - i)) / 4, fire ? "#ffb03a" : "#dff3fb", 1.4), 0, 0, 20));
    put(shot, shooter.x, shooter.y, 20);
    moves.push((view, time) => {
      const now = shotAt(shooter, time);
      shot.visible = !!now;
      if (now) shot.position.set(now.x, -now.y, 20);
      tail.forEach((t, i) => {
        const then = now && shotAt(shooter, time - (i + 1) * 0.055);
        t.visible = !!then;
        if (then) t.position.set(then.x, -then.y, 20);
      });
    });
  }

  for (const whirl of level.whirls) {
    const map = swirlTexture("#7ef0c8");
    put(new THREE.Mesh(new THREE.RingGeometry(WHIRL_RADIUS, WHIRL_RADIUS + 7, 36), flat(INK)), whirl.x, whirl.y, 1.2);
    const eddy = put(new THREE.Mesh(new THREE.CircleGeometry(WHIRL_RADIUS, 36), flat("#ffffff", map)), whirl.x, whirl.y, 1.8);
    moves.push((view) => {
      eddy.rotation.z = view.now / (view.state.flipped ? -160 : 300);
      eddy.scale.setScalar(1 + 0.08 * Math.sin(view.now / 240));
    });
  }

  for (const beam of level.beams) {
    const arm = new THREE.Group();
    const add = (width: number, color: string, z: number) => {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(beam.length, width), flat(color));
      strip.position.set(beam.length / 2, 0, z);
      arm.add(strip);
    };
    add(17, INK, 0);
    add(12, "#e4361f", 0.5);
    add(4, "#fff2a8", 1);
    put(arm, beam.x, beam.y, 16);
    const eye = new THREE.Group();
    eye.add(ball(17, "#e8dfa8"));
    const iris = new THREE.Mesh(new THREE.SphereGeometry(7, 12, 8), flat("#e4361f"));
    iris.position.z = 13;
    eye.add(iris);
    put(inked(disc(21, 10, 8), toon("#6d665a"), 2), beam.x, beam.y, 5);
    put(eye, beam.x, beam.y, 22);
    moves.push((_, time) => {
      const end = beamEnd(beam, time);
      const turn = Math.atan2(-(end.y - beam.y), end.x - beam.x);
      arm.rotation.z = turn;
      iris.position.set(Math.cos(turn) * 8, Math.sin(turn) * 8, 13);
    });
  }

  if (level.hunter) {
    const sea = level.stop === "abyss";
    const cloak = sea ? "#0b2a33" : "#211f26";
    const glow = sea ? "#ffe27a" : "#c9e03a";
    const it = new THREE.Group();
    it.add(inked(new THREE.ConeGeometry(19, 40, 14).rotateX(Math.PI / 2), toon(cloak), 2.6));
    const hood = ball(13, cloak, 2.4);
    hood.position.z = 20;
    it.add(hood);
    const eyes = new THREE.Group();
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(3.6, 8, 6), flat(glow));
      eye.position.set(side * 5, -8, 27);
      eyes.add(eye);
    }
    it.add(eyes);
    const halo = new THREE.Mesh(new THREE.RingGeometry(23, 27, 32), flat(glow));
    const shade = new THREE.Mesh(new THREE.CircleGeometry(20, 24), ink);
    put(shade, level.hunter.x, level.hunter.y, 1);
    put(halo, level.hunter.x, level.hunter.y, 3);
    put(it, level.hunter.x, level.hunter.y, 34);
    moves.push((view, time) => {
      const { hx, hy, tick } = view.state;
      it.position.set(hx, -hy, 34 + Math.sin(view.now / 250) * 5);
      shade.position.set(hx, -hy, 1);
      halo.position.set(hx, -hy, 3);
      it.rotation.z = view.angle + Math.sin(view.now / 400) * 0.15;
      halo.scale.setScalar(1 + (tick ? ((time * 1.4) % 1) * 0.5 : 0));
    });
  }
}
