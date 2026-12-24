import { createRoot } from "react-dom/client";
import { Bookshelf } from "@/components/bookshelf";
import "tailwindcss/preflight.css";
import "@/components/bookshelf.css";

createRoot(document.getElementById("root")!).render(<Bookshelf />);
