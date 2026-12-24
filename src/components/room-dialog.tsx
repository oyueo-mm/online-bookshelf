"use client";

import { useEffect, useRef } from "react";
import { changeRoom, cleanName, WOODS, type Room, type Wood } from "@/lib/room";
import { NAME_MAX } from "@/lib/shelf";

/** 책장 꾸미기. 바꾸는 모습이 뒤에 바로 보이도록 화면을 어둡게 덮지 않는다. */
export function RoomDialog({ room, onClose }: { room: Room; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog?.open) dialog?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="book-dialog room-dialog"
      aria-labelledby="room-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="room-panel">
        <h2 id="room-title">책장 꾸미기</h2>
        <button type="button" className="close" aria-label="닫기" autoFocus onClick={() => ref.current?.close()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6 18 18M18 6 6 18" />
          </svg>
        </button>
        <div className="woods" role="group" aria-label="책장 색">
          {(Object.keys(WOODS) as Wood[]).map((wood) => (
            <button key={wood} type="button" data-wood={wood} aria-pressed={room.wood === wood} onClick={() => changeRoom({ wood })}>
              <span className="wood-chip" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              {WOODS[wood]}
            </button>
          ))}
        </div>
        <label htmlFor="room-name">책장 이름</label>
        <input
          id="room-name"
          className="field"
          defaultValue={room.name}
          maxLength={NAME_MAX}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(e) => changeRoom({ name: cleanName(e.target.value) })}
          onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && ref.current?.close()}
        />
        <label className="switch">
          <input
            type="checkbox"
            role="switch"
            checked={room.showProps}
            onChange={(e) => changeRoom({ showProps: e.target.checked })}
          />
          <span>
            빈자리에 소품 놓기
            <small>소품을 누르면 다른 것으로 바뀌어요</small>
          </span>
        </label>
      </div>
    </dialog>
  );
}
