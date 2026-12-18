// 효과음 하나를 원하는 음 높이와 길이로 재생

import type { Note } from "./midi.js";
import { stretch } from "./stretch.js";

const FRAME = 0.04; // 초: 타임 스트레치 조각 길이 (들리는 시간 기준)
const STEP = 0.005; // 초: 길이를 이 단위로 반올림해 결과를 재사용한다
const MIN_LENGTH = 0.03; // 초: 아주 짧은 노트도 들리도록

export function pitchRate(pitch: number, rootPitch: number): number {
  return 2 ** ((pitch - rootPitch) / 12);
}

/** 노트에 쓸 버퍼. fit 이면 음 높이를 바꾼 뒤의 길이가 노트 길이와 같아지게 늘이거나 줄인다 */
export function noteBuffer(
  ctx: BaseAudioContext,
  sample: AudioBuffer,
  cache: Map<string, AudioBuffer>,
  note: Note,
  rootPitch: number,
  fit: boolean,
): AudioBuffer {
  if (!fit) return sample;

  const rate = pitchRate(note.pitch, rootPitch);
  const steps = Math.max(Math.round(Math.max(note.duration, MIN_LENGTH) / STEP), 1);
  const key = `${note.pitch - rootPitch}:${steps}`;
  let buffer = cache.get(key);
  if (!buffer) {
    // 재생할 때 rate 배로 빨라지므로 그만큼 길게 만들어 둔다
    const length = Math.max(Math.round(steps * STEP * rate * sample.sampleRate), 1);
    const channels = Array.from({ length: sample.numberOfChannels }, (_, c) => sample.getChannelData(c));
    buffer = ctx.createBuffer(channels.length, length, sample.sampleRate);
    stretch(channels, length, FRAME * rate * sample.sampleRate).forEach((data, c) =>
      buffer!.getChannelData(c).set(data),
    );
    cache.set(key, buffer);
  }
  return buffer;
}

export function playNote(
  ctx: BaseAudioContext,
  destination: AudioNode,
  buffer: AudioBuffer,
  note: Note,
  rootPitch: number,
  when: number,
): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = pitchRate(note.pitch, rootPitch);

  const gain = ctx.createGain();
  gain.gain.value = note.velocity / 127;
  source.connect(gain).connect(destination);
  source.start(when);
  return source;
}
