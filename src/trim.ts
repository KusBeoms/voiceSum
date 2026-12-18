// 효과음에서 쓸 구간: 빈 구간 찾기와 잘라내기

export interface Region {
  start: number; // 초
  end: number; // 초
}

const SILENCE = 0.02; // 가장 큰 소리의 2% 이하는 빈 구간으로 본다
const PAD = 0.005; // 초: 소리가 시작하는 부분이 깎이지 않게 남기는 여유
const FADE = 0.003; // 초: 자른 자리에서 '틱' 소리가 나지 않게

/** 소리가 있는 구간. 전부 무음이면 null */
export function findSound(channels: Float32Array[], sampleRate: number): Region | null {
  let peak = 0;
  for (const data of channels) for (const v of data) peak = Math.max(peak, Math.abs(v));
  if (peak === 0) return null;

  const threshold = peak * SILENCE;
  let first = Infinity;
  let last = 0;
  for (const data of channels) {
    const from = data.findIndex((v) => Math.abs(v) > threshold);
    if (from < 0) continue;
    let to = data.length - 1;
    while (Math.abs(data[to]) <= threshold) to--;
    first = Math.min(first, from);
    last = Math.max(last, to);
  }

  return {
    start: Math.max(first / sampleRate - PAD, 0),
    end: Math.min((last + 1) / sampleRate + PAD, channels[0].length / sampleRate),
  };
}

/** 고른 구간만 담은 새 버퍼 */
export function sliceBuffer(ctx: BaseAudioContext, buffer: AudioBuffer, region: Region): AudioBuffer {
  const rate = buffer.sampleRate;
  const from = Math.floor(region.start * rate);
  const length = Math.max(Math.min(Math.ceil(region.end * rate), buffer.length) - from, 1);
  const out = ctx.createBuffer(buffer.numberOfChannels, length, rate);
  const fade = Math.min(Math.round(FADE * rate), Math.floor(length / 2));

  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = out.getChannelData(c);
    data.set(buffer.getChannelData(c).subarray(from, from + length));
    for (let i = 0; i < fade; i++) {
      data[i] *= i / fade;
      data[length - 1 - i] *= i / fade;
    }
  }
  return out;
}
