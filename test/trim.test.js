import { test } from "node:test";
import assert from "node:assert/strict";
import { findSound } from "../dist/trim.js";

// 초당 1000샘플, 길이 1초. [from, to) 에만 소리가 있다
const channel = (from, to) => new Float32Array(1000).fill(0.5, from, to);

test("앞뒤 빈 구간을 뺀 범위를 찾는다 (여유 5ms)", () => {
  assert.deepEqual(findSound([channel(600, 800)], 1000), { start: 0.595, end: 0.805 });
});

test("채널마다 다르면 모두 포함한다", () => {
  assert.deepEqual(findSound([channel(100, 200), channel(700, 1000)], 1000), { start: 0.095, end: 1 });
});

test("전부 무음이면 null", () => {
  assert.equal(findSound([channel(0, 0)], 1000), null);
});
