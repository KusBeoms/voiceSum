// 화면 연결: 파일 읽기, 설정, 재생 버튼

import { parseMidi, type Song } from "./midi.js";
import { Player } from "./player.js";
import { TrimView } from "./trim-view.js";
import { sliceBuffer } from "./trim.js";

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const midiInput = $<HTMLInputElement>("midi-file");
const sampleInput = $<HTMLInputElement>("sample-file");
const rootSelect = $<HTMLSelectElement>("root");
const fitBox = $<HTMLInputElement>("fit");
const drumsBox = $<HTMLInputElement>("skip-drums");
const volume = $<HTMLInputElement>("volume");
const playButton = $<HTMLButtonElement>("play");
const stopButton = $<HTMLButtonElement>("stop");
const progress = $<HTMLProgressElement>("progress");
const time = $<HTMLSpanElement>("time");
const status = $<HTMLParagraphElement>("status");

const ctx = new AudioContext();
const master = ctx.createGain();
// 여러 음이 겹쳐도 찢어지지 않게 압축기를 거친다
master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);

let song: Song | null = null;
let sample: AudioBuffer | null = null;

const player = new Player(
  ctx,
  master,
  (seconds) => showTime(seconds),
  () => {
    stopButton.disabled = true;
    showTime(0);
    updatePlayButton();
    showStatus("재생 끝"); // 정지 버튼·파일 교체는 이어서 자기 메시지로 덮어쓴다
  },
);

const trimSection = $<HTMLElement>("trim");
let preview: AudioBufferSourceNode | null = null;

// 구간이 바뀌면 이전 구간으로 나던 소리는 멈춘다
const trimView = new TrimView($("wave"), $("trim-start"), $("trim-end"), () => {
  player.stop();
  preview?.stop();
});

$("preview").addEventListener("click", async () => {
  if (!sample) return;
  await ctx.resume();
  player.stop();
  preview?.stop();
  preview = ctx.createBufferSource();
  preview.buffer = sliceBuffer(ctx, sample, trimView.region);
  preview.connect(master);
  preview.start();
});
$("trim-auto").addEventListener("click", () => trimView.auto());
$("trim-all").addEventListener("click", () => trimView.all());

const NAMES =["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
for (let pitch = 36; pitch <= 96; pitch++) {
  const name = `${NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;
  rootSelect.add(new Option(name, String(pitch), pitch === 60, pitch === 60));
}

function formatTime(seconds: number): string {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function showTime(seconds: number): void {
  const total = song?.duration ?? 0;
  progress.value = total ? seconds / total : 0;
  time.textContent = `${formatTime(seconds)} / ${formatTime(total)}`;
}

function updatePlayButton(): void {
  playButton.disabled = !song || !sample;
}

function showStatus(message: string, isError = false): void {
  status.textContent = message;
  status.classList.toggle("error", isError);
}

midiInput.addEventListener("change", async () => {
  player.stop();
  song = null;
  const file = midiInput.files?.[0];
  if (file) {
    try {
      const parsed = parseMidi(await file.arrayBuffer());
      if (!parsed.notes.length) throw new Error("재생할 노트가 없습니다.");
      song = parsed;
      showStatus(`MIDI 로드: 노트 ${parsed.notes.length}개`);
    } catch (error) {
      showStatus(`MIDI를 읽지 못했습니다. ${(error as Error).message}`, true);
    }
  }
  showTime(0);
  updatePlayButton();
});

sampleInput.addEventListener("change", async () => {
  player.stop();
  preview?.stop();
  sample = null;
  trimSection.hidden = true;
  const file = sampleInput.files?.[0];
  if (file) {
    try {
      sample = await ctx.decodeAudioData(await file.arrayBuffer());
      trimSection.hidden = false;
      if (trimView.load(sample)) {
        const { start, end } = trimView.region;
        showStatus(`효과음 로드: ${sample.duration.toFixed(2)}초 중 ${(end - start).toFixed(2)}초 사용`);
      } else {
        showStatus("효과음에 소리가 없습니다. 다른 파일을 넣어 주세요.", true);
      }
    } catch {
      showStatus("효과음을 읽지 못했습니다. wav, mp3, ogg 파일을 넣어 주세요.", true);
    }
  }
  updatePlayButton();
});

volume.addEventListener("input", () => (master.gain.value = Number(volume.value)));
master.gain.value = Number(volume.value);

playButton.addEventListener("click", async () => {
  if (!song || !sample) return;
  await ctx.resume();
  preview?.stop();
  player.play(song, sliceBuffer(ctx, sample, trimView.region), () => ({
    rootPitch: Number(rootSelect.value),
    fit: fitBox.checked,
    skipDrums: drumsBox.checked,
  }));
  playButton.disabled = true;
  stopButton.disabled = false;
  showStatus("재생 중");
});

stopButton.addEventListener("click", () => {
  player.stop();
  showStatus("정지");
});
