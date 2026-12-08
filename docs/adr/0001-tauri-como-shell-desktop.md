# ADR 0001: Tauri como shell desktop

- Status: aceito
- Data: 2026-12-08

## Contexto

O app precisa rodar em segundo plano o dia todo, ficar na bandeja do Windows e ter uma janela
flutuante sempre no topo. Consumo de memória e tamanho do instalador importam.

## Decisão

Usar **Tauri 2** (Rust + WebView2) com frontend em React + TypeScript.

## Consequências

- Instalador de cerca de 10 MB e baixo consumo de RAM, comparado a cerca de 100 MB no Electron.
- Bandeja, janela sempre no topo, início automático e atalhos globais vêm do Tauri e dos plugins
  oficiais.
- Parte do código (integração com o sistema) fica em Rust, o que exige conhecimento básico da
  linguagem.
