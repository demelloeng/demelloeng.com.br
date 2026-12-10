// Trajetória do fundador: fachada leve do vídeo "Os autos".
// Sem este módulo, a fachada é um link comum para o YouTube. Com ele, o clique troca a miniatura (hospedada no
// próprio site) pelo player do YouTube em youtube-nocookie.com: nada do YouTube carrega antes do clique.
const player = document.querySelector('.tj-player[data-youtube]');
const link = player?.querySelector('.tj-play');
const id = player?.dataset.youtube;

if (player && link && /^[A-Za-z0-9_-]{11}$/.test(id)) {
  link.addEventListener('click', (evento) => {
    if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.button !== 0) return;
    evento.preventDefault();
    const quadro = document.createElement('iframe');
    quadro.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&cc_load_policy=1&hl=pt-BR`;
    quadro.title = 'Vídeo: Os autos — trajetória de Marcos de Mello Silva';
    quadro.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    quadro.allowFullscreen = true;
    quadro.referrerPolicy = 'strict-origin-when-cross-origin';
    link.replaceWith(quadro);
    quadro.focus();
  });
}
