<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# 온라인 책장 작업 규칙

이 파일은 모든 세션이 매번 읽는다. 4KB 안팎으로 유지하고, 한 작업에만 필요한 내용은 `docs/`에 둔다.

## 시작할 때

[docs/STATUS.md](docs/STATUS.md)만 읽고 시작한다. 제품 범위를 판단할 때만 [docs/PRODUCT.md](docs/PRODUCT.md), 비슷한 실패가 의심될 때만 [docs/LESSONS.md](docs/LESSONS.md)를 읽는다.

## 일하는 순서

1. 코드를 쓰기 전에 이번에 만들 것과 완료 기준을 몇 줄로 적는다.
2. 작게 만들고, 화면은 직접 띄워 휴대폰 폭(360px)과 데스크톱에서 본다.
3. `npm run check`를 통과시킨다. 문서만 바꾸면 코드 검사는 자동으로 건너뛴다.
4. 브랜치에서 PR로 올린다. `docs/STATUS.md`는 상태가 바뀐 PR에서 함께 고치고, 그것만을 위한 PR은 만들지 않는다.

## 검증은 변경 크기에 맞춘다

- 문서·문구: 검사 없음.
- 화면·일반 기능: `npm run check`와 직접 실행.
- 로그인, 접근 권한(RLS), 공개 링크, DB 구조, 비밀 키: 위에 더해 권한 없는 사용자로 접근하는 시험을 한다.
- 실행하지 않은 검증을 했다고 쓰지 않는다. 테스트를 지우거나 기대값을 바꿔 통과시키지 않는다. 같은 오류를 3번 고쳐도 안 되면 원인부터 다시 본다.

## 묻는 것과 묻지 않는 것

- 되돌릴 수 있는 판단은 묻지 않고 정한 뒤 결과에 적는다. 요청하지 않은 개선과 첫 버전 밖의 기능도 책장을 더 갖고 싶고 보여주고 싶게 만든다면 알아서 더한다.
- `docs/PRODUCT.md`는 참고용이다. 순서와 세부는 더 나은 쪽으로 바꿔도 되고, 바꾸면 문서도 같이 고친다. 더한 것은 작은 PR로 나눠 이유를 적는다.
- 먼저 묻는 것: 비용이 드는 일, 운영 데이터 삭제, 공개 범위와 개인정보, 권한 확대.

## 지킬 제약

- 무료 서비스다. 유료 기능이나 결제를 넣지 않고, 돈이 드는 API·요금제·호스팅도 쓰지 않는다. 무료 한도 안에서 만든다.
- 예스24·교보문고의 아이디나 비밀번호를 받거나 저장하지 않는다. 로그인 크롤링도 하지 않는다.
- 책 정보 API는 저장·상업 이용 약관을 확인한 뒤에만 붙인다. 확인하지 않은 API 동작과 약관은 추측이라고 밝힌다.
- API 키는 서버에서만 읽는다. `NEXT_PUBLIC_`을 붙이지 않고, 커밋하지 않는다.
- 공개 저장소다. 비밀 값, 실제 사용자의 책장과 개인정보, 비공개 링크를 코드, 테스트, 문서, PR에 넣지 않는다.

## 토큰 절약

비용은 대략 호출 수 × 대화 길이다. 둘을 줄이되 검증은 줄이지 않는다.

- 검색으로 위치를 찾고 필요한 구간만 읽는다. `node_modules`, `.next`, 잠금 파일, 긴 로그는 통째로 읽지 않는다.
- 통과한 결과는 한 줄만 보고, 실패하면 실패한 부분만 읽고 그 부분만 다시 돌린다. 바뀐 파일이 없으면 다시 돌리지 않는다.
- CI나 답을 기다리며 반복 조회하지 않는다. PR 알림을 구독하고 차례를 끝낸다.
- 작업 하나가 끝나면 새 스레드로 넘어간다. 이어받을 내용은 대화가 아니라 `docs/STATUS.md`에 둔다.
- 하위 에이전트는 서로 독립된 큰 조사에만 쓴다.

## 글

사용자와 문서, 화면 문구는 한국어로 쓴다. 화면을 보면 아는 것을 글로 반복하지 않는다.
