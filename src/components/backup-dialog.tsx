"use client";

import { useEffect, useRef, useState } from "react";
import { packBackup, readBackup, summarize, type Backup } from "@/lib/backup";
import { allPhotos, type PhotoRecord } from "@/lib/photos";
import type { Room } from "@/lib/room";
import type { Shelf } from "@/lib/shelf";

const LAST_KEY = "online-bookshelf:last-backup";
const day = (iso: string) => new Date(iso).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });

function lastBackup(): string | null {
  try {
    const saved = localStorage.getItem(LAST_KEY);
    return saved && !Number.isNaN(Date.parse(saved)) ? saved : null;
  } catch {
    return null;
  }
}

/** 오늘 날짜로 파일 이름을 짓는다. 한글 이름은 일부 환경에서 확장자까지 사라져 쓰지 않는다. */
function fileName(now: Date) {
  const two = (n: number) => String(n).padStart(2, "0");
  return `bookshelf-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.bookshelf`;
}

export function BackupDialog(props: {
  shelf: Shelf;
  room: Room;
  /** 책장을 통째로 바꾼다. 저장까지 됐으면 true */
  onRestore: (next: Backup, before: PhotoRecord[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const { shelf, room, onRestore, onClose } = props;
  const ref = useRef<HTMLDialogElement>(null);
  const [last, setLast] = useState(lastBackup);
  const [found, setFound] = useState<{ next: Backup; before: PhotoRecord[] } | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog?.open) dialog?.showModal();
  }, []);

  async function work(job: () => Promise<void>, failed: string) {
    setBusy(true);
    setMessage("");
    try {
      await job();
    } catch {
      setMessage(failed);
    }
    setBusy(false);
  }

  const download = () =>
    work(async () => {
      const now = new Date();
      const photos = await allPhotos();
      const url = URL.createObjectURL(packBackup({ savedAt: now.toISOString(), shelf, photos, room }));
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName(now);
      link.click();
      // 브라우저가 다 받아 갈 시간을 준다
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setLast(now.toISOString());
      setMessage("내려받은 파일을 클라우드나 다른 기기에도 옮겨 두면 더 안전해요.");
      try {
        localStorage.setItem(LAST_KEY, now.toISOString());
      } catch {
        // 날짜를 못 적어도 백업은 됐다
      }
    }, "파일을 만들지 못했어요. 다시 해 주세요.");

  const choose = (file: File) =>
    work(async () => {
      const next = await readBackup(file);
      if (next) {
        // 저장소에서 지워진 뒤에도 되돌릴 수 있도록 내용을 메모리에 옮겨 둔다
        const before = await Promise.all(
          (await allPhotos()).map(async (p) => ({ ...p, blob: new Blob([await p.blob.arrayBuffer()], { type: p.blob.type }) })),
        );
        setFound({ next, before });
      }
      if (!next) setMessage("책장 백업 파일이 아니거나 파일이 온전하지 않아요. 지금 책장은 그대로예요.");
    }, "파일을 읽지 못했어요. 지금 책장은 그대로예요.");

  const restore = () =>
    work(async () => {
      if (!found) return;
      if (await onRestore(found.next, found.before)) return ref.current?.close();
      setFound(null);
      setMessage("이 브라우저에 저장할 자리가 없어 불러오지 못했어요. 지금 책장은 그대로예요.");
    }, "불러오지 못했어요. 지금 책장은 그대로예요.");

  return (
    <dialog
      ref={ref}
      className="book-dialog backup-dialog"
      aria-labelledby="backup-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="backup-panel">
        <button type="button" className="close" aria-label="닫기" onClick={() => ref.current?.close()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6 18 18M18 6 6 18" />
          </svg>
        </button>
        <h2 id="backup-title">책장 백업</h2>
        {found ? (
          <>
            <p>지금 책장을 백업 파일의 책장으로 바꿀까요?</p>
            <dl>
              <dt>지금 책장</dt>
              <dd>{summarize({ shelf, photos: found.before.filter((p) => shelf.books[p.bookId]) })}</dd>
              <dt>{day(found.next.savedAt)} 백업</dt>
              <dd>{summarize(found.next)}</dd>
            </dl>
            <div className="backup-actions">
              <button type="button" className="secondary" onClick={() => setFound(null)}>
                취소
              </button>
              <button type="button" className="primary" disabled={busy} onClick={restore}>
                백업으로 바꾸기
              </button>
            </div>
          </>
        ) : (
          <>
            <p>
              책장과 사진은 이 브라우저에만 저장돼요. 파일로 받아 두면 데이터를 지웠거나 다른 기기를 쓸 때 다시 불러올 수 있어요.
            </p>
            <button type="button" className="primary" disabled={busy} onClick={download}>
              파일로 내려받기
            </button>
            <label className="secondary backup-pick">
              <input
                id="backup-file"
                type="file"
                disabled={busy}
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  e.currentTarget.value = "";
                  if (file) void choose(file);
                }}
              />
              백업 파일 불러오기
            </label>
            <p className="backup-last">{last ? `마지막으로 내려받은 날: ${day(last)}` : "아직 내려받은 적이 없어요."}</p>
          </>
        )}
        <p role="status">{message}</p>
      </div>
    </dialog>
  );
}
