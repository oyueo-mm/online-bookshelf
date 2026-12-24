// 책 정보 출처가 정해지기 전까지 쓰는 예시 자료. 쪽수와 색은 임의로 넣은 값이다.
import type { BookSource, CatalogBook } from "./types";

const ROWS: [title: string, author: string, pages: number | null, color: string | null][] = [
  ["어린 왕자", "앙투안 드 생텍쥐페리", 140, "#8bbcd6"],
  ["수레바퀴 아래서", "헤르만 헤세", 270, "#6a6a32"],
  ["싯다르타", "헤르만 헤세", 230, "#e4ab2d"],
  ["데미안", "헤르만 헤세", 240, "#e4ab2d"],
  ["성", "프란츠 카프카", 480, "#8d9299"],
  ["소송", "프란츠 카프카", 340, "#c93c27"],
  ["변신", "프란츠 카프카", 130, "#24272d"],
  ["이성과 감성", "제인 오스틴", 510, "#8bbcd6"],
  ["에마", "제인 오스틴", 680, "#1d5a4c"],
  ["오만과 편견", "제인 오스틴", 540, "#eeb1b7"],
  ["댈러웨이 부인", "버지니아 울프", 310, "#5a2b4b"],
  ["등대로", "버지니아 울프", 330, "#2a48a5"],
  ["폭풍의 언덕", "에밀리 브론테", 560, "#24272d"],
  ["전쟁과 평화 1", "레프 톨스토이", 760, "#a62c3b"],
  ["전쟁과 평화 2", "레프 톨스토이", 740, "#a62c3b"],
  ["전쟁과 평화 3", "레프 톨스토이", 700, "#a62c3b"],
  ["전쟁과 평화 4", "레프 톨스토이", 620, "#a62c3b"],
  ["이반 일리치의 죽음", "레프 톨스토이", 150, "#ece6da"],
  ["백치", "표도르 도스토옙스키", 980, "#1d5a4c"],
  ["지하로부터의 수기", "표도르 도스토옙스키", 220, "#24272d"],
  ["벚꽃 동산", "안톤 체호프", 260, "#eeb1b7"],
  ["레 미제라블 1", "빅토르 위고", 530, "#2a48a5"],
  ["레 미제라블 2", "빅토르 위고", 510, "#2a48a5"],
  ["레 미제라블 3", "빅토르 위고", 490, "#2a48a5"],
  ["보바리 부인", "귀스타브 플로베르", 560, "#e87b38"],
  ["도리언 그레이의 초상", "오스카 와일드", 380, "#5a2b4b"],
  ["드라큘라", "브램 스토커", 640, "#c93c27"],
  ["타임머신", "허버트 조지 웰스", 190, "#e87b38"],
  ["해저 2만 리", "쥘 베른", 620, "#1f3a6b"],
  ["햄릿", "윌리엄 셰익스피어", 240, "#24272d"],
  ["맥베스", "윌리엄 셰익스피어", 190, "#c93c27"],
  ["돈키호테 1", "미겔 데 세르반테스", 780, "#e4ab2d"],
  ["돈키호테 2", "미겔 데 세르반테스", 860, "#e4ab2d"],
  ["명상록", "마르쿠스 아우렐리우스", 260, null],
  ["국가", "플라톤", 690, "#ece6da"],
  ["논어", "공자", 340, "#6a6a32"],
  ["목민심서", "정약용", 420, "#1d5a4c"],
  ["난중일기", "이순신", 390, "#1f3a6b"],
  ["금오신화", "김시습", 180, "#5a2b4b"],
  ["동백꽃", "김유정", 210, "#c93c27"],
  ["삼대", "염상섭", 650, "#8d9299"],
  ["만세전", "염상섭", 230, "#6a6a32"],
  ["태평천하", "채만식", 340, "#e87b38"],
  ["배따라기", "김동인", 170, "#8bbcd6"],
];

// 실제 책과 겹치지 않도록 쓰이지 않는 979-99 대역에 검사 숫자를 맞춰 만든 번호다
function sampleIsbn(n: number) {
  const first12 = `979999${String(n).padStart(6, "0")}`;
  const sum = [...first12].reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
  return first12 + ((10 - (sum % 10)) % 10);
}

const BOOKS: CatalogBook[] = ROWS.map(([title, author, pages, color], i) => ({
  isbn: sampleIsbn(i + 1),
  title,
  author,
  publisher: null,
  pages,
  color,
  year: null,
  thumbnail: null,
}));

const squash = (text: string) => text.normalize("NFC").toLowerCase().replace(/\s+/g, "");

export const sampleSource: BookSource = {
  sample: true,
  async search(query) {
    const words = query.split(/\s+/).map(squash).filter(Boolean);
    const whole = squash(query);
    const books = BOOKS.filter(({ title, author }) => {
      const text = `${squash(title)}|${squash(author)}`;
      return text.includes(whole) || words.every((w) => text.includes(w));
    });
    return { books, more: false };
  },
  async find(isbn) {
    return BOOKS.find((b) => b.isbn === isbn) ?? null;
  },
};
