// 배포한 주소에서만 하는 일: 인터넷 없이 열기, 저장한 책장 지키기
import "../preview/main";

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // 등록하지 못해도 인터넷이 있으면 그대로 쓸 수 있다
    });
  });
}

// 앱으로 추가해 쓰면, 저장 공간이 모자랄 때 브라우저가 책장과 사진을 먼저 지우지 않도록 부탁한다
if (matchMedia("(display-mode: standalone)").matches) void navigator.storage?.persist?.();
