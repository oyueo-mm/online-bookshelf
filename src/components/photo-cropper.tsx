"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { cutPhoto, turnRight } from "@/lib/photo-file";
import { isUsableQuad, type Point, type Quad } from "@/lib/photo-math";
import type { PhotoKind, PhotoRecord } from "@/lib/photos";

const CORNERS = ["왼쪽 위", "오른쪽 위", "오른쪽 아래", "왼쪽 아래"];

/** 처음 네 모서리. 표지는 넓게, 책등은 가운데 좁게 잡는다. */
function startQuad({ width, height }: HTMLCanvasElement, kind: PhotoKind): Quad {
  const mx = width * (kind === "spine" ? 0.36 : 0.12);
  const my = height * 0.1;
  return [
    { x: mx, y: my },
    { x: width - mx, y: my },
    { x: width - mx, y: height - my },
    { x: mx, y: height - my },
  ];
}

export function PhotoCropper(props: {
  source: HTMLCanvasElement;
  kind: PhotoKind;
  onDone: (cut: Pick<PhotoRecord, "blob" | "ratio" | "color">) => void;
  onClose: () => void;
}) {
  const { kind, onDone, onClose } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const lens = useRef<HTMLCanvasElement>(null);
  const [source, setSource] = useState(props.source);
  const [quad, setQuad] = useState(() => startQuad(props.source, kind));
  const [held, setHeld] = useState<number | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const { width, height } = source;

  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  useEffect(() => {
    view.current?.getContext("2d")?.drawImage(source, 0, 0);
  }, [source]);

  // 손가락에 가려지는 모서리를 확대해 보여 준다
  useEffect(() => {
    const context = lens.current?.getContext("2d");
    if (held === null || !context) return;
    const size = Math.max(width, height) * 0.12;
    const p = quad[held];
    context.fillStyle = "#000";
    context.fillRect(0, 0, 220, 220);
    context.drawImage(source, p.x - size / 2, p.y - size / 2, size, size, 0, 0, 220, 220);
  }, [held, quad, source, width, height]);

  function moveCorner(i: number, to: Point) {
    setQuad((old) => {
      const next = [...old] as Quad;
      next[i] = { x: Math.max(0, Math.min(width, to.x)), y: Math.max(0, Math.min(height, to.y)) };
      return isUsableQuad(next, Math.max(width, height) * 0.02) ? next : old;
    });
  }

  function onPointerDown(e: PointerEvent<HTMLButtonElement>, i: number) {
    if (!e.isPrimary || e.button !== 0) return;
    const el = e.currentTarget;
    const box = view.current!.getBoundingClientRect();
    // 손가락이 모서리를 조금 빗나가 잡아도 모서리가 튀지 않게 한다
    const slip = {
      x: quad[i].x - ((e.clientX - box.left) / box.width) * width,
      y: quad[i].y - ((e.clientY - box.top) / box.height) * height,
    };
    el.setPointerCapture(e.pointerId);
    setHeld(i);
    const onMove = (ev: globalThis.PointerEvent) =>
      moveCorner(i, {
        x: ((ev.clientX - box.left) / box.width) * width + slip.x,
        y: ((ev.clientY - box.top) / box.height) * height + slip.y,
      });
    const onEnd = () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("lostpointercapture", onEnd);
      setHeld(null);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("lostpointercapture", onEnd);
  }

  function onKeyDown(e: KeyboardEvent, i: number) {
    const step = Math.max(width, height) * (e.shiftKey ? 0.02 : 0.004);
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!by) return;
    e.preventDefault();
    moveCorner(i, { x: quad[i].x + by[0], y: quad[i].y + by[1] });
  }

  async function save() {
    setState("busy");
    try {
      onDone(await cutPhoto(source, quad));
    } catch {
      setState("failed");
    }
  }

  const outline = quad.map((p) => `${p.x} ${p.y}`).join("L");
  return (
    <dialog ref={dialog} className="cropper" aria-labelledby="crop-title" onClose={onClose}>
      <h2 id="crop-title">{kind === "cover" ? "표지" : "책등"}의 네 모서리를 맞춰 주세요</h2>
      <div className="crop-area">
        <div className="crop-photo" style={{ "--ratio": width / height } as CSSProperties}>
          <canvas ref={view} width={width} height={height} />
          <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            <path className="crop-shade" fillRule="evenodd" d={`M0 0H${width}V${height}H0ZM${outline}Z`} />
            <path className="crop-line" d={`M${outline}Z`} />
          </svg>
          {quad.map((p, i) => (
            <button
              key={CORNERS[i]}
              type="button"
              className="crop-corner"
              aria-label={`${CORNERS[i]} 모서리, 화살표 키로 옮기기`}
              style={{ left: `${(p.x / width) * 100}%`, top: `${(p.y / height) * 100}%` }}
              onPointerDown={(e) => onPointerDown(e, i)}
              onKeyDown={(e) => onKeyDown(e, i)}
            />
          ))}
          {held !== null && (
            <div className="crop-lens" data-side={quad[held].x < width / 2 ? "right" : "left"}>
              <canvas ref={lens} width={220} height={220} />
            </div>
          )}
        </div>
      </div>
      {state === "failed" && <p role="alert">사진을 저장하지 못했어요. 다른 사진으로 다시 해 주세요.</p>}
      <div className="crop-actions">
        <button type="button" onClick={() => dialog.current?.close()}>
          취소
        </button>
        <button
          type="button"
          onClick={() => {
            const next = turnRight(source);
            setSource(next);
            setQuad(startQuad(next, kind));
          }}
        >
          돌리기
        </button>
        <button type="button" className="primary" disabled={state === "busy"} onClick={save}>
          {state === "busy" ? "펴는 중" : "이대로 쓰기"}
        </button>
      </div>
    </dialog>
  );
}
