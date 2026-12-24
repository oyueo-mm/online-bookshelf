"use client";

import { dominantColor, flatten, quadSize, type Quad } from "./photo-math";
import type { PhotoRecord } from "./photos";

const SOURCE_MAX = 1800;
const SAVE_MAX = 1000;

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.imageSmoothingQuality = "high";
  return { canvas, context };
}

/** 사진 파일을 다루기 좋은 크기로 연다. 찍은 방향은 브라우저가 맞춰 준다. */
export async function openPhoto(file: File): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, SOURCE_MAX / Math.max(image.naturalWidth, image.naturalHeight));
    const { canvas, context } = canvasOf(image.naturalWidth * scale, image.naturalHeight * scale);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function turnRight(source: HTMLCanvasElement): HTMLCanvasElement {
  const { canvas, context } = canvasOf(source.height, source.width);
  context.translate(canvas.width, 0);
  context.rotate(Math.PI / 2);
  context.drawImage(source, 0, 0);
  return canvas;
}

/** 모서리에 맞춰 펴고 다시 그려 저장한다. 다시 그리므로 원본의 위치 정보(EXIF)는 남지 않는다. */
export async function cutPhoto(
  source: HTMLCanvasElement,
  quad: Quad,
): Promise<Pick<PhotoRecord, "blob" | "ratio" | "color">> {
  const pixels = source.getContext("2d")!.getImageData(0, 0, source.width, source.height);
  const flat = flatten(pixels, quad);
  const full = canvasOf(flat.width, flat.height);
  const image = full.context.createImageData(flat.width, flat.height);
  image.data.set(flat.data);
  full.context.putImageData(image, 0, 0);

  const scale = Math.min(1, SAVE_MAX / Math.max(flat.width, flat.height));
  const saved = canvasOf(flat.width * scale, flat.height * scale);
  saved.context.drawImage(full.canvas, 0, 0, saved.canvas.width, saved.canvas.height);
  const tiny = canvasOf(32, 48);
  tiny.context.drawImage(saved.canvas, 0, 0, 32, 48);

  const blob = await new Promise<Blob>((resolve, reject) =>
    saved.canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", 0.86),
  );
  const { width, height } = quadSize(quad);
  return { blob, ratio: width / height, color: dominantColor(tiny.context.getImageData(0, 0, 32, 48).data) };
}
