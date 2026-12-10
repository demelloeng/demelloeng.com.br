"""SEO dos serviços: título local e área atendida são decisões separadas.

TITULOS_SEO: títulos públicos dos serviços com busca local (Curitiba). O título da lista substitui
o título da copy da página.

AREA_LOCAL: páginas cujo Service declara a área atendida Curitiba, Paraná e Brasil nos dados
estruturados. Todo serviço com título local está aqui, mas não o contrário: a terraplanagem tem
título nacional, que vem da copy (decisão 2a de Marcos, 09/12/2026), e continua com a área
Curitiba, Paraná e Brasil."""
TITULOS_SEO = {
    'projeto-prevencao-incendio': 'Projeto de incêndio em Curitiba: PPCI e PSCIP | DEMELLO',
    'regularizacao': 'Regularização de imóvel em Curitiba e Habite-se | DEMELLO',
    'projeto-estrutural': 'Projeto estrutural residencial em Curitiba, em BIM | DEMELLO',
    'projeto-hidrossanitario': 'Projeto hidrossanitário em Curitiba: água e esgoto | DEMELLO',
    'compatibilizacao-bim': 'Compatibilização BIM de projetos em Curitiba | DEMELLO',
}
AREA_LOCAL = frozenset(TITULOS_SEO) | {'projeto-terraplanagem'}
