// 음 높이는 그대로 두고 길이만 바꾸는 타임 스트레치 (WSOLA)
// 소리를 짧은 조각으로 나눠 처음부터 끝까지 고르게 다시 이어 붙인다

/** channels 전체를 length 샘플로 늘이거나 줄인다. frame 은 조각 크기(샘플) */
export function stretch(channels: Float32Array[], length: number, frame: number): Float32Array[] {
  const inLength = channels[0].length;
  // 조각이 4개 이상 나와야 효과음의 앞과 끝이 모두 들어간다
  const size = Math.min(Math.round(frame), inLength, Math.floor(length / 4)) & ~1;
  const out = channels.map(() => new Float32Array(length));

  if (size < 4) {
    // 조각을 낼 수 없을 만큼 짧으면 일정 간격으로 뽑는다
    out.forEach((data, c) => {
      for (let i = 0; i < length; i++) data[i] = channels[c][Math.floor((i * inLength) / length)];
    });
    return out;
  }

  const hop = size / 2;
  const count = Math.ceil((length - size) / hop) + 1;
  const maxFrom = inLength - size;
  const window = Float32Array.from({ length: size }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / size) ** 2);
  const weight = new Float32Array(length);
  let previous = 0;

  for (let k = 0; k < count; k++) {
    const at = Math.min(k * hop, length - size);
    let from = Math.round((at / (length - size)) * maxFrom);
    // 첫 조각과 끝 조각은 고정: 시작과 끝이 잘리지 않는다
    if (k > 0 && k < count - 1) from = align(channels[0], previous + hop, from, size, maxFrom);

    for (let i = 0; i < size; i++) weight[at + i] += window[i];
    for (let c = 0; c < channels.length; c++) {
      for (let i = 0; i < size; i++) out[c][at + i] += channels[c][from + i] * window[i];
    }
    previous = from;
  }

  for (const data of out) for (let i = 0; i < length; i++) data[i] /= weight[i];
  return out;
}

/** ideal 근처에서, 앞 조각이 자연스럽게 이어지는 위치(target)와 가장 닮은 곳을 찾는다 */
function align(data: Float32Array, target: number, ideal: number, size: number, maxFrom: number): number {
  const compare = Math.min(size / 2, data.length - target);
  const reach = size >> 2;
  const score = (from: number): number => {
    let dot = 0;
    let energy = 1e-9;
    for (let i = 0; i < compare; i += 4) {
      dot += data[from + i] * data[target + i];
      energy += data[from + i] ** 2;
    }
    return dot / Math.sqrt(energy);
  };

  let best = ideal;
  let bestScore = score(ideal);
  const last = Math.min(ideal + reach, maxFrom);
  for (let from = Math.max(ideal - reach, 0); from <= last; from += 2) {
    const s = score(from);
    if (s > bestScore) {
      best = from;
      bestScore = s;
    }
  }
  return best;
}
