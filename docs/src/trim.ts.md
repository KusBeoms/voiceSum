# src/trim.ts

효과음에서 쓸 구간을 다루는 계산. 화면에 의존하지 않는다.

- `Region`: `{ start, end }` (초)
- `findSound(channels, sampleRate)`: 가장 큰 소리의 2%를 넘는 범위(앞뒤 5ms 여유). 전부 무음이면 `null`.
- `sliceBuffer(ctx, buffer, region)`: 그 구간만 담은 새 버퍼. 양 끝 3ms를 페이드해 '틱' 소리를 막는다.
