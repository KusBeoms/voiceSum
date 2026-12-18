# package.json

- 스크립트: `build`(tsc), `start`(빌드 + 정적 서버 `serve`), `test`(빌드 + `node --test`)
- 개발 의존성만 있다: `typescript`, `serve`. 페이지가 쓰는 라이브러리는 없다.
- `"type": "module"`: 테스트가 `dist/`의 ES 모듈을 불러오기 위해 필요.
