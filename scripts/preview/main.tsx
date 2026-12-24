import { createRoot } from "react-dom/client";
import { Bookshelf } from "@/components/bookshelf";
import "tailwindcss/preflight.css";
import "@/components/bookshelf.css";
import "@/components/photos.css";
import "@/components/collect.css";
import "@/components/room.css";
import "@/components/find.css";
import "@/components/book-stand.css";
import "@/components/image-dialog.css";
import "@/components/backup.css";

createRoot(document.getElementById("root")!).render(<Bookshelf />);
