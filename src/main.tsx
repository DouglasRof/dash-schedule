import React from "react";
import ReactDOM from "react-dom/client";
import App from "@/app/App";
import FloatingApp from "@/app/FloatingApp";
import { windowLabel } from "@/services/desktop";
import "@/styles/global.css";

// O mesmo frontend serve as duas janelas; o rótulo da janela decide qual tela mostrar.
const isFloating = windowLabel() === "floating";
// A janela flutuante é transparente: a ilha e o painel desenham o próprio fundo
if (isFloating) document.documentElement.classList.add("floating");

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>{isFloating ? <FloatingApp /> : <App />}</React.StrictMode>,
);
