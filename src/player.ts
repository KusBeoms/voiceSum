// 곡 전체 재생: 곧 울릴 노트만 조금씩 예약한다

import type { Note, Song } from "./midi.js";
import { noteBuffer, playNote } from "./synth.js";

// 백그라운드 탭에서는 타이머가 1초 간격으로 느려지므로 1초보다 길게 잡는다
const LOOKAHEAD = 1.5; // 초
const INTERVAL = 25; // ms
const DRUM_CHANNEL = 9;

export interface PlaySettings {
  rootPitch: number;
  fit: boolean;
  skipDrums: boolean;
}

export class Player {
  private timer: number | undefined;
  private sources = new Set<AudioBufferSourceNode>();

  constructor(
    private ctx: AudioContext,
    private destination: AudioNode,
    private onProgress: (seconds: number) => void,
    private onStop: () => void,
  ) {}

  play(song: Song, sample: AudioBuffer, settings: () => PlaySettings): void {
    this.stop();
    // ponytail: 만든 버퍼를 곡이 끝날 때까지 모두 보관. 메모리가 문제되면 LRU 로 바꾼다
    const cache = new Map<string, AudioBuffer>();
    const bufferFor = (note: Note, { rootPitch, fit }: PlaySettings) =>
      noteBuffer(this.ctx, sample, cache, note, rootPitch, fit);

    // 첫 부분은 미리 만들어 두어야 시작하자마자 밀리지 않는다
    const first = settings();
    for (const note of song.notes) {
      if (note.start > LOOKAHEAD) break;
      if (!(first.skipDrums && note.channel === DRUM_CHANNEL)) bufferFor(note, first);
    }

    let startAt: number | undefined;
    let next = 0;

    const tick = () => {
      const now = this.ctx.currentTime;
      startAt ??= now + 0.1; // 준비가 끝난 뒤의 시각을 기준으로 잡는다
      const current = settings();

      for (; next < song.notes.length; next++) {
        const note = song.notes[next];
        const when = startAt + note.start;
        if (when > now + LOOKAHEAD) break;
        if (current.skipDrums && note.channel === DRUM_CHANNEL) continue;

        const buffer = bufferFor(note, current);
        const source = playNote(this.ctx, this.destination, buffer, note, current.rootPitch, when);
        this.sources.add(source);
        source.onended = () => this.sources.delete(source);
      }

      this.onProgress(Math.min(Math.max(now - startAt, 0), song.duration));
      if (next >= song.notes.length && this.sources.size === 0) this.stop();
    };

    this.timer = window.setInterval(tick, INTERVAL);
  }

  stop(): void {
    if (this.timer === undefined) return;
    window.clearInterval(this.timer);
    this.timer = undefined;
    for (const source of this.sources) source.stop();
    this.sources.clear();
    this.onStop();
  }
}
