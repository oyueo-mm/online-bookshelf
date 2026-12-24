import { createRoot } from "react-dom/client";
import "tailwindcss/preflight.css";
import "@/components/bookshelf.css";
import "@/components/photos.css";
import "@/components/collect.css";
import "@/components/room.css";
import "@/components/book-stand.css";
import "./scenes.css";
import { DEFAULT_ROOM } from "@/lib/room";
import { SCENES } from "./scenes";

const params = new URLSearchParams(location.search);
const narrow = params.has("narrow");
createRoot(document.getElementById("root")!).render(
  <div id="scene" data-wood={DEFAULT_ROOM.wood} data-narrow={narrow || undefined}>
    {SCENES[params.get("scene")!](narrow)}
  </div>,
);
