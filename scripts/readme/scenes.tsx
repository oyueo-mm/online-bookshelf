/* eslint-disable @next/next/no-img-element -- Next.js 밖에서 그리는 그림이다 */
// 리드미에 넣는 그림. 책은 서비스와 같은 컴포넌트로 그려서, 책 모습이 바뀌면 그림도 따라 바뀐다.
// data-layer가 붙은 것은 build.mjs가 따로 떼어 움직이게 한다.
import type { CSSProperties, ReactNode } from "react";
import { BookFace } from "@/components/book-face";
import { Cover, lookVars } from "@/components/cover";
import { ShelfProp } from "@/components/shelf-prop";
import { lookOf } from "@/lib/look";
import { sortSection } from "@/lib/arrange";
import { DEFAULT_ROOM, WOODS, type PropKind, type Wood } from "@/lib/room";
import { SAMPLE_SHELF } from "@/lib/sample";
import type { Book } from "@/lib/shelf";

/** 서비스 이름. 첫 그림에서 한 글자가 책 한 권이 된다. */
const NAME = "온라인 책장";

const all = Object.values(SAMPLE_SHELF.books);
const book = (title: string, patch: Partial<Book> = {}): Book => ({
  ...all.find((b) => b.title === title)!,
  own: "owned",
  reading: "unread",
  faceOut: false,
  ...patch,
});

type OnShelfProps = { book: Book; label?: string; [data: `data-${string}`]: string | number | undefined };

function OnShelf({ book, label, ...rest }: OnShelfProps) {
  return (
    <li data-book={book.id} data-own={book.own} data-reading={book.reading} {...rest}>
      <span className="book">
        <BookFace book={book} />
      </span>
      {label && <small>{label}</small>}
    </li>
  );
}

const NAME_COLORS = ["#2a48a5", "#2a48a5", "#2a48a5", "#c93c27", "#c93c27"];

function Hero(narrow: boolean) {
  const letters = [...NAME.replaceAll(" ", "")];
  const left = narrow
    ? ["데미안"]
    : ["월든", "변신", "진달래꽃", "메밀꽃 필 무렵", "데미안"];
  const right = narrow
    ? ["날개"]
    : ["자기만의 방", "구운몽", "이상한 나라의 앨리스"];
  let n = letters.length;
  const side = (title: string) => (
    <OnShelf key={title} book={book(title)} data-layer="drop" data-at={300 + n++ * 80} />
  );
  return (
    <div className="case bookcase">
      <ul className="row" data-fill={!narrow || undefined}>
        {left.map(side)}
        {letters.map((ch, i) => {
          const color = NAME_COLORS[i % NAME_COLORS.length];
          const look = {
            ...lookOf({ title: ch, author: "", pages: 900, color }),
            width: narrow ? 56 : 76,
            height: 182,
            size: narrow ? 45 : 62,
          };
          return (
            <li key={i} data-layer="drop" data-at={100 + i * 80}>
              <span className="book">
                <span className="spine letter" data-style="rules" style={lookVars({ ...look, accent: "#f3cf7a", face: "black" })}>
                  <span className="spine-title">{ch}</span>
                </span>
              </span>
            </li>
          );
        })}
        {right.map(side)}
        {!narrow && <ShelfProp kind="plant" room={DEFAULT_ROOM} sectionId="hero" />}
      </ul>
    </div>
  );
}

function Heading(text: string, titles: string[]) {
  return function HeadingScene(narrow: boolean) {
    return (
      <div className="heading">
        <strong>{text}</strong>
        <span className="stack">
          {(narrow ? titles.slice(0, 4) : titles).map((t) => (
            <BookFace key={t} book={book(t)} />
          ))}
        </span>
      </div>
    );
  };
}

const Phone = ({ children }: { children: ReactNode }) => <div className="phone">{children}</div>;
// build.mjs가 실제 서비스를 찍어 이 주소로 돌려준다
const shot = (name: string) => `/shots/${name}.png`;

