// Avanço sozinho nas perguntas de resposta única (ordem de Marcos, 28/12/2026). Módulo puro, sem DOM: o App só liga os eventos.
//
// Regra: quem TOCA ou CLICA numa opção já respondeu, e a próxima pergunta abre. Quem usa o TECLADO percorre as opções com as
// setas, e cada seta marca uma: ali marcar não é decidir. No teclado, Enter (ou o botão Continuar, que aparece com a resposta) confirma.
// O texto antes das opções avisa que a pergunta seguinte abre sozinha (WCAG 3.2.2, técnica G13).

// Tempo para a pessoa ver a opção marcada antes de a tela trocar.
export const PICK_DELAY=200;
// Depois da troca, a tela nova ignora toques por este tempo: o segundo toque de um clique duplo não responde a pergunta seguinte.
export const SETTLE=350;

export const picksOne=node=>node?.type==='entry'||node?.type==='single';

// Pavimentos: as respostas mais comuns viram opção; acima disso, a pessoa digita. O valor gravado é o mesmo do campo.
export const FLOOR_PICKS=Object.freeze(['1','2','3','4']);

// Perguntas de um campo só abrem com o cursor nele, se ainda não têm resposta. Pavimentos (integer) abre nas opções;
// relato (story) tem fotos e exemplos, e abre no título.
export const opensOnField=(node,answered)=>!answered&&['area','hours','text'].includes(node?.type);

// O teclado do iPhone só sobe se o foco vier no mesmo toque: antes de uma pergunta de digitar, não há espera.
export const pickDelay=nextNode=>opensOnField(nextNode,false)?0:PICK_DELAY;

// Como a pessoa chegou ao clique. As setas do teclado também disparam clique na opção; só o gesto de apontar avança.
export function createPointerWatch(){
 let pointer=false;
 return {down(){pointer=true;},key(){pointer=false;},take(){const was=pointer;pointer=false;return was;}};
}

// Campo fora da parte da tela que o teclado deixou livre (`viewport`: window.visualViewport).
export const fieldHidden = (rect, viewport) => rect.bottom > viewport.offsetTop + viewport.height - 8 || rect.top < viewport.offsetTop;
// Quanto a página precisa subir para o campo sair de trás da faixa do Continuar (0 quando já está à vista).
export const hiddenBelow = (field, bar) => (field.bottom > bar.top - 4 ? Math.ceil(field.bottom - bar.top + 12) : 0);
