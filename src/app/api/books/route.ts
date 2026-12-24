import type { NextRequest } from "next/server";
import { lookup, pickSource } from "@/lib/catalog/lookup";
import { PAGE_MAX, QUERY_MAX } from "@/lib/catalog/types";

/** 다른 주소에서 도는 우리 책장. 여기 없는 사이트의 화면에서는 이 서버의 답을 읽을 수 없다. */
const SITES = ["https://oyueo-mm.github.io"];

export async function GET(request: NextRequest) {
  const origin = request.headers.get("origin");
  const headers = new Headers({ Vary: "Origin", "Cache-Control": "no-store" });
  if (origin && SITES.includes(origin)) headers.set("Access-Control-Allow-Origin", origin);
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });

  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const page = Number(request.nextUrl.searchParams.get("page") ?? 1);
  if (!q || q.length > QUERY_MAX || !Number.isInteger(page) || page < 1 || page > PAGE_MAX)
    return reply({ error: "찾을 말을 확인해 주세요" }, 400);
  try {
    return reply(await lookup(q, pickSource(process.env), page));
  } catch (error) {
    // 요청 주소에 인증키가 들어가는 출처가 있어 오류 전체를 남기지 않는다
    console.error("책 정보 출처 오류", error instanceof Error ? error.message : "");
    return reply({ error: "책 정보를 가져오지 못했어요" }, 502);
  }
}
