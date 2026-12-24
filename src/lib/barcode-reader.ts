// 바코드 판독기. iOS Safari에는 내장 BarcodeDetector가 없어 모든 기기에서 같은 ZBar(wasm)를 쓴다.
// 초점이 흐린 화면에서 zxing-wasm보다 훨씬 잘 읽어서 골랐다. LGPL이라 고치지 않고 별도 파일로 불러온다.
export async function loadReader(): Promise<(image: ImageData) => Promise<string[]>> {
  const { getInstance, scanImageData, setModuleArgs, ZBarSymbolType } = await import("@undecaf/zbar-wasm");
  const wasm = new URL("@undecaf/zbar-wasm/dist/zbar.wasm", import.meta.url).href;
  setModuleArgs({ locateFile: () => wasm });
  await getInstance();
  return async (image) =>
    (await scanImageData(image)).filter((s) => s.type === ZBarSymbolType.ZBAR_EAN13).map((s) => s.decode());
}
