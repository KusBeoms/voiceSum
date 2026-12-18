import { test } from "node:test";
import assert from "node:assert/strict";
import { stretch } from "../dist/stretch.js";

const RATE = 44100;
const FRAME = 0.04 * RATE;
const sine = (hz, length) => Float32Array.from({ length }, (_, i) => Math.sin((2 * Math.PI * hz * i) / RATE));

// 0을 위로 지나는 횟수로 주파수를 잰다
function frequency(data) {
  let n = 0;
  for (let i = 1; i < data.length; i++) if (data[i - 1] < 0 && data[i] >= 0) n++;
  return (n * RATE) / data.length;
}

test("늘이거나 줄여도 음 높이가 그대로다", () => {
  const input = sine(440, RATE);
  for (const length of [RATE / 4, RATE / 2, RATE * 2, RATE * 5]) {
    const [out] = stretch([input], length, FRAME);
    assert.equal(out.length, length);
    assert.ok(Math.abs(frequency(out) - 440) < 8, `${length}: ${frequency(out)}Hz`);
    assert.ok(out.every((v) => Math.abs(v) <= 1.001));
  }
});

test("줄여도 뒷부분이 잘리지 않는다", () => {
  const input = new Float32Array(RATE);
  input.set(sine(300, RATE / 2));
  input.set(sine(900, RATE / 2), RATE / 2);
  for (const length of [RATE / 2, RATE / 10, 400]) {
    const [out] = stretch([input], length, FRAME);
    assert.equal(out[0], input[0]);
    assert.ok(Math.abs(out[length - 1] - input[RATE - 1]) < 1e-6, `${length}: 끝 샘플`);
    if (length > 400) assert.ok(Math.abs(frequency(out.slice(length * 0.75)) - 900) < 60);
  }
});

test("길이가 같으면 원본 그대로다", () => {
  const input = sine(440, RATE);
  const [out] = stretch([input], RATE, FRAME);
  assert.ok(out.every((v, i) => Math.abs(v - input[i]) < 1e-4));
});

test("아주 짧아도 오류 없이 만든다", () => {
  for (const [inLength, length] of [[1, 10], [1000, 5], [3, 1]]) {
    const [out] = stretch([sine(440, inLength)], length, FRAME);
    assert.equal(out.length, length);
    assert.ok(out.every(Number.isFinite));
  }
});
