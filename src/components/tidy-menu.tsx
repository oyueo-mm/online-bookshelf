import { ORDERS, type Order } from "@/lib/arrange";

/** 고르면 바로 정리하는 칸 메뉴. 휴대폰의 기본 고르기 화면을 그대로 쓴다. */
export function TidyMenu(props: {
  name: string;
  canSort: boolean;
  canUp: boolean;
  canDown: boolean;
  onSort: (order: Order) => void;
  onMove: (by: -1 | 1) => void;
}) {
  const { name, canSort, canUp, canDown } = props;
  if (!canSort && !canUp && !canDown) return null;
  return (
    <span className="tidy">
      <select
        aria-label={`${name}, 칸 정리`}
        value=""
        onChange={(e) => {
          const { value } = e.target;
          if (value === "up" || value === "down") props.onMove(value === "up" ? -1 : 1);
          else props.onSort(value as Order);
        }}
      >
        <option value="" disabled hidden>
          정리
        </option>
        {canSort && (
          <optgroup label="책 순서">
            {Object.entries(ORDERS).map(([order, text]) => (
              <option key={order} value={order}>
                {text}
              </option>
            ))}
          </optgroup>
        )}
        {(canUp || canDown) && (
          <optgroup label="칸 위치">
            {canUp && <option value="up">위로 옮기기</option>}
            {canDown && <option value="down">아래로 옮기기</option>}
          </optgroup>
        )}
      </select>
    </span>
  );
}
