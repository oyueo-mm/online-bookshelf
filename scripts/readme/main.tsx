import { createRoot } from "react-dom/client";
import "tailwindcss/preflight.css";
import "@/components/bookshelf.css";
import "@/components/photos.css";
import "@/components/collect.css";
import "./scenes.css";
import { SCENES } from "./scenes";

const params = new URLSearchParams(location.search);
const narrow = params.has("narrow");
createRoot(document.getElementById("root")!).render(
  <div id="scene" data-narrow={narrow || undefined}>
    {SCENES[params.get("scene")!](narrow)}
  </div>,
);
