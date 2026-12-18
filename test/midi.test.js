import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMidi } from "../dist/midi.js";
import { pitchRate } from "../dist/synth.js";

const u32 = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const chunk = (tag, bytes) => [...Buffer.from(tag), ...u32(bytes.length), ...bytes];
const midi = (division, ...tracks) =>
  new Uint8Array([
    ...chunk("MThd", [0, 1, 0, tracks.length, division >> 8, division & 255]),
    ...tracks.flatMap((t) => chunk("MTrk", t)),
  ]).buffer;

test("템포 변경, running status, velocity 0 note-off", () => {
  const tempoTrack = [
    0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20, // 0틱: 120BPM
    0x60, 0xff, 0x51, 3, 0x0f, 0x42, 0x40, // 96틱: 60BPM
    0, 0xff, 0x2f, 0,
  ];
  const noteTrack = [
    0, 0xc0, 5, // 데이터 1바이트 이벤트
    0, 0x90, 60, 100,
    0x60, 60, 0, // running status + velocity 0 = note-off
    0, 64, 80,
    0x60, 0x80, 64, 0,
    0, 0xff, 0x2f, 0,
  ];
  const { notes, duration } = parseMidi(midi(96, tempoTrack, noteTrack));
  assert.deepEqual(
    notes.map((n) => [n.pitch, n.start, n.duration, n.velocity]),
    [
      [60, 0, 0.5, 100],
      [64, 0.5, 1, 80],
    ],
  );
  assert.equal(duration, 1.5);
});

test("note-off 가 없는 노트는 트랙 끝에서 닫힌다", () => {
  const { notes } = parseMidi(midi(96, [0, 0x99, 36, 90, 0x81, 0x40, 0xff, 0x2f, 0]));
  assert.equal(notes[0].channel, 9);
  assert.equal(notes[0].duration, 1); // 192틱 @120BPM
});

test("SMPTE 시간 단위", () => {
  // 25fps * 40틱 = 초당 1000틱
  const { notes } = parseMidi(midi(0xe728, [0, 0x90, 60, 1, 0x87, 0x68, 0x80, 60, 0]));
  assert.equal(notes[0].duration, 1);
});

test("MIDI 가 아니면 오류", () => {
  assert.throws(() => parseMidi(new Uint8Array(20).buffer), /MIDI 파일이 아닙니다/);
  assert.throws(() => parseMidi(midi(96, [0, 0x90, 60])), /잘렸습니다/);
});

test("음 높이 배율", () => {
  assert.equal(pitchRate(72, 60), 2);
  assert.equal(pitchRate(48, 60), 0.5);
});