function Screens(narrow: boolean) {
  const names = ["shelf", "book", "add"];
  return (
    <div className="case bookcase">
      <div className="standing">
        <BookFace book={book("모비 딕")} />
        {!narrow && <BookFace book={book("탁류")} />}
        {narrow ? (
          <Phone>
            {names.map((n, i) => (
              <img key={n} src={shot(n)} alt="" data-layer="cycle" data-at={i} data-of={names.length} />
            ))}
          </Phone>
        ) : (
          ["book", "shelf", "add"].map((n) => (
            <Phone key={n}>
              <img src={shot(n)} alt="" />
            </Phone>
          ))
        )}
        {!narrow && <BookFace book={book("프랑켄슈타인")} />}
        <BookFace book={book("종의 기원")} />
      </div>
    </div>
  );
}

function Spine() {
  const made = book("죄와 벌", { pages: 900 });
  const thin = ["변신", "월든", "카라마조프가의 형제들"].map((t) => book(t));
  return (
    <div className="case bookcase"><div className="spines">
      <dl>
        <div><dt>제목</dt><dd>{made.title}</dd></div>
        <div><dt>저자</dt><dd>{made.author}</dd></div>
        <div><dt>쪽수</dt><dd>{made.pages}쪽</dd></div>
        <div><dt>대표 색</dt><dd><i style={{ background: made.color! }} />빨강</dd></div>
      </dl>
      <svg className="arrow" viewBox="0 0 40 24" aria-hidden="true"><path d="M2 12H36M27 3l9 9-9 9" /></svg>
      <div className="made">
        <BookFace book={made} />
        <Cover book={made} look={lookOf(made)} />
      </div>
      <div className="thick">
        {thin.map((b) => (
          <figure key={b.id}>
            <BookFace book={b} />
            <figcaption>{b.pages!.toLocaleString("ko")}쪽</figcaption>
          </figure>
        ))}
      </div>
    </div></div>
  );
}

const Card = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => (
  <div className="card">
    <strong>{title}</strong>
    <p>{text}</p>
    {children}
  </div>
);

function FaceOut() {
  const star = book("이상한 나라의 앨리스");
  const before = ["데미안", "자기만의 방"].map((t) => book(t));
  const after = ["월든", "구운몽"].map((t) => book(t));
  // 표지는 책등보다 넓다. 책등일 때는 오른쪽 책들이 그만큼 당겨져 있다
  const pull = lookOf(star).width - 126;
  return (
    <Card title="표지 세우기" text="아끼는 책은 표지가 보이게 돌려 놓아요">
      <ul className="row">
        {before.map((b) => <OnShelf key={b.id} book={b} />)}
        <li className="turning">
          <span data-layer="first"><BookFace book={star} /></span>
          <span data-layer="last"><BookFace book={{ ...star, faceOut: true }} /></span>
        </li>
        {after.map((b) => <OnShelf key={b.id} book={b} data-layer="shift" data-dx={pull} />)}
      </ul>
    </Card>
  );
}

function ByColor() {
  const titles = ["구운몽", "월든", "데미안", "무정", "님의 침묵", "진달래꽃", "메밀꽃 필 무렵", "봄봄", "모비 딕"];
  const mixed = titles.map((t) => book(t));
  const shelf = {
    books: Object.fromEntries(mixed.map((b) => [b.id, b])),
    sections: [{ id: "s", name: "", bookIds: mixed.map((b) => b.id) }],
  };
  const sorted = sortSection(shelf, "s", "color", lookOf).sections[0].bookIds.map((id) => shelf.books[id]);
  const left = (list: Book[], b: Book) => list.slice(0, list.indexOf(b)).reduce((x, o) => x + lookOf(o).width, 0);
  return (
    <Card title="색깔순 정리" text="한 번 누르면 칸 안의 책이 색깔대로 늘어서요">
      <ul className="row">
        {sorted.map((b) => <OnShelf key={b.id} book={b} data-layer="shift" data-dx={left(mixed, b) - left(sorted, b)} />)}
      </ul>
    </Card>
  );
}

function Status() {
  const items: [string, Book][] = [
    ["읽음", book("월든", { reading: "read" })],
    ["읽는 중", book("열하일기", { reading: "reading" })],
    ["안 읽음", book("상록수")],
    ["찜", book("안나 카레니나", { own: "wish" })],
  ];
  return (
    <Card title="읽은 책, 읽을 책, 갖고 싶은 책" text="책갈피와 금색 점, 점선으로 구분돼요">
      <ul className="row labeled">
        {items.map(([name, b]) => (
          <OnShelf key={name} book={b} label={name} />
        ))}
      </ul>
    </Card>
  );
}

