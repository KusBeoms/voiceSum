// 파형을 그리고, 끌거나 숫자를 입력해 구간을 고르는 화면

import { findSound, type Region } from "./trim.js";

const MIN_LENGTH = 0.01; // 초

export class TrimView {
  region: Region = { start: 0, end: 0 };
  private duration = 0;
  private peaks: number[] = []; // 가로 1픽셀마다의 최대 크기
  private channels: Float32Array[] = [];
  private sampleRate = 0;
  private dragging: keyof Region | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private startInput: HTMLInputElement,
    private endInput: HTMLInputElement,
    private onChange: () => void,
  ) {
    canvas.addEventListener("pointerdown", (e) => {
      const t = this.timeAt(e);
      // 누른 곳에서 더 가까운 쪽 경계를 잡는다
      const { start, end } = this.region;
      this.dragging = Math.abs(t - start) < Math.abs(t - end) ? "start" : "end";
      canvas.setPointerCapture(e.pointerId);
      this.move(t);
    });
    canvas.addEventListener("pointermove", (e) => this.move(this.timeAt(e)));
    canvas.addEventListener("lostpointercapture", () => (this.dragging = null));
    startInput.addEventListener("change", () =>
      this.select({ start: startInput.valueAsNumber, end: this.region.end }),
    );
    endInput.addEventListener("change", () =>
      this.select({ start: this.region.start, end: endInput.valueAsNumber }),
    );
  }

  /** 새 효과음을 표시하고 빈 구간을 잘라낸다. 소리가 없으면 false */
  load(buffer: AudioBuffer): boolean {
    this.duration = buffer.duration;
    this.sampleRate = buffer.sampleRate;
    this.channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));

    const width = this.canvas.width;
    const step = buffer.length / width;
    this.peaks = Array.from({ length: width }, (_, x) => {
      let max = 0;
      for (const data of this.channels) {
        const to = Math.min(Math.ceil((x + 1) * step), data.length);
        for (let i = Math.floor(x * step); i < to; i++) max = Math.max(max, Math.abs(data[i]));
      }
      return max;
    });
    return this.auto();
  }

  auto(): boolean {
    const found = findSound(this.channels, this.sampleRate);
    this.select(found ?? { start: 0, end: this.duration });
    return found !== null;
  }

  all(): void {
    this.select({ start: 0, end: this.duration });
  }

  private select({ start, end }: Region): void {
    // 빈 입력(NaN)은 이전 값을 유지한다
    if (!Number.isFinite(start)) start = this.region.start;
    if (!Number.isFinite(end)) end = this.region.end;
    const min = Math.min(MIN_LENGTH, this.duration);
    start = Math.min(Math.max(start, 0), this.duration - min);
    end = Math.min(Math.max(end, start + min), this.duration);

    this.region = { start, end };
    this.startInput.value = start.toFixed(3);
    this.endInput.value = end.toFixed(3);
    this.draw();
    this.onChange();
  }

  private move(t: number): void {
    const { start, end } = this.region;
    if (this.dragging === "start") this.select({ start: Math.min(t, end - MIN_LENGTH), end });
    if (this.dragging === "end") this.select({ start, end: Math.max(t, start + MIN_LENGTH) });
  }

  private timeAt(e: PointerEvent): number {
    const box = this.canvas.getBoundingClientRect();
    return ((e.clientX - box.left) / box.width) * this.duration;
  }

  private draw(): void {
    const g = this.canvas.getContext("2d")!;
    const { width, height } = this.canvas;
    const style = getComputedStyle(this.canvas);
    const accent = style.getPropertyValue("--accent");
    const from = (this.region.start / this.duration) * width;
    const to = (this.region.end / this.duration) * width;
    const loudest = this.peaks.reduce((a, b) => Math.max(a, b), 0) || 1;

    g.clearRect(0, 0, width, height);
    this.peaks.forEach((peak, x) => {
      const h = Math.max((peak / loudest) * height, 1);
      const selected = x >= from && x <= to;
      g.globalAlpha = selected ? 1 : 0.25;
      g.fillStyle = selected ? accent : style.color;
      g.fillRect(x, (height - h) / 2, 1, h);
    });
    g.globalAlpha = 1;
    g.fillStyle = accent;
    g.fillRect(from, 0, 3, height);
    g.fillRect(to - 3, 0, 3, height);
  }
}
