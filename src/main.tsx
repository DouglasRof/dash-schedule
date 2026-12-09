import React from "react";
import ReactDOM from "react-dom/client";
import App from "@/app/App";
import FloatingApp from "@/app/FloatingApp";
import { applyCachedTheme } from "@/hooks/useTheme";
import { windowLabel } from "@/services/desktop";
import "@/styles/global.css";

// O mesmo frontend serve as duas janelas; o rótulo da janela decide qual tela mostrar.
applyCachedTheme();

const isFloating = windowLabel() === "floating";
// A janela flutuante é transparente: a ilha e o painel desenham o próprio fundo
if (isFloating) document.documentElement.classList.add("floating");

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>{isFloating ? <FloatingApp /> : <App />}</React.StrictMode>,
);
