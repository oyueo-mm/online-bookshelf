import { useEffect, useState, useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt: () => Promise<unknown> };

/** 아이폰과 아이패드의 브라우저. 홈 화면에서 연 앱이면 standalone이 참이다. */
const inIosBrowser = () =>
  navigator.maxTouchPoints > 0 && (navigator as Navigator & { standalone?: boolean }).standalone === false;
const never = () => () => {};

/**
 * 추가 단추는 브라우저가 앱처럼 추가할 수 있다고 알려 줄 때만 보인다(안드로이드와 데스크톱의 크롬 계열).
 * 아이폰은 그 알림이 없고, 사파리는 오래 열지 않은 사이트의 저장 내용을 지울 수 있어 방법을 글로 알려 준다.
 */
export function InstallButton() {
  const [offer, setOffer] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const onOffer = (e: Event) => {
      e.preventDefault();
      setOffer(e as InstallEvent);
    };
    const onDone = () => setOffer(null);
    window.addEventListener("beforeinstallprompt", onOffer);
    window.addEventListener("appinstalled", onDone);
    return () => {
      window.removeEventListener("beforeinstallprompt", onOffer);
      window.removeEventListener("appinstalled", onDone);
    };
  }, []);
  const ios = useSyncExternalStore(never, inIosBrowser, () => false);
  if (ios) {
    return (
      <p>
        사파리는 한동안 열지 않은 책장을 지울 수 있어요. 공유 단추의 ‘홈 화면에 추가’로 만든 앱에서 쓰면 더 안전해요. 지금 책장은 백업
        파일로 받아 그 앱에서 불러오세요.
      </p>
    );
  }
  if (!offer) return null;
  return (
    <button
      type="button"
      className="quiet"
      onClick={() => {
        void offer.prompt();
        setOffer(null);
      }}
    >
      홈 화면에 추가
    </button>
  );
}
