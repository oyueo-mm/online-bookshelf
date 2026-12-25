"use client";

import { useEffect } from "react";
import { findArt } from "./art";
import { faceOf, photosReady, saveFace, sweepFaces } from "./photos";
import type { Book, Shelf } from "./shelf";

const TOGETHER = 3;
const RETRY_MS = 30 * 24 * 60 * 60 * 1000;
/** 제목이나 번호를 고치면 다른 책일 수 있어 다시 찾는다. */
const signOf = (b: Book) => `${b.isbn ?? ""}|${b.title}|${b.author}`;

const tried = new Set<string>();
const queue: Book[] = [];
let working = 0;
let swept = false;

async function work() {
  if (working >= TOGETHER) return;
  working++;
  for (let book = queue.shift(); book; book = queue.shift()) {
    try {
      const { sure, ...art } = await findArt(book);
      // 못 받은 것이 있으면 다음에 열 때 다시 찾도록 때를 비워 둔다
      if (sure || art.cover || art.spine) await saveFace({ bookId: book.id, sign: signOf(book), at: sure ? Date.now() : 0, ...art });
    } catch {
      // 그림으로 그린 표지를 그대로 쓴다
    }
  }
  working--;
}

/** 책장에 있는 책의 실제 표지와 책등을 하나씩 찾아 이 브라우저에 둔다. 보이는 순서대로 찾는다. */
export function useArt(shelf: Shelf) {
  useEffect(() => {
    let stopped = false;
    void photosReady().then(() => {
      if (stopped) return;
      if (!swept) {
        swept = true;
        sweepFaces((id) => Object.hasOwn(shelf.books, id));
      }
      for (const book of shelf.sections.flatMap((s) => s.bookIds.map((id) => shelf.books[id]))) {
        const sign = signOf(book);
        const face = faceOf(book.id);
        const full = face?.cover && face.spine;
        if (tried.has(`${book.id}|${sign}`) || (face?.sign === sign && (full || Date.now() - face.at < RETRY_MS))) continue;
        tried.add(`${book.id}|${sign}`);
        queue.push(book);
      }
      for (let i = 0; i < TOGETHER; i++) void work();
    });
    return () => {
      stopped = true;
    };
  }, [shelf]);
}
