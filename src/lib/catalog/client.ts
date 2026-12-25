import { askBooks } from "./ask";
import type { SearchOptions } from "./types";

export const findBooks = (query: string, page?: number, options?: SearchOptions) => askBooks("", query, page, options?.signal);
