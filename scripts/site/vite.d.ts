declare module "*.wasm?url" {
  const url: string;
  export default url;
}

interface ImportMetaEnv {
  readonly VITE_BOOK_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
