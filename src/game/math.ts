// Math.sin and Math.cos may differ in the last bit between JavaScript engines.
// A replay recorded in one browser must give the same result on the server, so
// the simulation uses only + - * / and Math.sqrt, which are exact everywhere.

export const PI = 3.141592653589793;
const TAU = PI * 2;

export function dsin(x: number): number {
  let a = x - TAU * Math.floor((x + PI) / TAU);
  if (a > PI / 2) a = PI - a;
  else if (a < -PI / 2) a = -PI - a;
  const s = a * a;
  return (
    a *
    (1 +
      s * (-1 / 6 + s * (1 / 120 + s * (-1 / 5040 + s * (1 / 362880 - s / 39916800)))))
  );
}

export const dcos = (x: number) => dsin(x + PI / 2);
export const len = (x: number, y: number) => Math.sqrt(x * x + y * y);
