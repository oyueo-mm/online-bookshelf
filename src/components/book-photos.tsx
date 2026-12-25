"use client";

import { useState } from "react";
import { openPhoto } from "@/lib/photo-file";
import { hideFace, removePhoto, savePhoto, usePhotos, type PhotoKind, type Photo, type PhotoRecord } from "@/lib/photos";
import { PhotoCropper } from "./photo-cropper";

const KINDS: [PhotoKind, string][] = [
  ["cover", "표지"],
  ["spine", "책등"],
];

/** 한 권의 표지·책등 사진을 올리고 바꾸고 지운다. */
export function BookPhotos({ bookId }: { bookId: string }) {
  const mine = usePhotos().get(bookId);
  const [crop, setCrop] = useState<{ kind: PhotoKind; source: HTMLCanvasElement } | null>(null);
  const [removed, setRemoved] = useState<Photo | null>(null);
  const [message, setMessage] = useState("");

  async function save(record: PhotoRecord) {
    setRemoved(null);
    const kept = await savePhoto(record);
    setMessage(kept ? "" : "이 브라우저에 저장하지 못했어요. 새로고침하면 사진이 사라져요.");
  }

  return (
    <div className="photos">
      <p>실제 책 사진{Object.values(mine ?? {}).some((p) => p.auto) && " (알라딘·Open Library에서 찾은 사진. 다른 판이면 직접 찍어 바꿔 주세요)"}</p>
      {KINDS.map(([kind, name]) => (
        <div key={kind} className="photo-row">
          <label className="photo-pick">
            <input
              id={`photo-${kind}`}
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const input = e.currentTarget;
                const file = input.files?.[0];
                if (!file) return;
                setMessage("");
                try {
                  setCrop({ kind, source: await openPhoto(file) });
                } catch {
                  setMessage("이 사진은 열 수 없어요. JPG나 PNG 사진으로 해 주세요.");
                }
                // 같은 사진을 다시 골라도 열리게 한다
                input.value = "";
              }}
            />
            {name} 사진 {mine?.[kind] ? "바꾸기" : "올리기"}
          </label>
          {mine?.[kind] && (
            <button
              type="button"
              aria-label={`${name} 사진 지우기`}
              onClick={async () => {
                const photo = mine[kind]!;
                setRemoved(photo);
                if (photo.auto) return hideFace(bookId, kind, true);
                const gone = await removePhoto(bookId, kind);
                setMessage(gone ? "" : "저장된 사진을 지우지 못했어요. 다시 해 주세요.");
              }}
            >
              지우기
            </button>
          )}
        </div>
      ))}
      <div role="status">
        {message && <p>{message}</p>}
        {removed && (
          <button
            type="button"
            className="quiet"
            onClick={() => {
              const { bookId: id, kind, blob, ratio, color } = removed;
              if (removed.auto) {
                setRemoved(null);
                return void hideFace(id, kind, false);
              }
              void save({ bookId: id, kind, blob, ratio, color });
            }}
          >
            지운 사진 되돌리기
          </button>
        )}
      </div>
      {crop && (
        <PhotoCropper
          source={crop.source}
          kind={crop.kind}
          onClose={() => setCrop(null)}
          onDone={(cut) => {
            void save({ bookId, kind: crop.kind, ...cut });
            setCrop(null);
          }}
        />
      )}
    </div>
  );
}
