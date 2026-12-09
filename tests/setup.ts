import "@testing-library/jest-dom/vitest";

// O jsdom (navegador simulado dos testes) não implementa algumas APIs que o app
// usa no navegador de verdade. Versões vazias, só para os testes.
Element.prototype.scrollIntoView ??= function scrollIntoView() {};
Element.prototype.setPointerCapture ??= function setPointerCapture() {};
Element.prototype.releasePointerCapture ??= function releasePointerCapture() {};
Element.prototype.animate ??= function animate() {
  return { cancel() {}, finished: Promise.resolve() } as unknown as Animation;
};
