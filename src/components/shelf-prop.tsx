import { useLayoutEffect, useRef, type ReactNode } from "react";
import { changeRoom, nextProp, PROPS, type PropKind, type Room } from "@/lib/room";

/** 크기는 책과 같은 단위다(선반 한 단 = 200). */
const ART: Record<PropKind, { w: number; h: number; art: ReactNode }> = {
  plant: {
    w: 78,
    h: 122,
    art: (
      <>
        <g fill="none" stroke="#3d6b45" strokeWidth="2.4" strokeLinecap="round">
          <path d="M39 84C38 62 40 40 37 20M39 82C33 66 24 56 14 50M39 82c5-18 14-28 25-33M39 84c-7-9-17-12-28-10M39 84c8-9 17-11 27-9" />
        </g>
        <g fill="#4f8a58">
          <path d="M37 2c9 9 10 22 1 33-10-10-10-24-1-33Z" />
          <path d="M3 41c13-3 23 3 27 15-13 3-23-3-27-15Z" />
          <path d="M76 38c-13-2-23 5-26 17 13 3 23-4 26-17Z" />
        </g>
        <g fill="#6fa671">
          <path d="M1 72c9-8 21-7 29 2-9 8-21 7-29-2Z" />
          <path d="M77 73c-9-8-21-7-29 2 9 8 21 6 29-2Z" />
          <path d="M37 2c3 11 3 22 1 33-10-10-10-24-1-33Z" />
        </g>
        <path d="M19 84h40l-5 38H24Z" fill="#c4643f" />
        <path d="M47 84h12l-5 38h-9Z" fill="#a44e2e" />
        <path d="M16 80h46v11H16Z" fill="#d97b53" />
        <path d="M50 80h12v11H49Z" fill="#b95d39" />
      </>
    ),
  },
  cat: {
    w: 104,
    h: 60,
    art: (
      <>
        <path d="M12 60C3 44 14 21 40 17c30-5 58 8 60 30 1 8-3 13-10 13Z" fill="#d98b4a" />
        <path d="M46 16c5 5 6 11 4 17M60 17c4 6 5 12 3 18M74 22c3 5 3 10 1 15" fill="none" stroke="#b26a30" strokeWidth="4" strokeLinecap="round" />
        <path d="M96 44c10 10 2 16-12 16H44c-6 0-6-8 0-8h34c8 0 12-2 18-8Z" fill="#c67a3c" />
        <path d="M5 23 9 6l13 9h10L45 6l3 17c5 17-6 29-21 29S0 40 5 23Z" fill="#e39a59" />
        <path d="m11 11 2 8 6-4ZM43 11l-2 8-6-4Z" fill="#b8605a" />
        <path d="M13 31c3 3 7 3 10 0M31 31c3 3 7 3 10 0M24 38l3 2 3-2M27 40v2" fill="none" stroke="#4a2a14" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M22 15v7M27 14v8M32 15v7" stroke="#b26a30" strokeWidth="2.6" strokeLinecap="round" />
      </>
    ),
  },
  globe: {
    w: 82,
    h: 112,
    art: (
      <>
        <path d="M60 9a43 43 0 0 1-38 77" fill="none" stroke="#a9813c" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="39" cy="45" r="34" fill="#5f9bb5" />
        <path d="M19 25c9-9 20-12 27-9 1 7-8 7-9 13-1 7 5 7 2 13-5 6-9-1-14 1-6 2-9-3-12-6 0-5 3-9 6-12ZM45 47c8-4 17-2 22 3-2 8-7 15-13 19-5-3-3-9-7-12-3-3-5-7-2-10ZM17 58c6-2 11 2 11 8l-3 8c-6-4-10-9-12-15Z" fill="#e3cf97" />
        <path d="M39 11a34 34 0 0 1 0 68c17-13 22-49 0-68Z" fill="#16303e" opacity=".2" />
        <path d="M37 84h6v16h-6Z" fill="#a9813c" />
        <path d="M17 112c0-9 9-13 23-13s23 4 23 13Z" fill="#6b4426" />
      </>
    ),
  },
  lamp: {
    w: 80,
    h: 132,
    art: (
      <>
        <defs>
          <radialGradient id="lamp-glow">
            <stop stopColor="#ffd873" stopOpacity=".6" />
            <stop offset="1" stopColor="#ffd873" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="40" cy="58" rx="66" ry="68" fill="url(#lamp-glow)" />
        <path d="M37 50h6v74h-6Z" fill="#8c7238" />
        <path d="M24 2h32l14 50H10Z" fill="#efe3c8" />
        <path d="M46 2h10l14 50H52Z" fill="#d3c19b" />
        <path d="M18 132c0-7 8-10 22-10s22 3 22 10Z" fill="#735c2b" />
        <path d="M58 54v14" stroke="#8c7238" strokeWidth="1.6" />
        <circle cx="58" cy="70" r="2.6" fill="#8c7238" />
      </>
    ),
  },
  mug: {
    w: 56,
    h: 72,
    art: (
      <>
        <path d="M17 24c-5-6 5-9 0-17M29 24c-5-6 5-9 0-17" fill="none" stroke="#9a9a96" strokeWidth="2.4" strokeLinecap="round" opacity=".6" />
        <path d="M42 40c16-4 16 21-2 20" fill="none" stroke="#2f4f6f" strokeWidth="5" />
        <path d="M4 30h40v32c0 6-4 10-10 10H14C8 72 4 68 4 62Z" fill="#3e658c" />
        <path d="M34 30h10v32c0 6-4 10-10 10Z" fill="#2f4f6f" />
        <path d="M4 42h40v6H4Z" fill="#f0e2c4" />
      </>
    ),
  },
};

/** 그림에 옮겨 그릴 소품. 화면에는 보이지 않는다. */
export const PropArt = ({ kind }: { kind: PropKind }) => (
  <svg className="prop-art" viewBox={`0 0 ${ART[kind].w} ${ART[kind].h}`} aria-hidden="true">
    {ART[kind].art}
  </svg>
);

/** 칸의 마지막 단에 자리가 남을 때만 보이는 소품. 누르면 다른 것으로 바뀐다. */
export function ShelfProp({ kind, room, sectionId }: { kind: PropKind; room: Room; sectionId: string }) {
  const ref = useRef<HTMLLIElement>(null);
  // 책을 옮기고 담을 때마다 자리가 달라지므로 그릴 때마다 다시 잰다
  useLayoutEffect(() => {
    const el = ref.current!;
    const row = el.parentElement!;
    const fit = () => {
      const last = [...row.querySelectorAll<HTMLElement>("[data-book]")].at(-1);
      const end = last ? last.offsetLeft + last.offsetWidth : 0;
      el.style.visibility = el.offsetLeft - end >= 8 ? "" : "hidden";
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(row);
    return () => watch.disconnect();
  });

  const { w, h, art } = ART[kind];
  return (
    <li ref={ref} className="prop">
      <button
        type="button"
        aria-label={`${PROPS[kind]}, 다른 소품으로 바꾸기`}
        onClick={() => changeRoom({ props: { ...room.props, [sectionId]: nextProp(kind) } })}
      >
        <svg key={kind} viewBox={`0 0 ${w} ${h}`} style={{ width: `calc(${w} * var(--u))` }} aria-hidden="true">
          {art}
        </svg>
      </button>
    </li>
  );
}
