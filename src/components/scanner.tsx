"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { loadReader } from "@/lib/barcode-reader";
import { createScanGate } from "@/lib/scan";

const EVERY_MS = 120;
/** 판독에 쓸 그림의 최대 너비. 크면 느리고 작으면 멀리 있는 바코드를 놓친다 */
const READ_WIDTH = 960;

type State = "starting" | "on" | "blocked" | "missing" | "failed";
const PROBLEM = {
  blocked: "카메라를 쓸 수 없어요. 브라우저 설정에서 이 사이트의 카메라를 허용해 주세요.",
  missing: "이 기기나 브라우저에서는 카메라를 쓸 수 없어요.",
  failed: "카메라가 멈췄어요.",
};

/** note는 카메라에서 눈을 떼지 않고 볼 수 있게 화면 위에 겹쳐 보여 준다. */
export function Scanner({ note, onScan }: { note: string | null; onScan: (isbn: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<State>("starting");
  const [attempt, setAttempt] = useState(0);
  const [torch, setTorch] = useState<{ track: MediaStreamTrack; on: boolean } | null>(null);
  const report = useEffectEvent(onScan);

  useEffect(() => {
    let live = true;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) return setState("missing");
      const got = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      // 허락을 기다리는 사이에 화면을 닫았으면 카메라를 바로 끈다
      if (!live) return got.getTracks().forEach((t) => t.stop());
      stream = got;
      // 다른 앱이 카메라를 가져가거나 화면이 잠기면 끊길 수 있다
      const track = stream.getVideoTracks()[0];
      track.addEventListener("ended", () => live && setState("failed"));
      // 손전등을 켤 수 있는지는 안드로이드 크롬 같은 일부 브라우저만 알려 준다
      const can = track.getCapabilities?.() as { torch?: boolean } | undefined;
      setTorch(can?.torch ? { track, on: false } : null);
      const el = video.current!;
      el.srcObject = stream;
      const [read] = await Promise.all([loadReader(), el.play()]);
      if (!live) return;
      setState("on");

      const gate = createScanGate();
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      const look = async () => {
        if (el.videoWidth && !document.hidden) {
          const scale = Math.min(1, READ_WIDTH / el.videoWidth);
          canvas.width = Math.round(el.videoWidth * scale);
          canvas.height = Math.round(el.videoHeight * scale);
          ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
          try {
            const codes = await read(ctx.getImageData(0, 0, canvas.width, canvas.height));
            if (!live) return;
            gate(codes, performance.now()).forEach((isbn) => report(isbn));
          } catch {
            // 한 장을 못 읽어도 다음 장에서 이어 간다
          }
        }
        if (live) timer = setTimeout(look, EVERY_MS);
      };
      void look();
    }

    start().catch((error: unknown) => {
      if (!live) return;
      stream?.getTracks().forEach((t) => t.stop());
      const name = error instanceof Error ? error.name : "";
      setState(name === "NotAllowedError" ? "blocked" : name === "NotFoundError" ? "missing" : "failed");
    });
    return () => {
      live = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [attempt]);

  const problem = state === "starting" || state === "on" ? null : PROBLEM[state];
  return (
    <div className="scanner" data-state={state}>
      <video ref={video} playsInline muted aria-label="바코드를 비추는 카메라 화면" />
      {problem ? (
        <div className="scanner-problem">
          <p>{problem}</p>
          {state !== "missing" && (
            <button
              type="button"
              onClick={() => {
                setState("starting");
                setAttempt((n) => n + 1);
              }}
            >
              다시 켜기
            </button>
          )}
        </div>
      ) : (
        <p className="scanner-hint" role="status">{state === "on" ? note ?? "책 뒷면 바코드를 비춰 주세요" : "카메라를 켜는 중"}</p>
      )}
      {state === "on" && torch && (
        <button
          type="button"
          className="scanner-torch"
          aria-pressed={torch.on}
          onClick={async () => {
            const on = !torch.on;
            try {
              await torch.track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
              setTorch({ ...torch, on });
            } catch {
              setTorch(null);
            }
          }}
        >
          손전등
        </button>
      )}
    </div>
  );
}
