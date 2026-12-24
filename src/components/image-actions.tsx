/** 만든 그림을 저장하거나, 기기가 할 수 있으면 바로 보낸다. */
export function ImageActions({ url, file }: { url?: string; file?: File }) {
  const canShare = file !== undefined && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  return (
    <div className="image-actions">
      {canShare && (
        <button
          type="button"
          className="secondary"
          // 보내기를 그만두어도 오류로 알리지 않는다
          onClick={() => void navigator.share({ files: [file] }).catch(() => {})}
        >
          보내기
        </button>
      )}
      <a className="primary" aria-disabled={!url} href={url} download={file?.name}>
        저장
      </a>
    </div>
  );
}
