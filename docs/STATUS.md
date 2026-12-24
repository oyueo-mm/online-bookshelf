# 현재 상태

현재 사실만 짧게 적는다. 지난 일은 지운다(Git에 남는다).

- **있는 것**: 책장 화면(예시 책 28권, 자동 책등·표지, 한마디, 다 읽은 날, 끌어 옮기기, 칸 이름·추가, 표지 세우기, 칸 정리(색깔·제목·저자·키·두께순, 칸 위아래로), 상태별로 보기와 내 책 찾기, 직접 찍은 표지·책등 사진), 책 담기(연속 검색, 바코드 연속 스캔, 직접 적기, 목록 붙여넣기), 책 정보 고치기, 책 상태(소장/찜, 안 읽음/읽는 중/읽음, 여러 권 한 번에 변경), 책장 백업(파일로 내려받기와 불러오기), 작업 규칙, `npm run check`, CI 설정
- **저장**: 지금은 이 브라우저의 localStorage. Supabase를 붙일 때 `src/lib/store.ts`만 바꾼다
- **사진**: 책 데이터와 따로 책 id로 IndexedDB에 둔다(`src/lib/photos.ts`). 네 모서리로 펴는 계산은 `src/lib/photo-math.ts`. 표지 사진이 있으면 그 색이 책등 색이 된다. 공개 링크를 만들 때는 신고받은 사진을 내리는 기능이 함께 필요하다
- **꾸미기**: 책장 이름, 나무 색 4가지, 빈자리 소품은 `src/lib/room.ts`가 책장과 다른 localStorage 키에 둔다. 나무 색은 `room.css`의 `data-wood` 변수만 더하면 는다. 백업 파일에도 함께 들어간다
- **백업**: 책장과 사진을 `.bookshelf` 파일 하나로 묶는다(`src/lib/backup.ts`). 불러오면 합치지 않고 통째로 바꾸며, 30초 동안 되돌릴 수 있다. `Book`에 값을 더해도 예전 파일은 `parseShelf`가 기본값으로 채워 읽는다
- **이미지로 저장**: `src/lib/shelf-image.ts`가 화면에서 자리와 글자를 재서 캔버스에 다시 그린다. 책등·표지·소품 CSS를 바꾸면 여기도 맞춘다
- **앱처럼 쓰기**: `public/`의 매니페스트와 아이콘으로 홈 화면에 추가된다. 배포본만 `public/sw.js`를 등록해 인터넷 없이도 열린다(화면은 늘 새것이 먼저). 아이폰은 홈 화면 앱과 사파리의 저장소가 달라 책장을 백업 파일로 옮겨야 한다
- **구조**: 책장 변경은 `src/lib/shelf.ts`, 책 생김새는 `src/lib/look.ts`(제목·저자·쪽수·대표 색으로 늘 같은 모습), 화면은 `src/components/`
- **책 정보**: `/api/books?q=&page=`가 제목·저자·ISBN을 모두 받는다. 출처는 `src/lib/catalog/lookup.ts`가 고른다. 키가 없으면 예시 자료, 둘 다 있으면 검색은 카카오, 바코드는 쪽수가 있는 국립중앙도서관을 먼저 쓰고 실패하면 서로 대신한다. 표지 주소·출판사·연도는 검색 결과에서만 보여 주고 저장하지 않는다
- **책 정보 켜기**: ① 서버(Vercel)에 `KAKAO_REST_API_KEY`나 `NL_API_KEY`를 넣고 배포한다 ② GitHub 저장소 변수 `BOOK_API_URL`에 그 서버 주소를 넣고 Pages를 다시 배포하면 지금 주소에서도 실제 책이 찾아진다. 책장은 옮기지 않아도 된다. 로컬에서는 `.env.local`에 키를 넣고 `npm run books:check`로 확인한다. 두 연결 모두 문서와 가짜 응답으로만 확인했다
- **담기와 상태**: 규칙은 `src/lib/collect.ts`(같은 책은 두 번 꽂지 않고, 찜한 책을 소장으로 담으면 소장으로 바뀐다), 연속 스캔은 `src/lib/scan.ts`(두 번 같게 읽혀야 담는다)와 `src/lib/barcode-reader.ts`(ZBar). 카메라는 https나 localhost에서만 켜진다
- **미리보기**: `npm run preview:html`이 화면을 `preview/index.html` 하나로 묶는다
- **리드미 그림**: `npm run readme:images`가 예시 책과 실제 화면으로 `docs/readme/`를 다시 만든다. 화면 모습이 바뀌면 돌린다(Playwright 필요, `scripts/readme/build.mjs` 첫머리 참고)
- **배포**: https://oyueo-mm.github.io/online-bookshelf/ (GitHub Pages, 무료). `main`에 올리면 `.github/workflows/pages.yml`이 `npm run build:site`로 만들어 올린다. 서버가 없어 `BOOK_API_URL`을 넣기 전까지 책 검색은 예시 자료뿐이다. 주소가 바뀌면 브라우저에 저장된 책장과 사진은 따라가지 않으니 옮기기 전에 백업 파일을 내려받고 새 주소에서 불러온다
- **없는 것**: 공유, 계정과 DB, Vercel 연결(GitHub 앱 연결 승인 필요)
- **다음**: 휴대폰 카메라로 실제 책 스캔 확인, 책 정보 키 연결, 그다음 공유
- **정하지 않은 것**: 서비스 이름, 책 정보 API. 도서관 표지 자동 저장은 이용 허락을 확인하기 전까지 넣지 않는다
