// src/lib/barcode-reader.ts와 같은 판독기. Vite는 패키지 안의 wasm 주소를 ?url로 받아야 해서 따로 둔다.
import { getInstance, scanImageData, setModuleArgs, ZBarSymbolType } from "@undecaf/zbar-wasm";
import wasm from "@undecaf/zbar-wasm/dist/zbar.wasm?url";

export async function loadReader(): Promise<(image: ImageData) => Promise<string[]>> {
  setModuleArgs({ locateFile: () => new URL(wasm, document.baseURI).href });
  await getInstance();
  return async (image) =>
    (await scanImageData(image)).filter((s) => s.type === ZBarSymbolType.ZBAR_EAN13).map((s) => s.decode());
}
