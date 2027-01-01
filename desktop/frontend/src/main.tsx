import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/themes.css";
import "./styles/layout.css";
import "./styles/chat.css";
import "./styles/wallpaper.css";
import "./styles/poll.css";
import "./styles/media.css";
import "./styles/drawer.css";
import "./styles/gallery.css";
import "./styles/overlays.css";
import "./styles/controls.css";
import "./styles/lightbox.css";
import "./styles/chrome.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
