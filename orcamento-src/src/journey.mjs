import {map} from './map.js';
import {area, classify, ufs} from './flow.mjs';
import {needsArchitectureTerrain, needsArchitectureProgram, architectureMissing, architectureEstimate} from './architecture.mjs';
import {programError, programSummaryText, SOURCE as ARQ_SOURCE} from './architecture_estimator.mjs';
import {locationValid} from './municipios.mjs';
import {contactCheck} from './phone.mjs';
import {respostaValida,respostaInicial,areaDaResposta,resumo,tipoDe,tituloDe,PROGRAMAS} from './comodos.mjs';
export {ufs,area};
// Nós de área onde 0 é semanticamente válido (ex.: matrícula sem área averbada).
// Todo o resto de área mantém a regra atual (0 inválido) até decisão específica.
const ZERO_VALID_AREA_NODES=new Set(['REG_A2']);
export const areaZeroValid=nodeId=>ZERO_VALID_AREA_NODES.has(nodeId);
export const areaFor=(nodeId,answer)=>area(answer,{allowZero:areaZeroValid(nodeId)});
export const routes={build:'Construir, ampliar ou reformar',regularize:'Regularizar meu imóvel',problem:'Avaliar um problema',known:'Já sei o serviço',support:'Preciso de orientação ou apoio técnico'};
export const starts={build:'CA1',regularize:'REG_R1',problem:'P1',known:'S1',support:'SUP1'};
const opts=list=>list.map(x=>typeof x==='string'?{value:x,label:x}:x);
const n=(title,type,choices=[],extra={})=>({title,type,options:opts(choices),...extra});
export const properties=['Casa/sobrado','Residencial multifamiliar','Comercial','Industrial','Outro'];
export const phases=['Só uma ideia / estudo','Arquitetura em desenvolvimento','Arquitetura pronta','Obra já começou'];
export const deadlines=['Até 30 dias','1–3 meses','3–6 meses','Mais de 6 meses','Ainda sem prazo'];
// P03: a DEMELLO oferece projeto elétrico predial de baixa tensão (decisão expressa do proprietário). O valor gravado
// continua "Elétrica" (o identificador histórico); o texto da tela é "Projeto Elétrico" (DISPLAY_LABELS).
// Preço: tipologia residencial (CASA) pela base documentada da Tabela V2; as demais tipologias vão para avaliação humana.
export const services=['Estrutural','Fundações','Hidrossanitário','Drenagem','Incêndio','Gás','Elétrica','Compatibilização BIM','Arquitetura','Orçamento técnico','Terraplenagem','Consultoria Técnica','Mentoria Técnica','Outro'];
// DEMONSTRAÇÃO LOCAL (vite --mode demo): a rota Construir também oferece Arquitetura, para avaliação de Marcos.
// Na compilação normal e nos testes a lista é a publicada; a decisão de produto ainda não foi tomada.
// R08 (R4): Arquitetura é opção PÚBLICA em "Construir ou ampliar" (antes só no modo de demonstração). S1 inalterado.
const buildServices=['Arquitetura',{value:'Estrutural',label:'Estruturas'},{value:'Hidrossanitário',label:'Água e esgoto'},'Drenagem','Incêndio','Gás','Elétrica','Compatibilização BIM','Terraplenagem','Não sei quais preciso'];   // R09: Terraplanagem também em Construir (id interno TERRAPLENAGEM)
// Reforma SEM aumento de área: não existe "área nova"; só a área existente é perguntada.
export const REFORMA='Reformar sem aumentar a área';
export const nodes={
 HOME:n('O que você precisa resolver?','entry',Object.entries(routes).map(([value,label])=>({value,label})),{key:'route'}),
 CA1:n('O que você vai fazer?','single',['Construir do zero','Ampliar um imóvel existente',REFORMA,'Ainda estou definindo']),
 CA_REFORMA:n('Qual a área do imóvel a reformar?','area',[],{label:'Área a reformar',next:'CA2'}),
 CA_AREA:n('Qual será a área aproximada?','area',[],{label:'Área total',next:'CA2'}),
 // Quem não sabe a área monta a obra pelos ambientes; a área sai da soma deles (comodos.mjs). Vale para casa, prédio, loja e
 // galpão, depois do tipo de empreendimento. `alvo`: a pergunta de área que cada uma responde (em "Já sei o serviço", S3).
 CA_COMODOS:n('O que você quer na casa?','rooms',[],{label:'Ambientes',modo:'tudo',alvo:'CA_AREA'}),
 CA_COM_HOJE:n('O que existe hoje na casa?','rooms',[],{label:'O que existe hoje',modo:'hoje',alvo:'CA_EXISTING'}),
 CA_COM_NOVO:n('O que você quer acrescentar?','rooms',[],{label:'O que será acrescentado',modo:'novo',alvo:'CA_NEW'}),
 CA_COM_REFORMA:n('O que você vai reformar na casa?','rooms',[],{label:'O que será reformado',modo:'reforma',alvo:'CA_REFORMA'}),
 CA_EXISTING:n('Quanto existe hoje?','area',[],{label:'Área existente',next:'CA_NEW'}),
 CA_NEW:n('Quanto pretende ampliar?','area',[],{label:'Área nova',next:'CA2'}),
 CA2:n('Que tipo de empreendimento é?','single',properties,{key:'property',label:'Empreendimento',next:'CA3'}),
 CA3:n('Onde será o projeto?','location',[],{key:'location',next:'CA4'}),
 CA4:n('Em que fase está?','single',phases,{key:'phase',label:'Fase do projeto',next:'CA5'}),
 CA5:n('Quantos pavimentos?','integer',[],{label:'Pavimentos',next:'CA6'}),
 CA6:n('Qual o padrão?','single',['Econômico','Médio','Alto','Ainda não sei'],{label:'Padrão',next:'CA7'}),
 CA7:n('Quais projetos você precisa?','multi',buildServices,{key:'services',label:'Projetos selecionados',next:'CA8'}),
 CA8:n('Quando pretende precisar dos projetos?','single',deadlines,{key:'deadline',label:'Prazo',next:'X1'}),
 P1:n('O que você precisa avaliar?','single',['Apareceu algo no imóvel e quero entender o que é','Quero fazer uma alteração e saber se é possível','Quero saber se o imóvel está em boas condições','Tive um problema durante ou depois de uma obra','Preciso de uma avaliação técnica por outro motivo','Não sei bem como explicar'],{label:'O que precisa avaliar',next:'P2'}),
 P2:n('Mostre ou conte o que aconteceu','story',[],{label:'Você informou',next:'P3'}),
 P3:n('Que imóvel é?','single',['Casa/sobrado','Apartamento','Condomínio / edifício','Comercial','Industrial','Obra em andamento','Outro'],{key:'property',label:'Imóvel',next:'P4'}),
 P4:n('Onde fica?','location',[],{key:'location',next:'P5'}),
 P5:n('O que você quer conseguir?','single',['Entender o que está acontecendo','Saber se posso fazer uma alteração','Saber como corrigir','Avaliar antes de comprar/vender','Atender uma exigência','Outro'],{label:'Objetivo',next:'X1'}),
 S1:n('Qual serviço precisa?','multi',services,{key:'services',label:'Serviços selecionados',next:'S2'}),
 S2:n('Que tipo de empreendimento é?','single',properties,{key:'property',label:'Empreendimento',next:'S3'}),
 S3:n('Qual a área aproximada?','area',[],{label:'Área informada',next:'S4'}),
 S4:n('Onde será o projeto?','location',[],{key:'location',next:'S5'}),
 S5:n('Em que fase está?','single',phases,{key:'phase',label:'Fase do projeto',next:'S6'}),
 S6:n('Quando pretende precisar dos projetos?','single',deadlines,{key:'deadline',label:'Prazo',next:'X1'}),
 X1:n('Seu caso, organizado','summary'),X3A:n('Já dá para fazer uma primeira conta.','result'),X3B:n('Já conseguimos organizar seu caso.','result'),X4:n('Para onde enviamos seu caso?','contact',[],{key:'contact'}),
 // Perguntas condicionais de área, só quando o serviço as exige (Gás -> Q_ATENDIDA; Compatibilização -> Q_ESCOPO).
 Q_GAS:n('Qual a área aproximada atendida pela instalação de gás?','area',[],{key:'area_atendida',label:'Área atendida (gás)'}),
 Q_COMPAT:n('Qual a área total de projeto a compatibilizar?','area',[],{key:'area_escopo',label:'Área do escopo (compatibilização)'}),
 // Orçamento técnico (ORCAMENTO, base Q_ESCOPO): área abrangida pelo orçamento técnico — não é a estimativa do site nem o orçamento final da obra.
 Q_ORC:n('Qual a área abrangida pelo orçamento e cronograma?','area',[],{key:'area_orcamento',label:'Área do orçamento e cronograma'}),
 // Terraplenagem (TERRAPLENAGEM, base Q_TERRENO): somente a área do terreno; nunca convertida de área construída, nova, total ou volume.
 Q_TERR:n('Qual a área do terreno?','area',[],{key:'area_terreno',label:'Área do terreno'}),
 // Arquitetura sem área do projeto (ramificação condicional): terreno (opcional) e programa de necessidades (opcional). Sem base municipal.
 Q_TERR_ARQ:n('Qual a área do terreno?','area',[],{key:'area_terreno',label:'Área do terreno',next:'S4'}),
 ARQ_PROG:n('O que você imagina para a casa?','program',[],{key:'arq_programa',label:'Programa de necessidades',next:'S4'}),
 // Q_FUNDACAO: área de PROJEÇÃO (footprint) da edificação — base das fundações (SECID/PR 009/2026 item 9.1; FUNDEPAR/SECID 028/2024 item 6.1).
 // Nunca é estimada a partir da área total nem do tipo do imóvel; sem ela o estrutural vai a avaliação humana.
 Q_FUND:n('Qual a área aproximada de projeção da edificação no terreno?','area',[],{key:'area_fundacao',label:'Área de projeção (fundações)'}),
 // Serviços horários (Q_HORAS): Consultoria/Mentoria Técnica. Horas só quando o cliente sabe; nunca inferidas.
 SUP1:n('Como podemos ajudar?','single',[{value:'consultoria',label:'Preciso resolver, revisar ou decidir uma questão técnica'},{value:'mentoria',label:'Quero aprender, desenvolver uma ferramenta/processo ou ter acompanhamento técnico'},{value:'nao_sei',label:'Ainda não sei qual se encaixa'}],{key:'support_kind',label:'Tipo de apoio'}),
 HRS_Q:n('Você já sabe aproximadamente quantas horas de apoio precisa?','single',[{value:'sim',label:'Sim, sei aproximadamente'},{value:'nao',label:'Ainda não sei'}],{key:'hours_known',label:'Horas de apoio conhecidas'}),
 HRS_V:n('Quantas horas, aproximadamente?','hours',[],{key:'hours',label:'Horas de apoio'}),
 HRS_CTX:n('Conte em poucas palavras o que você precisa','text',[],{key:'support_context',label:'O que você precisa'})
};
// Nós condicionais inseridos logo após a seleção de serviços (CA7 / S1).
// Térreo DECLARADO pelo cliente (construir do zero, "Quantos pavimentos?" = 1): a área de projeção coincide com a área
// estrutural informada. Só esta declaração explícita dispensa a pergunta; tipo de imóvel (casa/sobrado) nunca prova térreo.
export const terreoDeclared=a=>a.route==='build'&&a.CA1==='Construir do zero'&&a.CA5?.unknown!==true&&String(a.CA5?.value??'').trim()==='1';
// Serviços efetivos: os marcados + os sugeridos já confirmados ("Não sei quais preciso").
const effectiveServices=a=>[...(a.services||[]),...((a.services||[]).includes('Não sei quais preciso')&&a.suggestionConfirmed?(a.confirmedSuggestions||[]):[])];
export const needsFoundationArea=a=>{const s=effectiveServices(a);return (s.includes('Estrutural')||s.includes('Fundações'))&&!terreoDeclared(a);};
export const HOURLY=['Consultoria Técnica','Mentoria Técnica'];
// Serviços horários efetivamente escolhidos: pela lista do "Já sei o serviço" ou pela entrada de apoio técnico.
export const hourlyServices=a=>a.route==='support'?(a.support_kind==='consultoria'?['Consultoria Técnica']:a.support_kind==='mentoria'?['Mentoria Técnica']:[]):a.route==='known'?(a.services||[]).filter(s=>HOURLY.includes(s)):[];
// Só serviço horário (sem projeto por área): S2/S3/S5 não se aplicam.
export const hourlyOnly=a=>a.route==='support'||(a.route==='known'&&(a.services||[]).length>0&&(a.services||[]).every(s=>HOURLY.includes(s)));
export const hoursOf=v=>{const t=String(v?.value??'').trim();return /^\d+(?:[.,]\d{1,2})?$/.test(t)&&Number(t.replace(',','.'))>0?t:null;};
// 1 serviço horário: pergunta as horas (com contexto se não souber). 2+ (Consultoria + Mentoria): não há como discriminar horas -> contexto e revisão humana.
const hourNodes=a=>{const h=hourlyServices(a).length;if(h===0)return a.route==='support'?['HRS_CTX']:[];if(h>=2)return ['HRS_CTX'];return ['HRS_Q',...(a.hours_known==='sim'?['HRS_V']:a.hours_known==='nao'?['HRS_CTX']:[])];};
const serviceExtraNodes=a=>{const s=a.services||[];return [...(needsFoundationArea(a)?['Q_FUND']:[]),...(s.includes('Gás')?['Q_GAS']:[]),...(s.includes('Compatibilização BIM')?['Q_COMPAT']:[]),...(s.includes('Orçamento técnico')?['Q_ORC']:[]),...(s.includes('Terraplenagem')?['Q_TERR']:[]),...(a.route==='known'?hourNodes(a):[])];};
function afterServices(a,from){
 const extras=serviceExtraNodes(a),cont=a.route==='build'?'CA8':hourlyOnly(a)?'S4':'S2';
 const idx=from==='CA7'||from==='S1'?-1:extras.indexOf(from);
 return extras[idx+1]??cont;
}
// Preserve the IT075 micro-branches under a namespace, avoiding collisions with CA/P/S.
for(const old of map.nodes.filter(x=>!['R0','G2'].includes(x.id)&&!x.id.startsWith('X'))){
 const type=old.component==='Campo numérico'?'area':old.id==='C2'?'location':old.id==='G1'?'text':old.id==='C4'?'multi':'single';
 const choices=type==='single'||type==='multi'?old.options_or_fields.split(' · ').map((label,i)=>({value:old.id==='R1'?'ABCDEFG'[i]:label,label:old.id==='R1'?label.replace(/^[A-G]\. /,''):label})):[];
 nodes['REG_'+old.id]=n(old.title,type,choices,{label:old.title,next:old.transitions[0].to==='X1'?'X1':'REG_'+old.transitions[0].to,...(old.id==='C2'?{key:'location'}:old.id==='C3'?{key:'property'}:{})});
}
const regularSituation=['A área do IPTU e da matrícula não bate','Construí ou ampliei e não regularizei','Está faltando algum documento','A prefeitura ou o cartório apontou uma pendência','O imóvel está diferente da planta/projeto','Não sei exatamente o que está irregular','Outro caso'];
nodes.REG_R1.options.forEach((o,i)=>o.label=regularSituation[i]);
nodes.REG_C1.options=opts(['Venda','Inventário / partilha','Financiamento','Exigência da prefeitura','Exigência do cartório','Quero deixar o imóvel regular','Outro']);
nodes.REG_C4.options.forEach(o=>o.label=o.label.replaceAll('/',' / '));
Object.values(nodes).forEach(node=>node.options.forEach(o=>{if(o.value==='Casa/sobrado')o.label='Casa / sobrado';}));
// Rótulo exibido ≠ valor gravado. O valor continua sendo o identificador contratual (payload, CRM, deep link);
// só o texto que o visitante lê acompanha o nome público do serviço (decisões 75 e 100 do Doc03).
export const DISPLAY_LABELS=Object.freeze({'Orçamento técnico':'Orçamento e cronograma',Terraplenagem:'Terraplanagem','Elétrica':'Projeto Elétrico'});
Object.values(nodes).forEach(node=>node.options.forEach(o=>{if(Object.hasOwn(DISPLAY_LABELS,o.value))o.label=DISPLAY_LABELS[o.value];}));
const detailLabels={A1:'Área no IPTU',A2:'Área na matrícula',A3:'Motivo da diferença',B1:'Alteração',B2:'Área da alteração',B3:'Projeto da alteração','C-R1':'Documento faltante','C-R2':'Falta apontada por',D1:'Pendência apontada por',D2:'Exigência disponível',D3:'Assunto da exigência',E1:'Alteração no imóvel',E2:'Área afetada',E3:'Sabe quando aconteceu',F1:'Como soube',F2:'IPTU e matrícula',F3:'Recebeu explicação',G1:'Você informou',R1:'Situação',C1:'Finalidade',C4:'Documentos disponíveis'};
for(const [id,label] of Object.entries(detailLabels))nodes['REG_'+id].label=label;
const regStarts={A:'REG_A1',B:'REG_B1',C:'REG_C-R1',D:'REG_D1',E:'REG_E1',F:'REG_F1',G:'REG_G1'};
export const keyOf=id=>nodes[id].key??id;
// ---- "Ainda não sei" a área: a obra montada pelos ambientes ----
// A pergunta de área fica com { unknown, montar:true }; depois do tipo de empreendimento, a tela dos ambientes devolve a área
// (origem:'comodos'). `ok` diz que a pessoa já passou por ela. Tipo "Outro" não tem lista de ambientes: segue sem a área.
const ROOM_NODES={'Construir do zero':['CA_COMODOS'],'Ampliar um imóvel existente':['CA_COM_HOJE','CA_COM_NOVO'],[REFORMA]:['CA_COM_REFORMA']};
export const roomTarget=(id,a)=>id==='CA_COMODOS'&&a.route==='known'?'S3':nodes[id].alvo;
const candidates=a=>a.route==='build'?ROOM_NODES[a.CA1]??[]:a.route==='known'?['CA_COMODOS']:[];
export const roomNodes=a=>tipoDe(a.property)?candidates(a).filter(id=>a[roomTarget(id,a)]?.montar===true):[];
// Onde o "Ainda não sei" da área abre os ambientes. Em "Já sei o serviço", Arquitetura já tem o próprio caminho (terreno e programa).
export const canBuildArea=(id,a)=>a.route==='build'?['CA_AREA','CA_EXISTING','CA_NEW','CA_REFORMA'].includes(id):id==='S3'&&a.route==='known'&&!(a.services||[]).includes('Arquitetura')&&tipoDe(a.property)!==null;
export const montar=()=>({value:'',unknown:true,montar:true});
const nextRooms=(a,from)=>{const list=roomNodes(a);return list[from?list.indexOf(from)+1:0]??(a.route==='known'?'S4':'CA3');};
const roomsDone=(id,a)=>nodes[id].type!=='rooms'||a[id]?.ok===true;
// Como a tela abre: em Construir, com o padrão e os pavimentos que a pessoa já disse.
export function openRooms(a,id){
 const tipo=tipoDe(a.property),{modo}=nodes[id];
 if(respostaValida(a[id],tipo,modo))return a;
 const v=respostaInicial(tipo,modo,a.CA6===undefined?'Médio':a.CA6),n=Number(a.CA5?.value);
 if(a.CA5&&!a.CA5.unknown&&!a.CA5.origem&&(PROGRAMAS[tipo].andares?n>=2:PROGRAMAS[tipo].pavimentos?.some(([k])=>k===a.CA5.value)))v.pavimentos=String(n);
 return updateAnswer(a,id,v);
}
export const isProject=a=>['build','known'].includes(a.route);
const X4_TITLE={proposal:'Para onde enviamos sua proposta?',scope_question:'Como podemos responder à sua dúvida?'};
export const titleOf=(id,a)=>nodes[id].type==='rooms'?tituloDe(tipoDe(a.property),nodes[id].modo):id==='X4'&&X4_TITLE[a.request_intent]?X4_TITLE[a.request_intent]:id==='X1'?(isProject(a)?'Seu projeto, organizado':'Seu caso, organizado'):hourlyOnly(a)&&id==='S4'?'Onde você está?':hourlyOnly(a)&&id==='S6'?'Quando pretende precisar desse apoio?':nodes[id].title;
export function valid(id,a){
 const node=nodes[id],v=a[keyOf(id)];
 if(['summary','result'].includes(node.type))return true;
 if(node.type==='location')return ufs.includes(v?.uf)&&locationValid(v);
 if(node.type==='area')return v?.unknown===true||areaFor(id,v)!==null;
 if(node.type==='hours')return hoursOf(v)!==null;
 if(node.type==='integer')return v?.unknown===true||(/^\d+$/.test(v?.value??'')&&Number(v.value)>0&&Number(v.value)<=200);
 if(node.type==='rooms')return respostaValida(v,tipoDe(a.property),node.modo);
 if(node.type==='program')return v?.unknown===true||programError(v)===null;
 if(node.type==='story')return !!v?.trim()||!!a.photos?.length;
 if(node.type==='text')return !!v?.trim();
 if(node.type==='contact')return contactCheck(v).ok;
 if(node.type==='multi'){
   if(!Array.isArray(v)||!v.length||v.some(s=>!node.options.some(o=>o.value===s)))return false;
   if(id==='REG_C4'&&v.includes('Não sei/não tenho agora')&&v.length>1)return false;
   if(id==='CA7'&&v.includes('Não sei quais preciso'))return !!a.suggestionConfirmed&&!!a.confirmedSuggestions?.length;
   if(id==='S1'&&v.includes('Outro'))return !!a.otherService?.trim();
   return true;
 }
 return node.options.some(o=>o.value===v);
}
export function toggle(values=[],value,exclusive){if(value===exclusive)return values.includes(value)?[]:[value];const list=values.filter(v=>v!==exclusive);return list.includes(value)?list.filter(v=>v!==value):[...list,value];}
const commonKeys=['location','property','phase','deadline','contact'];
export function switchRoute(a,route,{redirect=false}={}){
 if(a.route===route)return {...a};
 const next=Object.fromEntries(commonKeys.filter(k=>a[k]!==undefined).map(k=>[k,a[k]]));
 next.route=route;
 if(redirect){next.redirectedFrom=a.route;const selected=(a.services??[]).filter(x=>x!=='Outro'&&x!=='Não sei quais preciso');if(selected.length)next.carriedServices=selected;if(a.otherService)next.originalRequest=a.otherService;}
 // Keep only property values that are actually offered by the new route.
 const propertyNode={build:'CA2',known:'S2',regularize:'REG_C3',problem:'P3'}[route];
 if(next.property&&!(propertyNode&&nodes[propertyNode].options.some(o=>o.value===next.property)))delete next.property;
 return next;
}
// Chaves gravadas em answers pela escolha pós-resultado (ver funnel.mjs). Nunca são perguntas da jornada.
export const FUNNEL_KEYS=['request_intent','estimate_state','lead_stage','scope_question'];
export function updateAnswer(a,id,value){
 // Programa de necessidades só vale enquanto a área do projeto de Arquitetura for desconhecida.
 const dropProgram=id==='S3'&&!(value&&value.unknown===true);
 if(id==='HOME')return switchRoute(a,value);
 const key=keyOf(id),next={...a,[key]:value};
 // A escolha pós-resultado (proposta / dúvida / avaliação) só vale para o resultado em que foi feita: qualquer resposta alterada a invalida.
 if(id!=='X4')for(const k of FUNNEL_KEYS)delete next[k];
 if(dropProgram)delete next.arq_programa;
 if(id==='CA1'&&a.CA1!==value)for(const k of ['CA_AREA','CA_EXISTING','CA_NEW','CA_REFORMA','CA_COMODOS','CA_COM_HOJE','CA_COM_NOVO','CA_COM_REFORMA'])delete next[k];
 // Obra montada pelos ambientes: a resposta já diz a área, o padrão e os pavimentos (nenhum dos dois é perguntado de novo).
 const setRooms=(k,v)=>{next[k]=v;next[roomTarget(k,next)]={value:String(areaDaResposta(v,nodes[k].modo)),unknown:false,origem:'comodos',montar:true};};
 if(nodes[id].type==='rooms'&&respostaValida(value,tipoDe(a.property),nodes[id].modo)){
  setRooms(id,value);
  if(a.route==='build'){
   if(value.padrao)next.CA6=value.padrao;
   if(nodes[id].modo==='tudo'||nodes[id].modo==='hoje')next.CA5={value:value.pavimentos,unknown:false,origem:'comodos'};
   if(nodes[id].modo==='hoje'&&a.CA_COM_NOVO)setRooms('CA_COM_NOVO',{...a.CA_COM_NOVO,padrao:value.padrao});
  }
 }
 // Área digitada à mão (ou "não sei" de verdade) desfaz os ambientes daquela pergunta.
 for(const k of ['CA_COMODOS','CA_COM_HOJE','CA_COM_NOVO','CA_COM_REFORMA'])if(id===roomTarget(k,a)&&!value?.montar){delete next[k];if(next.CA5?.origem==='comodos'&&k!=='CA_COM_NOVO')delete next.CA5;}
 // Mudou o tipo de obra: os ambientes são outros; a pergunta deles volta, e a área e os pavimentos que vieram deles saem.
 if((id==='CA2'||id==='S2')&&value!==a.property){
  for(const k of ['CA_COMODOS','CA_COM_HOJE','CA_COM_NOVO','CA_COM_REFORMA'])if(a[k]){delete next[k];next[roomTarget(k,a)]=montar();}
  if(a.CA5?.origem==='comodos')delete next.CA5;
 }
 // Pavimentos ou padrão mudados na pergunta própria: a obra montada acompanha, com a mesma conta.
 for(const k of ['CA_COMODOS','CA_COM_HOJE','CA_COM_NOVO','CA_COM_REFORMA'])if(a[k]){
  if(id==='CA6'){const padrao=value==='Ainda não sei'?null:value;if(padrao!==a[k].padrao)setRooms(k,{...a[k],padrao});}
  if(id==='CA5'&&(k==='CA_COMODOS'||k==='CA_COM_HOJE')&&/^[1-9]\d{0,2}$/.test(value?.value??''))setRooms(k,{...a[k],pavimentos:value.value});
 }
 if((id==='REG_R1'&&a.REG_R1!==value)||(id==='REG_G1'&&a.REG_G1!==value)){
   for(const k of Object.keys(next))if(k.startsWith('REG_')&&!['REG_R1','REG_C1','REG_C4',...(id==='REG_G1'?['REG_G1']:[])].includes(k))delete next[k];
 }
 if(id==='REG_C4'){if(next.derivedD2){delete next.REG_D2;delete next.derivedD2;}if(next.derivedF2){delete next.REG_F2;delete next.derivedF2;}}
 if(id==='REG_D2')delete next.derivedD2;if(id==='REG_F2')delete next.derivedF2;
 if(['CA1','CA2','CA3','CA4','CA5','CA6','CA7'].includes(id)){delete next.suggestionConfirmed;delete next.confirmedSuggestions;}
 if(id==='S1'&&!value.includes('Outro'))delete next.otherService;
 if(id==='CA7'||id==='S1'){
   if(!Array.isArray(value)||!value.includes('Gás'))delete next.area_atendida;
   if(!Array.isArray(value)||!value.includes('Compatibilização BIM'))delete next.area_escopo;
   if(!needsFoundationArea(next))delete next.area_fundacao;
   if(!Array.isArray(value)||!value.includes('Orçamento técnico'))delete next.area_orcamento;
   if(!Array.isArray(value)||!(value.includes('Terraplenagem')||value.includes('Arquitetura')))delete next.area_terreno;
   if(!Array.isArray(value)||!value.includes('Arquitetura'))delete next.arq_programa;
 }
 if(id==='S1'||id==='SUP1'){if(hourlyServices(next).length!==1){delete next.hours_known;delete next.hours;}if(hourlyServices(next).length===0&&next.route==='known')delete next.support_context;}
 if(id==='HRS_Q'&&value!=='sim')delete next.hours;
 // A resposta de projeção depende de construir/ampliar e de quantos pavimentos: mudou -> pergunta de novo (nunca reaproveita).
 if(id==='CA1'||id==='CA5'||(nodes[id].type==='rooms'&&JSON.stringify({...value,ok:0})!==JSON.stringify({...a[id],ok:0})))delete next.area_fundacao;
 return next;
}
export function suggestedServices(a){
 // UX-only fixture matrix, NOT a validated technical recommendation.
 const list=a.property==='Industrial'?['Estrutural','Drenagem','Incêndio']:['Estrutural','Hidrossanitário'];
 if(a.property==='Residencial multifamiliar'||Number(a.CA5?.value)>2)list.push('Incêndio');
 return [...new Set(list)];
}
const normalized=t=>(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function equivalentService(text){const t=normalized(text);const reg=/regulariza|averba|habite.se/.test(t),problem=/avaliacao|vistoria|inspecao|laudo/.test(t);return reg&&!problem?'regularize':problem&&!reg?'problem':null;}
export function safetyHold(a){
 if(a.route!=='problem')return false;
 const t=normalized(a.P2);
 return /desab|colapso|desmoron|caindo|caiu|soltando|cedendo|aumentou|aumentando|piorou|rapida|de repente|estalo|estalando|balancando|inclinando|cheiro de gas|vazamento de gas|faisca|choque eletrico/.test(t);
}
export function needsReview(a){return safetyHold(a)||(a.route==='problem'&&a.photos?.length&&!a.P2?.trim())||(a.route==='regularize'&&a.REG_R1==='G'&&!classify(a.REG_G1))||(a.route==='known'&&a.services?.includes('Outro'))||!!a.carriedServices?.length||(a.route==='support'&&a.support_kind==='nao_sei')||hourlyServices(a).length>=2||(hourlyServices(a).length===1&&a.hours_known==='nao');}
// AUTORIDADE ÚNICA do resultado: X3A só quando o motor devolve CALCULATED (e o caso não pede revisão). O motor é registrado por
// payload_v2.mjs (que já importa este módulo): assim a jornada não conhece preço e não há dependência circular. Sem autoridade
// registrada, o resultado é X3B (nunca promete valor). A navegação, o payload, o funil e a medição usam esta mesma função.
let resultAuthority=null;
export const registerResultAuthority=fn=>{resultAuthority=fn;};
export function resultFor(a,mode='preview'){return mode==='preview'&&resultAuthority!==null&&!needsReview(a)&&resultAuthority(a)==='CALCULATED'?'X3A':'X3B';}
function direct(id,a){
 if(id==='HOME')return starts[a.route];
 if(id==='CA1')return a.CA1==='Construir do zero'?'CA_AREA':a.CA1==='Ampliar um imóvel existente'?'CA_EXISTING':a.CA1===REFORMA?'CA_REFORMA':'CA2';
 if(id==='CA2'||nodes[id]?.type==='rooms')return nextRooms(a,id==='CA2'?null:id);
 if(id==='S3'&&roomNodes(a).length&&!needsArchitectureProgram(a))return nextRooms(a,null);
 if(id==='S3')return needsArchitectureTerrain(a)?'Q_TERR_ARQ':needsArchitectureProgram(a)?'ARQ_PROG':'S4';
 if(id==='Q_TERR_ARQ')return needsArchitectureProgram(a)?'ARQ_PROG':'S4';
 if(id==='REG_C4')return regStarts[a.REG_R1];
 if(id==='REG_G1')return regStarts[classify(a.REG_G1)]??'X1';
 if(id==='SUP1')return hourlyServices(a).length?'HRS_Q':'HRS_CTX';
 if(a.route==='support'&&['HRS_Q','HRS_V','HRS_CTX'].includes(id))return id==='HRS_Q'?(a.hours_known==='sim'?'HRS_V':'HRS_CTX'):'S4';
 if(id==='S4'&&hourlyOnly(a))return 'S6';
 if(['CA7','S1','Q_FUND','Q_GAS','Q_COMPAT','Q_ORC','Q_TERR','HRS_Q','HRS_V','HRS_CTX'].includes(id))return afterServices(a,id);
 return nodes[id]?.next;
}
export function advance(id,answers,mode='missing'){
 let a={...answers};
 if(id==='X1')return {id:resultFor(a,mode),answers:a};
 if(id==='X3A'||id==='X3B')return {id:'X4',answers:a};
 if(id==='X4')return {id:'CRM',answers:a};
 if(id==='S1'&&a.services?.includes('Outro')){const route=equivalentService(a.otherService);if(route){a=switchRoute(a,route,{redirect:true});id='HOME';}}
 if(nodes[id]?.type==='rooms'&&a[id])a[id]={...a[id],ok:true};
 let next=direct(id,a);
 for(let i=0;i<60;i++){
   if(next==='X1')return {id:next,answers:a};
   if(next==='REG_D2'&&!Object.hasOwn(a,'REG_D2')&&a.REG_C4?.includes('Exigência/notificação')){a.REG_D2='Sim';a.derivedD2=true;}
   if(next==='REG_F2'&&!Object.hasOwn(a,'REG_F2')&&a.REG_C4?.includes('IPTU')&&a.REG_C4?.includes('Matrícula')){a.REG_F2='Os dois';a.derivedF2=true;}
   if(!nodes[next])throw Error('Unknown transition: '+next);
   if(!valid(next,a)||!roomsDone(next,a))return {id:next,answers:nodes[next].type==='rooms'?openRooms(a,next):a};
   next=direct(next,a);
 }
 throw Error('Navigation loop');
}
export function routeNodes(a){
 if(a.route==='build')return ['CA1',...(a.CA1==='Construir do zero'?['CA_AREA']:a.CA1==='Ampliar um imóvel existente'?['CA_EXISTING','CA_NEW']:a.CA1===REFORMA?['CA_REFORMA']:[]),'CA2',...roomNodes(a),'CA3','CA4','CA5','CA6','CA7',...serviceExtraNodes(a),'CA8'];
 if(a.route==='known')return ['S1',...serviceExtraNodes(a),...(hourlyOnly(a)?['S4','S6']:['S2','S3',...(needsArchitectureProgram(a)?[]:roomNodes(a)),...(needsArchitectureTerrain(a)?['Q_TERR_ARQ']:[]),...(needsArchitectureProgram(a)?['ARQ_PROG']:[]),'S4','S5','S6'])];
 if(a.route==='support')return ['SUP1',...hourNodes(a),'S4','S6'];
 if(a.route==='problem')return ['P1','P2','P3','P4','P5'];
 if(a.route==='regularize'){
   const branch=a.REG_R1==='G'?classify(a.REG_G1):a.REG_R1;
   const details={A:['REG_A1','REG_A2','REG_A3'],B:['REG_B1','REG_B2','REG_B3'],C:['REG_C-R1','REG_C-R2'],D:['REG_D1','REG_D2','REG_D3'],E:['REG_E1','REG_E2','REG_E3'],F:['REG_F1','REG_F2','REG_F3']}[branch]??[];
   return ['REG_R1','REG_C1','REG_C2','REG_C3','REG_C4',...(a.REG_R1==='G'?['REG_G1']:[]),...details];
 }return [];
}
export function summary(a){
 const rows=[];const seen=new Set();
 if(a.route)rows.push({id:'HOME',label:'Necessidade',value:routes[a.route]});
 for(const id of routeNodes(a)){
   const node=nodes[id],key=keyOf(id),v=a[key];if(v===undefined||v===''||seen.has(key))continue;seen.add(key);
   let label=node.label??node.title,value;
   if(node.type==='rooms'&&v.tipo==='casa'&&node.modo==='tudo')label='Cômodos';
   if(node.type==='location'){label='Localização';value=[v.city,v.uf].filter(Boolean).join(' / ');}
   else if(node.type==='hours')value=v?.value?`${String(v.value).trim()} h`:'';
   else if(['area','integer'].includes(node.type))value=v.unknown?'Não sei':v.value?`${v.value}${node.type==='area'?' m²':''}${v.origem==='comodos'&&node.type==='area'?' (estimada pelos ambientes)':''}`:'';
   else if(node.type==='multi'){value=(v.includes('Não sei quais preciso')?(a.suggestionConfirmed?a.confirmedSuggestions:['A definir']):v).map(s=>node.options.find(o=>o.value===s)?.label??s).join(' · ');}
   else if(node.type==='program')value=programSummaryText(v);
   else if(node.type==='rooms')value=resumo(v,node.modo);
   else value=node.options.find(o=>o.value===v)?.label??v;
   if(value)rows.push({id,label,value});
 }
 if(a.route==='known'&&a.services?.includes('Outro')&&a.otherService)rows.push({id:'S1',label:'Outro serviço informado',value:a.otherService});
 if(a.route==='problem'&&a.photos?.length)rows.push({id:'P2',label:'Fotos',value:`${a.photos.length} foto(s) adicionada(s) localmente`});
 {const est=architectureEstimate(a);if(est&&est.source!==ARQ_SOURCE.USER_DECLARED)rows.push({id:null,label:'Área de referência da Arquitetura (estimada, não informada por você)',value:est.source===ARQ_SOURCE.HUMAN_REVIEW_REQUIRED?'A confirmar com a equipe':`${est.reference} m² (faixa de ${est.min} a ${est.max} m²)`});}
 if(a.originalRequest)rows.push({id:null,label:'Pedido original',value:a.originalRequest});
 if(a.carriedServices?.length)rows.push({id:null,label:'Serviços também informados',value:a.carriedServices.join(' · ')});
 if(a.route==='regularize'&&areaFor('REG_A1',a.REG_A1)!==null&&areaFor('REG_A2',a.REG_A2)!==null)rows.push({id:null,label:'Diferença entre as áreas',value:`${Math.abs(areaFor('REG_A1',a.REG_A1)-areaFor('REG_A2',a.REG_A2)).toLocaleString('pt-BR',{maximumFractionDigits:2})} m²`});
 if(a.route==='regularize'&&a.REG_R1==='G'&&!classify(a.REG_G1)&&a.REG_G1)rows.push({id:null,label:'Encaminhamento',value:'Análise necessária'});
 return rows;
}
export function missingData(a){
 if(safetyHold(a))return [];
 const list=[];
 for(const id of routeNodes(a)){
  const node=nodes[id],v=a[keyOf(id)];
  if(['area','integer'].includes(node.type)&&(!v||v.unknown))list.push(node.label??node.title);
 }
 if(a.route==='support'&&a.support_kind==='nao_sei')list.push('Definição do tipo de apoio');
 if(hourlyServices(a).length>=2)list.push('Dimensionamento do atendimento pela equipe DEMELLO');
 else if(hourlyServices(a).length===1&&a.hours_known==='nao')list.push('Quantidade aproximada de horas de apoio');
 if(a.route==='build'&&a.CA1==='Ainda estou definindo')list.push('Definição entre construção e ampliação');
 if(a.route==='build'&&a.CA1===REFORMA)list.push('Dados suficientes para calcular a reforma sem aumento de área');
 list.push(...architectureMissing(a));
 if(a.route==='build'&&a.services?.includes('Não sei quais preciso')&&!a.suggestionConfirmed)list.push('Confirmação dos projetos a avaliar');
 if(a.route==='regularize'&&a.REG_R1==='G'&&!classify(a.REG_G1))list.push('Enquadramento do caso para avaliação');
 if(a.route==='known'&&a.services?.includes('Outro'))list.push('Definição do escopo do serviço informado');
 if(a.carriedServices?.length)list.push('Escopo dos serviços também informados');
 return [...new Set(list)];
}
// V1 LEGADO — mantido apenas para regressão. A experiência ativa emite V2 (src/payload_v2.mjs).
export function packageForCRM(a,mode){
 const {photos,contact,...data}=a;
 return {source:'IT083',prototype:true,sent_to_crm:false,route:a.route,summary:summary(a),answers:data,contact,attachments:(photos??[]).map(({name,size,type})=>({name,size,type,uploaded:false})),safety_review_required:safetyHold(a),result:resultFor(a,mode),preview:resultFor(a,mode)==='X3A'?{simulated:true,min:1500,max:2500,currency:'BRL',rule:'UX-FIXTURE-NOT-A-PRICE'}:null};
}
