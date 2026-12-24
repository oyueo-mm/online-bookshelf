let asked = false;

/** 기기의 저장 공간이 모자랄 때 브라우저가 책장과 사진을 알아서 지우지 않도록 한 번 부탁한다. */
export function askToKeep() {
  if (asked) return;
  asked = true;
  void navigator.storage?.persist?.().catch(() => false);
}
