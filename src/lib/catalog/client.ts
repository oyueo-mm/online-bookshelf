import { askBooks } from "./ask";

export const findBooks = (query: string, page?: number, signal?: AbortSignal) => askBooks("", query, page, signal);
