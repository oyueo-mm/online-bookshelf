import { toIsbn13 } from "./isbn";

/** 카메라 앞에 계속 있는 책은 한 번만 알린다. 화면에서 사라지고 이 시간이 지나야 다시 읽은 것으로 본다. */
export const REPEAT_MS = 2500;
/** 흐린 화면에서는 검사 숫자까지 맞는 다른 번호로 잘못 읽힐 때가 있어, 이 시간 안에 두 번 같아야 믿는다. */
export const CONFIRM_MS = 800;

export function createScanGate() {
  const seen = new Map<string, { last: number; sure: boolean }>();
  return (codes: string[], now: number): string[] => {
    const fresh: string[] = [];
    for (const isbn of new Set(codes.map(toIsbn13))) {
      if (!isbn) continue;
      const old = seen.get(isbn);
      const gap = old ? now - old.last : Infinity;
      const known = old?.sure === true && gap <= REPEAT_MS;
      const confirmed = old?.sure === false && gap <= CONFIRM_MS;
      if (confirmed) fresh.push(isbn);
      seen.set(isbn, { last: now, sure: known || confirmed });
    }
    return fresh;
  };
}
