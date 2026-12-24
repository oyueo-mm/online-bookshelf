import { useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<unknown> };

/** 브라우저가 앱처럼 추가할 수 있다고 알려 줄 때만 보인다(안드로이드와 데스크톱의 크롬 계열). */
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
