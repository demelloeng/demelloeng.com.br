/* DEMELLO · Home candidata V2 · "Grafite, vidro e luz"
   Sem este script a página fica completa e estática. Ele só:
   1) liga e desliga a luz do hero (com botão de pausa, WCAG 2.2.2);
   2) faz o reflexo das superfícies de vidro seguir o cursor. */
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  /* Reflexo que segue o cursor: só com mouse e sem movimento reduzido. */
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (!finePointer.matches || reduced.matches) return;
  const surfaces = document.querySelectorAll(
    'body.gvl .entry, body.gvl .situation, body.gvl .service-row, body.gvl .case, body.gvl .cta-band .wrap'
  );
  surfaces.forEach(el => {
    el.classList.add('gvl-spot');
    el.addEventListener('pointermove', event => {
      const box = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${event.clientX - box.left}px`);
      el.style.setProperty('--my', `${event.clientY - box.top}px`);
    }, { passive: true });
  });
})();
