// Maquete V03 da página de projeto hidrossanitário: só a configuração. O desenho está em motor.mjs.
// Redes e casca do MESMO modelo BIM (residencial de oito unidades), na mesma origem: hidro-residencial.glb (uma malha
// por rede) e hidro-residencial-casca.glb (a arquitetura, transparente; decisão 160). Sem identificação da obra e sem
// fabricante. A cor é a da rede, por convenção; a espessura dos tubos é ampliada só no visual, e a página avisa.
import { maquete } from './motor.mjs?v=9';

const caixa = document.getElementById('caixa');
maquete({
  principal: 'residencial',
  textoCarregando: 'Carregando as redes…',
  rotuloDialogo: 'Maquete 3D das redes hidrossanitárias',
  contorno: false,            // sem arestas nos tubos: as linhas apagariam a cor de cada rede
  recuoNiveis: 11,            // na Frente, os níveis ficam na fachada, não na calçada
  corteInicial: 0.55,
  oclusao: { raio: 0.6 },
  camadas: [
    { id: 'esgoto', nome: 'Esgoto', um: 'Esgoto', cor: 0xd6a56f, janela: [0.00, 0.45], desloca: -0.45 },
    { id: 'agua-fria', nome: 'Água fria', um: 'Água fria', cor: 0x5ab4ff, janela: [0.35, 0.80], desloca: 0.35 },
    { id: 'pluvial', nome: 'Águas pluviais', um: 'Águas pluviais', cor: 0x6fd3b0, janela: [0.60, 0.90], desloca: 1.15 },
    { id: 'aparelhos', nome: 'Louças e metais', um: 'Aparelho', cor: 0xedf0f2, janela: [0.75, 1.00], desloca: 0.8 },
  ],
  casca: {
    nome: 'Prédio', glb: caixa.dataset.glbCasca, enquadrar: true,
    opacidade: 0.02, fatorAresta: 2.2,
    opacidades: { paredes: 0.02, piso: 0.022, cobertura: 0.012, janelas: 0.02, gradil: 0.008, escada: 0.03, terreno: 0.05 },
  },
  modelos: {
    residencial: {
      glb: caixa.dataset.glb, meta: caixa.dataset.meta,
      sub: 'Instalações de um residencial, em 3D · espessura ampliada',
      dica: 'Água, esgoto e águas pluviais de um residencial de oito unidades, com a espessura dos tubos ampliada para leitura. Passe o mouse ou toque nos elementos.',
      // cotas dos pisos acabados do próprio modelo
      niveis: [{ nome: 'Térreo', y: 0.15 }, { nome: '1º pavimento', y: 2.85 }, { nome: 'Cobertura', y: 5.55 }],
    },
  },
});
