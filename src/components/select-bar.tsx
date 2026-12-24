import type { Status } from "@/lib/collect";
import type { Book, Section } from "@/lib/shelf";
import { StatusChoice } from "./status-choice";

/** 모두 같은 값일 때만 그 값을 돌려준다. */
const shared = <K extends keyof Status>(books: Book[], key: K): Status[K] | null =>
  books.length > 0 && books.every((b) => b[key] === books[0][key]) ? books[0][key] : null;

export function SelectBar({ books, sections, onStatus, onMove, onRemove, onDone }: {
  books: Book[];
  sections: Section[];
  onStatus: (patch: Partial<Status>) => void;
  onMove: (to: Section) => void;
  onRemove: () => void;
  onDone: () => void;
}) {
  const none = books.length === 0;
  return (
    <div className="select-bar" role="region" aria-label="선택한 책 바꾸기">
      <div className="select-head">
        <p aria-live="polite">{none ? "바꿀 책을 눌러 고르세요" : `${books.length}권 선택`}</p>
        <button type="button" className="primary" onClick={onDone}>
          완료
        </button>
      </div>
      <StatusChoice
        value={{ own: shared(books, "own"), reading: shared(books, "reading") }}
        disabled={none}
        onChange={onStatus}
      />
      <div className="select-foot">
        <select
          id="select-move"
          aria-label="고른 책을 옮길 칸"
          value=""
          disabled={none}
          onChange={(e) => {
            const to = sections.find((s) => s.id === e.target.value);
            if (to) onMove(to);
          }}
        >
          <option value="" disabled>
            다른 칸으로 옮기기
          </option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button type="button" className="quiet" disabled={none} onClick={onRemove}>
          책장에서 빼기
        </button>
      </div>
    </div>
  );
}
