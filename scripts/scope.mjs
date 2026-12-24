// 변경 파일 목록으로 검사 범위를 정한다. 문서만 바뀌었으면 "docs", 그 밖에는 모두 "code".
// 목록이 비었거나 알 수 없으면(null) 안전하게 "code"로 본다.
const DOC = /^(docs\/.*|[^/]+\.md)$/;

export function scopeOf(files) {
  if (!files || files.length === 0) return "code";
  return files.every((f) => DOC.test(f)) ? "docs" : "code";
}
