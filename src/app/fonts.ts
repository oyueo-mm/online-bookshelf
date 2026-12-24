import { Black_Han_Sans, Gowun_Batang, Nanum_Myeongjo, Noto_Sans_KR, Song_Myung } from "next/font/google";

// 한글 글꼴은 수십 조각으로 나뉘어 있어 미리 받지 않고, 화면에 쓰인 글자 조각만 받는다.
const gothic = Noto_Sans_KR({ preload: false, variable: "--font-gothic" });
const myeongjo = Nanum_Myeongjo({ weight: "800", preload: false, variable: "--font-myeongjo" });
const batang = Gowun_Batang({ weight: "700", preload: false, variable: "--font-batang" });
const black = Black_Han_Sans({ weight: "400", preload: false, variable: "--font-black" });
const song = Song_Myung({ weight: "400", preload: false, variable: "--font-song" });

export const fontVariables = [gothic, myeongjo, batang, black, song].map((f) => f.variable).join(" ");
