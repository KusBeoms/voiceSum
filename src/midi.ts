// 표준 MIDI 파일(SMF) → 초 단위 노트 목록

export interface Note {
  start: number; // 초
  duration: number; // 초
  pitch: number; // MIDI 노트 번호 0~127
  velocity: number; // 1~127
  channel: number; // 0~15 (9 = 드럼)
}

export interface Song {
  notes: Note[]; // start 오름차순
  duration: number; // 초
}

interface TickNote {
  from: number;
  to: number;
  pitch: number;
  velocity: number;
  channel: number;
}

interface Tempo {
  tick: number;
  usPerQuarter: number;
}

export function parseMidi(buffer: ArrayBuffer): Song {
  const data = new Uint8Array(buffer);
  let pos = 0;

  const byte = (): number => {
    if (pos >= data.length) throw new Error("MIDI 파일이 중간에 잘렸습니다.");
    return data[pos++];
  };
  const uint = (size: number): number => {
    let v = 0;
    for (let i = 0; i < size; i++) v = v * 256 + byte();
    return v;
  };
  const varLen = (): number => {
    let v = 0;
    let b: number;
    do {
      b = byte();
      v = v * 128 + (b & 0x7f);
    } while (b & 0x80);
    return v;
  };
  const tag = (): string => String.fromCharCode(byte(), byte(), byte(), byte());

  if (data.length < 14 || tag() !== "MThd") throw new Error("MIDI 파일이 아닙니다.");
  const headerLength = uint(4);
  uint(2); // format: 트랙을 모두 합치므로 쓰지 않음
  uint(2); // 트랙 수: 실제 청크를 끝까지 읽으므로 쓰지 않음
  const division = uint(2);
  pos = 8 + headerLength;

  const raw: TickNote[] = [];
  const tempos: Tempo[] = [];

  while (pos + 8 <= data.length) {
    const type = tag();
    const length = uint(4);
    const end = Math.min(pos + length, data.length);
    if (type === "MTrk") readTrack(end);
    pos = end;
  }

  function readTrack(end: number): void {
    let tick = 0;
    let status = 0;
    const open = new Map<number, TickNote[]>(); // channel*128+pitch → 아직 안 끝난 노트

    while (pos < end) {
      tick += varLen();
      let first = byte();

      if (first === 0xff) {
        const metaType = byte();
        const length = varLen();
        const next = pos + length;
        if (metaType === 0x51 && length === 3) tempos.push({ tick, usPerQuarter: uint(3) });
        pos = next;
        if (metaType === 0x2f) break;
        continue;
      }
      if (first === 0xf0 || first === 0xf7) {
        const length = varLen();
        pos += length;
        continue;
      }

      if (first & 0x80) {
        status = first;
        first = byte();
      }
      // 여기서 first 는 항상 첫 번째 데이터 바이트 (running status 포함)
      if (status < 0x80 || status >= 0xf0) throw new Error("MIDI 이벤트를 해석할 수 없습니다.");

      const kind = status & 0xf0;
      const channel = status & 0x0f;
      const second = kind === 0xc0 || kind === 0xd0 ? 0 : byte();
      if (kind !== 0x90 && kind !== 0x80) continue;

      const key = channel * 128 + first;
      if (kind === 0x90 && second > 0) {
        const list = open.get(key) ?? [];
        const note = { from: tick, to: -1, pitch: first, velocity: second, channel };
        list.push(note);
        open.set(key, list);
        raw.push(note);
      } else {
        const note = open.get(key)?.shift();
        if (note) note.to = tick;
      }
    }

    // note-off 가 빠진 노트는 트랙 끝에서 닫는다
    for (const list of open.values()) for (const note of list) note.to = tick;
  }

  const toSeconds = tickConverter(division, tempos);
  const notes = raw
    .map((n) => {
      const start = toSeconds(n.from);
      return {
        start,
        duration: toSeconds(n.to) - start,
        pitch: n.pitch,
        velocity: n.velocity,
        channel: n.channel,
      };
    })
    .sort((a, b) => a.start - b.start);

  return { notes, duration: notes.reduce((max, n) => Math.max(max, n.start + n.duration), 0) };
}

function tickConverter(division: number, tempos: Tempo[]): (tick: number) => number {
  if (division & 0x8000) {
    // SMPTE: 템포와 무관하게 틱 길이가 고정
    const fps = 256 - (division >> 8);
    const ticksPerSecond = (fps === 29 ? 29.97 : fps) * (division & 0xff);
    return (tick) => tick / ticksPerSecond;
  }

  // 템포가 바뀌는 지점마다 누적 시간을 미리 계산 (기본 120BPM)
  const points = [{ tick: 0, seconds: 0, usPerQuarter: 500000 }];
  for (const t of [...tempos].sort((a, b) => a.tick - b.tick)) {
    const prev = points[points.length - 1];
    const seconds = prev.seconds + ((t.tick - prev.tick) * prev.usPerQuarter) / division / 1e6;
    points.push({ tick: t.tick, seconds, usPerQuarter: t.usPerQuarter });
  }

  return (tick) => {
    let lo = 0;
    let hi = points.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (points[mid].tick <= tick) lo = mid;
      else hi = mid - 1;
    }
    const p = points[lo];
    return p.seconds + ((tick - p.tick) * p.usPerQuarter) / division / 1e6;
  };
}
