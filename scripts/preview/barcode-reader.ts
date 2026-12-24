// 미리보기 파일에는 판독기(약 1MB)를 넣지 않는다.
export async function loadReader(): Promise<never> {
  throw new DOMException("미리보기에서는 바코드를 읽지 않는다", "NotFoundError");
}
