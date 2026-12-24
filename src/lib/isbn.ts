// 책 뒷면 바코드는 978·979로 시작하는 EAN-13이고, 그 숫자가 곧 ISBN-13이다. 979-0은 악보 번호라 뺀다.
const checkDigit = (first12: string) =>
  String((10 - ([...first12].reduce((n, d, i) => n + Number(d) * (i % 2 ? 3 : 1), 0) % 10)) % 10);

function isIsbn10(text: string) {
  if (!/^\d{9}[\dX]$/.test(text)) return false;
  return [...text].reduce((n, c, i) => n + (c === "X" ? 10 : Number(c)) * (10 - i), 0) % 11 === 0;
}

/** 붙임표나 빈칸이 섞인 ISBN-10·13을 ISBN-13 숫자로 바꾼다. 올바르지 않으면 null. */
export function toIsbn13(text: string): string | null {
  const clean = text.replace(/[\s-]/g, "").toUpperCase();
  if (/^97(8\d|9[1-9])\d{9}$/.test(clean)) return clean.at(-1) === checkDigit(clean.slice(0, 12)) ? clean : null;
  if (!isIsbn10(clean)) return null;
  const first12 = `978${clean.slice(0, 9)}`;
  return first12 + checkDigit(first12);
}
