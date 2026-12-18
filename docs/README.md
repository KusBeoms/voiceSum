# 문서 목록

## 실행

```
npm install   # 처음 한 번
npm start     # 터미널에 표시되는 주소를 브라우저로 열기
```

## 데이터 흐름

MIDI 파일 → `midi.ts`(노트 목록) → `player.ts`(예약) → `synth.ts`(길이·음 높이 조절 재생, 길이는 `stretch.ts`) → 스피커.
효과음은 재생 전에 `trim-view.ts`에서 고른 구간만 `trim.ts`가 잘라낸다.
`main.ts`가 화면과 이들을 연결한다.

## 파일별 문서

- 화면: [index.html](index.html.md), [style.css](style.css.md)
- 코드: [main.ts](src/main.ts.md), [midi.ts](src/midi.ts.md), [player.ts](src/player.ts.md), [synth.ts](src/synth.ts.md), [stretch.ts](src/stretch.ts.md), [trim.ts](src/trim.ts.md), [trim-view.ts](src/trim-view.ts.md)
- 테스트: [midi.test.js](test/midi.test.js.md), [trim.test.js](test/trim.test.js.md), [stretch.test.js](test/stretch.test.js.md), [project.test.js](test/project.test.js.md)
- 설정: [package.json](package.json.md), [tsconfig.json](tsconfig.json.md), [CLAUDE.md](CLAUDE.md.md)
