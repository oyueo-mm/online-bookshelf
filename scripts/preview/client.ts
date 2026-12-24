// 미리보기는 서버가 없는 파일 하나라, 예시 자료를 화면에서 바로 찾는다.
import { lookup } from "@/lib/catalog/lookup";
import { sampleSource } from "@/lib/catalog/sample-source";

export const findBooks = (query: string) => lookup(query, sampleSource);
