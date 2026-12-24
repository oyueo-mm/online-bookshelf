import type { NextRequest } from "next/server";
import { lookup, pickSource } from "@/lib/catalog/lookup";
import { QUERY_MAX } from "@/lib/catalog/types";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (!q || q.length > QUERY_MAX) return Response.json({ error: "찾을 말을 확인해 주세요" }, { status: 400 });
  try {
    return Response.json(await lookup(q, pickSource(process.env)));
  } catch (error) {
    console.error("책 정보 출처 오류", error);
    return Response.json({ error: "책 정보를 가져오지 못했어요" }, { status: 502 });
  }
}