const AddMany = () => (
  <Card title="이어서 담기" text="검색 화면을 닫지 않고 여러 권을 담아요">
    <div className="crop"><img src={shot("found")} alt="" /></div>
  </Card>
);

function Woods() {
  const shelves: Record<Wood, [string[], PropKind]> = {
    birch: [["데미안", "월든"], "cat"],
    walnut: [["구운몽", "자기만의 방", "변신"], "plant"],
    white: [["모비 딕", "진달래꽃"], "globe"],
    green: [["봄봄", "무정", "날개"], "lamp"],
  };
  return (
    <div className="woods-row">
      {(Object.keys(WOODS) as Wood[]).map((wood) => {
        const [titles, prop] = shelves[wood];
        return (
          <div key={wood} data-wood={wood}><div className="case bookcase">
            <ul className="row" data-fill>
              {titles.map((t) => <OnShelf key={t} book={book(t)} />)}
              <ShelfProp kind={prop} room={DEFAULT_ROOM} sectionId={wood} />
            </ul>
            <b>{WOODS[wood]}</b>
          </div></div>
        );
      })}
    </div>
  );
}

const TURNS = 14;

/** 서비스에서 책을 누르면 나오는 입체 책. 각도마다 한 장씩 겹쳐 두면 build.mjs가 차례로 넘긴다. */
function Out() {
  const star = book("이상한 나라의 앨리스");
  return (
    <div className="case bookcase">
      <div className="out">
        <div className="turns">
          {Array.from({ length: TURNS }, (_, i) => {
            const t = i / (TURNS - 1);
            const angle = 82 - 58 * (1 - (1 - t) ** 3);
            return (
              <span key={i} className="turn" data-layer="turn" data-at={i} data-of={TURNS}>
                <span className="book-stand" style={{ "--cover-ratio": 2 / 3 } as CSSProperties}>
                  <span className="book-solid" style={{ animation: "none", transform: `rotateY(${angle}deg)` }}>
                    <BookFace book={{ ...star, faceOut: true }} />
                    <BookFace book={star} />
                  </span>
                </span>
              </span>
            );
          })}
        </div>
        <div className="note">
          <q>{star.note}</q>
          <p>{star.title}</p>
          <small>{star.author} · {star.pages}쪽</small>
        </div>
      </div>
    </div>
  );
}

const Find = () => (
  <Card title="골라 보기" text="읽는 중인 책이나 찜한 책만 또렷하게 남겨요">
    <div className="crop"><img src={shot("find")} alt="" /></div>
  </Card>
);

const Picture = () => (
  <Card title="이미지로 저장" text="책장 전체나 한 칸을 그림 한 장으로 보내요">
    <div className="crop prints">
      <img src={shot("image-all")} alt="" />
      <img src={shot("image-one")} alt="" />
    </div>
  </Card>
);

const Button = () => <span className="open">책장 열어 보기</span>;

export const SCENES: Record<string, (narrow: boolean) => ReactNode> = {
  hero: Hero,
  button: Button,
  screens: Screens,
  "h-spine": Heading("책등은 저절로 생겨요", ["무정", "봄봄", "날개", "인간문제", "님의 침묵"]),
  spine: Spine,
  "h-shelf": Heading("꽂고, 세우고, 정리하고", ["구운몽", "월든", "데미안", "메밀꽃 필 무렵", "모비 딕"]),
  "card-find": Find,
  "card-image": Picture,
  "h-out": Heading("한 권씩 꺼내 보면", ["오만과 편견", "변신", "하늘과 바람과 별과 시", "님의 침묵", "종의 기원"]),
  out: Out,
  woods: Woods,
  "card-face": FaceOut,
  "card-color": ByColor,
  "card-status": Status,
  "card-add": AddMany,
  "h-next": Heading("다음에 꽂을 것", ["진달래꽃", "자기만의 방", "상록수", "홍길동전", "변신"]),
  "h-run": Heading("직접 띄워 보기", ["열하일기", "운수 좋은 날", "종의 기원", "제인 에어", "데미안"]),
};
