# src/midi.ts

`parseMidi(ArrayBuffer)` → `Song { notes, duration }`. 화면/오디오에 의존하지 않는다.

- `Note`: 시작·길이(초), 음 번호, 세기(velocity), 채널
- 모든 트랙을 합쳐 시작 시간순으로 정렬한다.
- 지원: running status, 템포 변경, SMPTE 시간 단위, velocity 0 note-off, note-off 누락
- 무시: 서스테인 페달, 피치 벤드, 악기 번호(program change), 채널 볼륨
- MIDI가 아니거나 잘린 파일은 한국어 메시지의 `Error`를 던진다.
