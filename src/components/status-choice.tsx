import { OWN, READING, type Status } from "@/lib/collect";

/** "찜, 읽음"처럼 읽는다. 기본값인 소장·안 읽음도 상태를 바꿨을 때는 말한다. */
export const statusText = ({ own, reading }: Partial<Status>) =>
  [own && OWN[own], reading && READING[reading]].filter(Boolean).join(", ");

function Choice<T extends string>(props: {
  label: string;
  names: Record<T, string>;
  value: T | null;
  disabled?: boolean;
  onPick: (value: T) => void;
}) {
  return (
    <div className="choice" role="group" aria-label={props.label}>
      {(Object.keys(props.names) as T[]).map((key) => (
        <button key={key} type="button" aria-pressed={props.value === key} disabled={props.disabled} onClick={() => props.onPick(key)}>
          {props.names[key]}
        </button>
      ))}
    </div>
  );
}

/** 소장 여부와 읽기 상태. 여러 권의 값이 서로 다르면 null을 넘겨 아무것도 누르지 않은 모습으로 둔다. */
export function StatusChoice({ value, disabled, onChange }: {
  value: { [K in keyof Status]: Status[K] | null };
  disabled?: boolean;
  onChange: (patch: Partial<Status>) => void;
}) {
  return (
    <div className="status-choice">
      <Choice label="소장 여부" names={OWN} value={value.own} disabled={disabled} onPick={(own) => onChange({ own })} />
      <Choice label="읽기 상태" names={READING} value={value.reading} disabled={disabled} onPick={(reading) => onChange({ reading })} />
    </div>
  );
}
