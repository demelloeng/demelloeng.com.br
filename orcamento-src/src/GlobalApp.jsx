import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,CaretDown,PencilSimple,X,DownloadSimple,ClipboardText,Plus} from '@phosphor-icons/react';
import {REFORMA,DISPLAY_LABELS,nodes,routes,starts,keyOf,titleOf,isProject,valid,toggle,updateAnswer,switchRoute,advance,routeNodes,summary,suggestedServices,safetyHold,missingData,ufs,areaZeroValid,HOURLY,canBuildArea,montar,openRooms,roomTarget} from './journey.mjs';
import {packageForCRMv2} from './payload_v2.mjs';
import {readAcquisition,withAcquisition} from '../../assets/js/acquisition.mjs';
import {REASON_ABOVE_AUTOMATIC_LIMIT} from './pricing/engine.mjs';
import {initialState,deeplinkInfo} from './deeplink.mjs';
import {allowedIntents,isIntentAllowed,estimateState,canSend,advanceJourney,INTENT_LABEL,LEAD_STAGE,SCOPE_QUESTION_MAX,scopeQuestionError,SCOPE_QUESTION_MESSAGE} from './funnel.mjs';
import {snapshot,readSnapshot,navKey,backMode,staleOffset,newSession} from './nav_history.mjs';
import {picksOne,pickDelay,opensOnField,createPointerWatch,FLOOR_PICKS,SETTLE,fieldHidden,hiddenBelow} from './auto_advance.mjs';
import {LocationPicker,ContactFields,RoomsForm} from './pickers.jsx';
import {areaDaResposta,ajudaDe,tipoDe,passosDe} from './comodos.mjs';
import {LivePlan,LiveChip,useMedia} from './LivePlan.jsx';
import {carregaAmbientes} from './maquete5_building.mjs';
import {contactCheck} from './phone.mjs';
import {architectureReturn} from './architecture_return.mjs';
import {PADROES} from './architecture_estimator.mjs';
import {tracking} from './tracking.mjs';
import {ENTRY_COUNT_WORD,Q_PT,TABLE_LABEL} from './labels.mjs';
import {submitToCRM} from './submit.mjs';
import {postSubmitWhatsAppHref} from './post_submit_contact.mjs';
import {issuePreview,fetchCoupon,newEmissionKey,caseSummaryFromRows,OUTDATED_MESSAGE,FACTOR_CHANGED_MESSAGE,COUPON_CHANGED_MESSAGE,COUPON_INVALID_MESSAGE,PREVIEW_ENDPOINT,VERIFY_DISPLAY} from './preview.mjs';
import {commercialLines,publicFromOffer,safeOffer,attachCommercialOffer} from './commercial.mjs';
import {refreshFactorConfig,onFactorConfig} from './pricing/active_config.mjs';
import {renderPreviewPng} from './preview_png.mjs';
import {brlStr} from './pricing/decimal.mjs';
import {referenceEntries} from './references.mjs';
import {buildClientSummary,friendlyServiceName as serviceName,NEXT_STEP} from './client_summary.mjs';

const SUBMIT_LABEL={proposal:'Enviar pedido de proposta',scope_question:'Enviar minha dúvida',evaluation_only:'Enviar meu caso'};
const SENT_TITLE={proposal:'Recebemos seu pedido de proposta.',scope_question:'Recebemos sua dúvida sobre o escopo.',evaluation_only:'Recebemos as informações do seu caso.'};
const SENT_TEXT={proposal:'A DEMELLO vai analisar seu caso e poderá entrar em contato pelos dados que você informou para confirmar o escopo antes de qualquer proposta. Receber o pedido não é aceite comercial, e a estimativa não é proposta nem garantia de preço. Você pode baixar um resumo legível para guardar; as fotos não são enviadas.',scope_question:'A DEMELLO vai analisar seu caso e poderá entrar em contato pelos dados que você informou para esclarecer o escopo. Você pode baixar um resumo legível para guardar; as fotos não são enviadas.',evaluation_only:'A DEMELLO vai analisar e poderá entrar em contato pelos dados que você informou. Você pode baixar um resumo legível para guardar; as fotos não são enviadas.'};
const descriptions={build:'Projetos para uma obra nova, reforma ou ampliação.',regularize:'Diferenças de área ou pendências nos documentos.',problem:'Entender uma situação no imóvel ou na obra.',known:'Ir direto ao projeto ou serviço que preciso.',support:'Consultoria ou mentoria técnica, por hora.'};
// A casa se fecha (o corte sobe e o telhado aparece) antes da próxima pergunta.
const CLOSE_HOUSE=1300;
const ROOM_PICK=420;   // tempo de ver a maquete responder antes do passo seguinte
function Dialog({title,onClose,children}){const ref=useRef(null);useEffect(()=>{const dialog=ref.current;dialog.showModal();return()=>dialog.close();},[]);return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={onClose} onClick={e=>{if(e.target===ref.current)onClose();}}><header><h2 id="dialog-title">{title}</h2><button onClick={onClose} className="icon-button" aria-label="Fechar"><X size={24}/></button></header>{children}</dialog>;}
// Devolutiva da Arquitetura (cliente sem a área do projeto): ponto de partida, referência do orçamento, origem, preço inicial, explicação, ressalva e próximo passo.
function ArchitectureReturn({ret,combined}){
 if(!ret)return null;
 return <section className="arch-return" aria-labelledby="arch-return-title"><h2 id="arch-return-title">{ret.title}</h2>
  {ret.rows.length>0&&<dl className="arch-facts">{ret.rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
  {ret.paragraphs.map(t=><p key={t}>{t}</p>)}
  {combined&&ret.price&&<p className="small-note">Este valor é só o da Arquitetura. Os demais serviços seguem a avaliação da equipe, cada um com a sua área.</p>}
  {ret.why&&<><h3>{ret.why.title}</h3><p>{ret.why.text}</p></>}
  <p className="small-note">{ret.disclaimer}</p>
  <p className="arch-next">{ret.next}</p>
 </section>;
}
// Dica do botão desabilitado no contato: diz o que falta, na ordem em que a pessoa preenche.
function contactHint(contact){const c=contactCheck(contact);if(c.errors.name)return c.errors.name;if(c.errors.whatsapp)return c.errors.whatsapp;if(c.errors.email)return c.errors.email;return c.needsChannel?'Informe seu WhatsApp ou seu e-mail.':'Informe nome e um contato válido.';}
const NUMS=(max,min=0)=>Array.from({length:max-min+1},(_,i)=>String(min+i));
const PADRAO_LABEL={compacto:'Compacto',confortavel:'Confortável',amplo:'Amplo'};
// Programa de necessidades (só quando a área do projeto de Arquitetura é desconhecida). Só escolhas estruturadas — nenhum texto livre.
function ProgramForm({value,onChange}){
 const unknown=value?.unknown===true,v=unknown?{}:(value??{});
 const set=(k,val)=>onChange({...v,[k]:val});
 const sel=(k,label,max,min=0)=><label key={k}>{label}<select value={v[k]??''} disabled={unknown} onChange={e=>set(k,e.target.value)}><option value="">Selecione</option>{NUMS(max,min).map(n=><option key={n} value={n}>{n}</option>)}</select></label>;
 const chk=(k,label)=><label className="program-check" key={k}><input type="checkbox" checked={v[k]===true} disabled={unknown} onChange={e=>set(k,e.target.checked)}/>{label}</label>;
 return <div className="program-form">
  <div className="program-grid">{sel('quartos','Quartos (sem contar suítes)',10)}{sel('suites','Suítes',10)}{sel('banheiros','Banheiros (fora das suítes)',10)}{sel('garagem','Vagas de garagem',6)}{sel('pavimentos','Pavimentos',4,1)}</div>
  <fieldset className="program-checks" disabled={unknown}><legend>Ambientes</legend>{chk('sala','Sala')}{chk('cozinha','Cozinha')}{chk('lavanderia','Lavanderia')}{chk('escritorio','Escritório')}{chk('varanda','Varanda ou área gourmet')}</fieldset>
  <fieldset className="choices compact program-padrao" disabled={unknown}><legend>Padrão pretendido</legend>{PADROES.map(p=><label className={`choice ${v.padrao===p?'selected':''}`} key={p}><span>{PADRAO_LABEL[p]}</span><input type="radio" name="arq-padrao" checked={v.padrao===p} onChange={()=>set('padrao',p)}/></label>)}</fieldset>
  <label className="unknown"><input type="checkbox" checked={unknown} onChange={e=>onChange(e.target.checked?{unknown:true}:{})}/>Ainda não sei os ambientes</label>
 </div>;
}
function Summary({rows,onEdit}){return <dl className="summary-list">{rows.map((row,i)=><div className={`summary-row ${row.id?'':'derived'}`} key={`${row.id}-${i}`}><dt>{row.label}</dt><dd>{row.value}</dd>{row.id&&<button type="button" className="edit-button" aria-label={`Editar ${row.label}`} onClick={()=>onEdit(row.id)}><PencilSimple size={17}/></button>}</div>)}</dl>;}
// Q_PT (nomes das quantidades) vem de labels.mjs: o mesmo texto no detalhamento e no painel da maquete (R05).
const qUnit=s=>s.q_basis==='Q_HORAS'?'h':'m²';
// Porte acima do limite da estimativa automática: informação preservada, sem preço automático, avaliação humana, contato liberado.
const aboveLimit=pv=>pv.services.some(s=>s.reason===REASON_ABOVE_AUTOMATIC_LIMIT);
// R15: cupom de portador. O Worker confere o código (existência, estado, validade); o desconto é a regra de coupon.mjs.
// Código inválido ou consulta indisponível nunca bloqueia a estimativa-base nem a prévia sem cupom.
export const COUPON_EMPTY={input:'',data:null,state:'idle'};
const COUPON_FEEDBACK={invalid:COUPON_INVALID_MESSAGE,malformed:'Use de 3 a 32 letras, números ou hífen no código do cupom.',unavailable:'Não foi possível conferir o cupom agora. Tente de novo; a estimativa acima continua disponível.'};
function CouponBox({cupom,setCupom,onChanged}){
 const applied=cupom.state==='ok'&&cupom.data;
 async function aplicar(e){if(e)e.preventDefault();if(cupom.state==='checking'||!cupom.input.trim())return;setCupom(c=>({...c,state:'checking'}));
  const r=await fetchCoupon(cupom.input);onChanged();
  setCupom(c=>r.ok?{input:r.coupon.code,data:r.coupon,state:'ok'}:{...c,data:null,state:r.error==='invalid-code'?'malformed':r.error==='not-found'?'invalid':'unavailable'});}
 function remover(){setCupom(COUPON_EMPTY);onChanged();}
 return <details className="coupon-box" open={cupom.state!=='idle'||undefined}><summary>Tenho um cupom</summary>
  {applied?<><p className="coupon-applied" role="status">Cupom <strong>{cupom.data.code}</strong> aplicado. <button type="button" className="link-button" onClick={remover}>Remover cupom</button></p><p className="small-note">O desconto fica registrado quando você gera a prévia DEMELLO; o pedido e o resumo seguem o valor da prévia gerada.</p></>
   // Sem elemento form: o resultado já fica dentro do formulário da jornada (formulário aninhado faria o navegador enviar e
   // recarregar a página, perdendo as respostas). Enter no campo aplica o cupom e não envia a pergunta.
   :<div className="coupon-form" role="group" aria-label="Cupom"><label htmlFor="coupon-code">Código do cupom</label><input id="coupon-code" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} value={cupom.input} onChange={e=>setCupom({input:e.target.value,data:null,state:'editing'})} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();aplicar();}}}/><button type="button" className="secondary-button" onClick={()=>aplicar()} disabled={cupom.state==='checking'||!cupom.input.trim()}>{cupom.state==='checking'?'Conferindo…':'Aplicar cupom'}</button></div>}
  {COUPON_FEEDBACK[cupom.state]&&<p className="field-error" role="alert">{COUPON_FEEDBACK[cupom.state]}{cupom.state!=='unavailable'&&<> <button type="button" className="link-button" onClick={remover}>Remover cupom</button></>}</p>}
 </details>;
}
export function Result({answers,isPreview,cupom=COUPON_EMPTY,setCupom=()=>{},onEmitted=()=>{}}){
 const held=safetyHold(answers),missing=missingData(answers);
 const payload=packageForCRMv2(answers);
 const pv=payload.pricing_preview;
 const calc=pv.services.filter(s=>s.status==='CALCULATED');
 const archRet=architectureReturn(answers),reformNote=answers.route==='build'&&answers.CA1===REFORMA?'Reforma sem aumento de área: só calculamos quando há dados suficientes para o serviço escolhido. Quando não há, a equipe avalia o caso — nenhuma área nova é presumida.':null;
 const notes=<>{archRet&&<ArchitectureReturn ret={archRet} combined={(answers.services??[]).length>1}/>}{reformNote&&<p className="small-note">{reformNote}</p>}</>;
 const [pState,setPState]=useState('idle');
 const [pRecord,setPRecord]=useState(null);
 const [pngUrl,setPngUrl]=useState('');
 const [pngState,setPngState]=useState('idle');
 useEffect(()=>()=>{if(pngUrl)URL.revokeObjectURL(pngUrl);},[pngUrl]);
 const emKey=useRef(null),issuing=useRef(false),pngBusy=useRef(false),lifetime=useRef({active:true,generation:0});
 useEffect(()=>{lifetime.current.active=true;return()=>{lifetime.current.active=false;lifetime.current.generation++;};},[]);
 // Antes da emissão: oferta do cupom consultado sobre a estimativa da tela. Depois: o que o registro emitido gravou.
 const offer=cupom.state==='ok'?safeOffer(pv,cupom.data):null;
 const shown=pRecord?commercialLines(pRecord.preview&&pRecord.preview.commercial):commercialLines(publicFromOffer(offer));
 // Trocar ou remover o cupom depois de uma prévia abre caminho para uma nova; a anterior deixa de seguir no pedido.
 function couponChanged(){if(issuing.current)return;lifetime.current.generation++;pngBusy.current=false;setPngUrl('');setPngState('idle');setPState('idle');setPRecord(null);onEmitted(null);}
 // A emissão já confirmada é independente da imagem local. Retentar o PNG nunca consulta o Worker.
 async function gerarPng(record=pRecord){
  if(!record||pngBusy.current||!lifetime.current.active)return;
  pngBusy.current=true;const generation=lifetime.current.generation;setPngState('generating');
  try{
   const blob=await renderPreviewPng(record);
   if(!lifetime.current.active||generation!==lifetime.current.generation)return;
   setPngUrl(URL.createObjectURL(blob));setPngState('ready');
  }catch{if(lifetime.current.active&&generation===lifetime.current.generation)setPngState('error');}
  finally{if(generation===lifetime.current.generation)pngBusy.current=false;}
 }
 async function gerarPrevia(){
  if(issuing.current||pRecord)return;
  const owner={};issuing.current=owner;const generation=lifetime.current.generation;
  setPState('issuing');
  try{
  const cs=caseSummaryFromRows(payload.summary,pv.services.map(serviceName));
  const coupon=cupom.state==='ok'?cupom.data:null;
  // R15: uma chave por emissão nova; a mesma só quando o visitante repete após falha técnica com o mesmo pedido.
  // A assinatura cobre tudo o que muda o corpo (inclusive o valor apresentado e a revisão do fator): corpo novo, chave nova.
  const sig=JSON.stringify([payload.pricing_inputs,cs,pv.total_demello,pv.factor_config_revision,coupon&&coupon.code,coupon&&coupon.revision]);
  if(!emKey.current||emKey.current.sig!==sig)emKey.current={sig,key:newEmissionKey()};
  const r=await issuePreview(payload.pricing_inputs,cs,{presented:pv,couponCode:coupon?coupon.code:undefined,coupon,emissionKey:emKey.current.key});
  if(!lifetime.current.active||generation!==lifetime.current.generation)return;
  if(!(r.status===0||r.status>=500))emKey.current=null;
  // R15: cupom deixou de valer ou mudou: nada é reemitido sozinho; o visitante confere o novo valor ou remove o código.
  if(!r.ok&&r.couponInvalid){setCupom(c=>({...c,data:null,state:'invalid'}));setPState('idle');return;}
  if(!r.ok&&r.couponChanged){const f=coupon?await fetchCoupon(coupon.code):{ok:false};setCupom(c=>f.ok?{input:f.coupon.code,data:f.coupon,state:'ok'}:{...c,data:null,state:'invalid'});setPState('coupon_changed');return;}
  // R4: configuração comercial mudou: busca a nova; a tela recalcula e o visitante confere antes de gerar de novo.
  if(!r.ok&&r.factorChanged){await refreshFactorConfig({endpoint:PREVIEW_ENDPOINT});setPState('factor_changed');return;}
  if(!r.ok){setPState(r.outdated?'outdated':'error');return;}
  setPRecord(r.record);onEmitted({record:r.record,coupon});setPState('ready');if(issuing.current===owner)issuing.current=false;
  await gerarPng(r.record);
  }finally{if(issuing.current===owner)issuing.current=false;}
 }
 if(isPreview&&pv.status==='CALCULATED'){
  return <div className="result-card">
   <span className="eyebrow">{shown?'ESTIMATIVA INICIAL DEMELLO COM CUPOM':'ESTIMATIVA INICIAL DEMELLO'}</span>
   <p className="investment">{shown?shown.final:brlStr(pv.total_demello)}</p>
   {shown&&<p className="coupon-offer">Valor-base {shown.base} · Cupom {shown.code} ({shown.benefit}): − {shown.discount}</p>}
   <ul className="result-services" aria-label="Valor DEMELLO por serviço">{calc.map(s=>{const refs=referenceEntries(s.references);return <li key={s.service}>
    <div className="rs-line"><span className="rs-name">{serviceName(s)}</span><strong className="rs-price">{brlStr(s.demello.total)}</strong></div>
    {refs.length>0&&<p className="rs-refs">Referências públicas consultadas: {refs.map(r=>`${r.label} ${brlStr(r.total)}`).join(' · ')}</p>}
   </li>;})}</ul>
   {calc.some(s=>s.pricing_context?.foundations_included)&&<p className="small-note">O projeto estrutural contempla estrutura e fundações.</p>}
   <p>{NEXT_STEP}</p>
   <details className="pricing-breakdown"><summary>Como chegamos a esse valor</summary>
    <ul>{calc.map(s=><li key={s.service}><strong>{serviceName(s)}</strong> · {Q_PT[s.q_basis]??s.q_basis} {s.q} {qUnit(s)}{s.q_fundacao!=null?` · área de projeção ${s.q_fundacao} m²`:''}</li>)}</ul>
    {notes}
    <p className="small-note">Estimativa calculada a partir da referência pública aplicável e da metodologia DEMELLO. Não é proposta, contrato nem garantia de preço; o escopo final é confirmado pela equipe.</p>
   </details>
   <CouponBox cupom={cupom} setCupom={setCupom} onChanged={couponChanged}/>
   <div className="preview-issue">
    {pState!=='ready'&&<button type="button" className="secondary-button" disabled={pState==='issuing'} onClick={gerarPrevia}>{pState==='issuing'?'Gerando prévia…':'Gerar prévia DEMELLO'}</button>}
    {pState==='error'&&<p className="field-error" role="alert">Não foi possível gerar a prévia agora. A estimativa acima continua disponível.</p>}
    {pState==='factor_changed'&&<p className="field-error" role="alert">{FACTOR_CHANGED_MESSAGE}</p>}
    {pState==='coupon_changed'&&<p className="field-error" role="alert">{COUPON_CHANGED_MESSAGE}</p>}
    {pState==='outdated'&&<div className="field-error" role="alert"><p>{OUTDATED_MESSAGE}</p><button type="button" className="secondary-button" onClick={()=>window.location.reload()}>Recarregar a página</button></div>}
    {pState==='ready'&&pRecord&&<div className="preview-ready" role="status">
     <p>Prévia emitida · código <strong>{pRecord.verification_code}</strong></p>
     {shown?<p className="small-note">Cupom {shown.code} registrado na prévia: valor-base {shown.base}, desconto − {shown.discount}, total {shown.final}.</p>:<p className="small-note">Valor registrado na prévia: {brlStr(pRecord.preview.pricing.total_demello)}.</p>}
     <p className="small-note">Registro verificável em {VERIFY_DISPLAY}. A imagem é uma representação da prévia registrada — não é proposta, contrato nem orçamento de obra.</p>
     {pngState==='generating'&&<p className="small-note">Gerando imagem PNG…</p>}
     {pngState==='error'&&<><p className="field-error" role="alert">A prévia foi emitida. Não foi possível gerar apenas a imagem PNG; o código e o valor registrado continuam disponíveis.</p><button type="button" className="secondary-button" onClick={()=>gerarPng()}>Tentar gerar PNG novamente</button></>}
     {pngState==='ready'&&pngUrl&&<a className="secondary-button" href={pngUrl} download={`demello-previa-${pRecord.verification_code}.png`} onClick={()=>tracking.previewDownload(answers)}><DownloadSimple size={20}/>Baixar prévia</a>}
    </div>}
   </div>
  </div>;
 }
 return <div className={`result-card ${held?'needs-review':''}`}>
  {held?<><h2>Esse caso precisa de avaliação antes de uma estimativa.</h2><p>Procure a equipe DEMELLO para avaliar o caso. Esta interface não confirma a segurança do imóvel.</p></>
   :aboveLimit(pv)?<><h2>Esse porte pede avaliação da equipe.</h2><p>Suas informações estão guardadas. Primeiro, a equipe avalia o caso. Depois, ela volta com escopo e valor.</p>{notes}<p>{NEXT_STEP}</p></>
   :isPreview?<><h2>Ainda não dá para calcular uma estimativa automática.</h2>{notes}<p>{NEXT_STEP}</p></>
   :<><h2>{missing.length?'Falta confirmar:':'O escopo precisa ser confirmado antes da estimativa.'}</h2>{missing.length>0&&<ul>{missing.map(x=><li key={x}>{x}</li>)}</ul>}{notes}</>}
 </div>;}

// Tela baixa: se o Continuar preso embaixo cobrir o campo que acabou de abrir, a página sobe só o que falta.
function revealField(field,panel){
 const bar=field&&panel.querySelector(':scope > .actions');
 if(bar)window.scrollBy({top:hiddenBelow(field.getBoundingClientRect(),bar.getBoundingClientRect()),behavior:'instant'});
}
export function App(){
 const [init]=useState(()=>initialState(typeof window!=='undefined'?window.location.search:''));
 const [deeplink]=useState(()=>deeplinkInfo(typeof window!=='undefined'?window.location.search:''));
 const [acquisition]=useState(()=>readAcquisition(typeof window!=='undefined'?window.location.search:''));
 const entries=useRef({first:true,byRoute:{}});
 const estimateRedirect=useRef(null);
 // Histórico do navegador (P01): cada pergunta nova vira uma entrada; Voltar/Avançar trocam só a pergunta, sem apagar respostas.
 const nav=useRef({last:null,popping:false,replace:false,key:'',session:newSession()});
 const [id,setId]=useState(init.id),[answers,setAnswers]=useState(init.answers),[history,setHistory]=useState(init.history),[modal,setModal]=useState(null),[expanded,setExpanded]=useState(false),[peek,setPeek]=useState(null),[aux,setAux]=useState(false),[submitted,setSubmitted]=useState(false),[error,setError]=useState(''),[copied,setCopied]=useState(false);
 const [sendState,setSendState]=useState('idle'),[sendResult,setSendResult]=useState(null),[hp,setHp]=useState('');
 const sendAttempt=useRef(0);
 const mode='preview';
 // R4: configuração comercial ativa do fator. Na abertura consulta o Worker; se a revisão mudou, a tela recalcula.
 const [,setFactorRev]=useState(0);
 useEffect(()=>{const off=onFactorConfig(()=>setFactorRev(n=>n+1));refreshFactorConfig({endpoint:PREVIEW_ENDPOINT});return off;},[]);
 const heading=useRef(null),panel=useRef(null),fileInput=useRef(null),photoRef=useRef([]),sentPayload=useRef(null);
 // R15: cupom digitado/consultado e a última prévia emitida (o pedido e o resumo levam a oferta DESSE registro).
 const [cupom,setCupom]=useState(COUPON_EMPTY),emitted=useRef(null);
 const leadPayload=()=>attachCommercialOffer(packageForCRMv2(answers),emitted.current);
 function sendCase(payload){
  const attempt=++sendAttempt.current;
  setSendState('sending');
  submitToCRM(withAcquisition(payload,acquisition),hp).then(r=>{
   if(r.ok)tracking.submissionAccepted({answers:payload.answers,sendResult:r,contactValid:valid('X4',{contact:payload.contact}),mode});
   if(attempt!==sendAttempt.current)return;
   if(!r.ok)tracking.submissionFailed(payload.answers,r,attempt);
   setSendResult({...r,pricingStatus:payload.pricing_preview?.status});
   setSendState(r.ok?'sent':'error');
  });
 }
 const node=nodes[id],sqError=answers.request_intent==='scope_question'?scopeQuestionError(answers.scope_question):null,key=keyOf(id),value=answers[key],rows=summary(answers).map(row=>row.label==='Serviços também informados'?{...row,value:row.value.split(' · ').map(value=>DISPLAY_LABELS[value]??value).join(' · ')}:row),home=id==='HOME',canContinue=valid(id,answers)&&(id!=='X4'||canSend(answers,mode))&&!id.startsWith('X3'),resultStep=id==='X3A'||id==='X3B',project=isProject(answers),suggesting=id==='CA7'&&answers.services?.includes('Não sei quais preciso');
 // Avanço sozinho: `picked` esconde o Continuar enquanto a opção recém-tocada aparece marcada; `settle` protege a tela nova do clique duplo.
 const [watch]=useState(createPointerWatch),pending=useRef(0),settle=useRef(false),[picked,setPicked]=useState(false);
 // Cômodos: o último posto (a maquete mostra o andar dele) e o fechamento da casa antes da próxima pergunta.
 const [room,setRoom]=useState(null),[closing,setClosing]=useState(false),rooms=node.type==='rooms';
 // No celular a pergunta dos ambientes vira uma decisão por vez, com a maquete ocupando a tela.
 const celular=useMedia('(max-width:900px)'),[passo,setPasso]=useState(0),passos=rooms&&celular?passosDe(tipoDe(answers.property),node.modo).filter(p=>p.id!=='padrao'||node.modo!=='novo'||!answers.CA_COM_HOJE?.ok):[],p1=passos[Math.min(passo,passos.length-1)]??null,ultimo=passo>=passos.length-1;
 const types=['area','hours','text','story','contact'].includes(node.type),waitsPick=picksOne(node)||node.type==='location'||suggesting,showContinue=(!waitsPick||canContinue)&&!picked;
 nav.current.key=navKey(id,history);
 useEffect(()=>{
  const n=nav.current,{session}=n;
  const onPop=e=>{
   const snap=readSnapshot(e.state,nodes);
   if(!snap)return;
   const off=staleOffset(snap,session);
   if(off!==0){window.history.go(off);return;}
   n.last=snap;
   if(navKey(snap.id,snap.history)===n.key)return;
   n.popping=true;
   setId(snap.id);setHistory(snap.history);setSubmitted(false);setExpanded(false);
  };
  window.addEventListener('popstate',onPop);
  return()=>window.removeEventListener('popstate',onPop);
 },[]);
 // No mesmo instante da tela nova: se o registro viesse depois da pintura, quem voltasse logo em seguida sairia da calculadora.
 useLayoutEffect(()=>{
  const n=nav.current;
  if(n.popping){n.popping=false;return;}
  const base={id,history,session:n.session};
  if(n.last===null){n.last=snapshot({...base,depth:0,prevId:null});window.history.replaceState(n.last,'');return;}
  if(n.replace){n.replace=false;n.last=snapshot({...base,depth:n.last.depth,prevId:n.last.prevId});window.history.replaceState(n.last,'');return;}
  const prevId=n.last.id;
  n.last=snapshot({...base,depth:n.last.depth+1,prevId});
  window.history.pushState(n.last,'');
 },[navKey(id,history)]);
 useEffect(()=>{photoRef.current=answers.photos??[];},[answers.photos]);
 useEffect(()=>()=>photoRef.current.forEach(p=>URL.revokeObjectURL(p.url)),[]);
 useEffect(()=>{
  const field=opensOnField(node,valid(id,answers))?panel.current?.querySelector('#measure,#story'):null;
  (field??heading.current)?.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});revealField(field,panel.current);setError('');setCopied(false);setPicked(false);setClosing(false);setRoom(null);setPasso(nodes[id].type==='rooms'&&answers[id]?.ok?99:0);
  const el=panel.current;let calm=0;
  if(settle.current&&el){settle.current=false;el.style.pointerEvents='none';calm=setTimeout(()=>{el.style.pointerEvents='';},SETTLE);}
  return()=>{clearTimeout(pending.current);clearTimeout(calm);if(el)el.style.pointerEvents='';};
 },[id]);
 // Voltou a uma pergunta de ambientes que tinha pulado: ela abre de novo, do começo.
 useEffect(()=>{if(rooms&&!answers[id]&&tipoDe(answers.property))setAnswers(a=>openRooms({...a,[roomTarget(id,a)]:montar()},id));},[id,rooms]);
 // Celular: o teclado encolhe a área visível sem avisar a página. Se ele cobrir o campo em uso, a página sobe até o campo.
 useEffect(()=>{
  const vv=window.visualViewport;if(!vv)return undefined;
  const show=()=>{const el=document.activeElement;if(!el?.matches?.('.question-panel :is(input:not([type=radio],[type=checkbox]),textarea)'))return;if(fieldHidden(el.getBoundingClientRect(),vv))el.scrollIntoView({block:'center'});};
  vv.addEventListener('resize',show);return()=>vv.removeEventListener('resize',show);
 },[]);
 // Mensuração (adaptador neutro; só parâmetros controlados; deduplicada — ver src/tracking.mjs e docs/MENSURACAO_FUNIL.md).
 useEffect(()=>{tracking.pageView();},[]);
 useEffect(()=>{const route=answers.route;if(!route||id!==starts[route])return;let rec=entries.current.byRoute[route];if(!rec){const first=entries.current.first;entries.current.first=false;const entry=first&&deeplink&&deeplink.route===route?'deeplink':answers.redirectedFrom?'redirect':'manual';rec={entry,service:entry==='deeplink'?deeplink.analyticsService:null};entries.current.byRoute[route]=rec;}tracking.situation({route,entry:rec.entry,service:rec.service??undefined,step:id});},[id,answers.route]);
 useEffect(()=>{
  const route=answers.route;
  const entry=estimateRedirect.current===route||answers.redirectedFrom?'redirect':deeplink?.route===route?'deeplink':'manual';
  tracking.stepViewed(id,route,entry);
 },[id,answers.route,answers.redirectedFrom,deeplink]);
 useEffect(()=>{if(id==='X3A'||id==='X3B')tracking.result(answers,id,mode);},[id]);
 useEffect(()=>{tracking.contactReached(answers,{id,submitted});},[id,submitted,answers.route,answers.request_intent]);
 const release=photos=>(photos??[]).forEach(p=>URL.revokeObjectURL(p.url));
 function change(value){if(id==='HOME'&&value!==answers.route)release(answers.photos);setAnswers(a=>updateAnswer(a,id,value));if(id!=='X4')setHistory(h=>h.filter(x=>!x.startsWith('X')));setSubmitted(false);setSendState('idle');setError('');}
 function go(a){const result=advanceJourney(id,a,mode);setAnswers(result.answers);setHistory(h=>result.answers.route!==a.route?['HOME']:[...h,id]);setId(result.id);setExpanded(false);}
 // Opção tocada numa pergunta de resposta única: marca, deixa ver e abre a próxima. Tocar na que já estava marcada também avança.
 function pick(value){
  const a=updateAnswer(answers,id,value);
  if(!valid(id,a))return;
  const run=()=>{settle.current=true;go(a);},wait=pickDelay(nodes[advanceJourney(id,a,mode).id]);
  clearTimeout(pending.current);
  if(!wait){run();return;}
  setPicked(true);pending.current=setTimeout(run,wait);
 }
 // "Ainda não sei" é um botão: grava a mesma resposta de antes e segue.
 // Nas perguntas da área da obra, quem não sabe a área monta a obra pelos ambientes (depois de dizer o tipo dela).
 function dontKnow(){const monta=canBuildArea(id,answers);if(monta)carregaAmbientes();const v=monta?montar():{value:'',unknown:true};change(v);settle.current=true;go(updateAnswer(answers,id,v));}
 function skipRooms(){go(updateAnswer(answers,roomTarget(id,answers),{value:'',unknown:true}));}
 function patch(values){setAnswers(a=>({...a,...values}));setSubmitted(false);setSendState('idle');setError('');}
 function chooseIntent(intent){if(!resultStep||!isIntentAllowed(answers,intent,mode))return;const a={...answers,request_intent:intent,estimate_state:estimateState(answers,mode),lead_stage:LEAD_STAGE[intent]};if(answers.request_intent!==intent)delete a.scope_question;const result=advance(id,a,mode);setAnswers(result.answers);setHistory(h=>[...h,id]);setId(result.id);setExpanded(false);}
 function next(e){e.preventDefault();if(!canContinue)return;if(id==='X4'){if(sendState==='sending')return;const snapshot=leadPayload();sentPayload.current=snapshot;setSubmitted(true);sendCase(snapshot);return;}clearTimeout(pending.current);if(p1&&!ultimo){segue();return;}if(rooms){setClosing(true);const quieto=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;pending.current=setTimeout(()=>go(answers),quieto?0:CLOSE_HOUSE);return;}go(answers);}
 // Passo a passo dos ambientes: escolha única mostra a marca e abre o passo seguinte; o último fecha a pergunta.
 function segue(){const el=panel.current;if(el){el.style.pointerEvents='none';setTimeout(()=>{el.style.pointerEvents='';},SETTLE);}setPasso(n=>Math.min(n,passos.length-1)+1);}
 function tocou(){if(!p1||ultimo)return;clearTimeout(pending.current);setPicked(true);pending.current=setTimeout(()=>{setPicked(false);segue();},ROOM_PICK);}
 function back(){
  if(p1&&passo>0){clearTimeout(pending.current);setPicked(false);setPasso(n=>Math.min(n,passos.length-1)-1);return;}
  if(!history.length)return;
  clearTimeout(pending.current);setPicked(false);
  const n=nav.current;
  // Entrada anterior do navegador = pergunta anterior: usa o próprio histórico (a pilha do navegador fica alinhada).
  if(backMode({last:n.last,history})==='browser'){window.history.back();return;}
  n.replace=true;setId(history.at(-1));setHistory(h=>h.slice(0,-1));setSubmitted(false);setExpanded(false);
 }
 function edit(target){const path=routeNodes(answers),index=path.indexOf(target);setHistory(target==='HOME'?[]:['HOME',...path.slice(0,Math.max(0,index))]);setId(target);setSubmitted(false);setExpanded(false);}
 function reset(){release(answers.photos);setAnswers({});setId('HOME');setHistory([]);setSubmitted(false);setSendState('idle');setSendResult(null);setHp('');sentPayload.current=null;setCupom(COUPON_EMPTY);emitted.current=null;setExpanded(false);setAux(false);setModal(null);}
 function redirect(route,preset={}){estimateRedirect.current=route;release(answers.photos);setAnswers(a=>({...switchRoute(a,route,{redirect:id==='S1'}),...preset}));setHistory(['HOME']);setId(starts[route]);setAux(false);setSubmitted(false);}
 async function addPhotos(e){
   const files=Array.from(e.target.files??[]);e.target.value='';const next=[...(answers.photos??[])];let issue='';
   for(const file of files){if(!['image/jpeg','image/png','image/webp'].includes(file.type)){issue='Use fotos JPG, PNG ou WebP.';continue;}if(file.size>8*1024*1024){issue='Cada foto pode ter até 8 MB.';continue;}if(next.length>=6){issue='Você pode adicionar até 6 fotos nesta demonstração.';break;}next.push({name:file.name,size:file.size,type:file.type,url:URL.createObjectURL(file)});}
   patch({photos:next});setError(issue);
 }
 function removePhoto(index){const photos=answers.photos??[];URL.revokeObjectURL(photos[index].url);patch({photos:photos.filter((_,i)=>i!==index)});}
 function download(){const payload=sentPayload.current??leadPayload();const text=buildClientSummary(payload);const url=URL.createObjectURL(new Blob([`\uFEFF${text}`],{type:'text/plain;charset=utf-8'}));const anchor=document.createElement('a');anchor.href=url;anchor.download='demello-resumo-do-seu-caso.txt';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function copy(){try{await navigator.clipboard.writeText(rows.map(r=>`${r.label}: ${r.value}`).join('\n'));setCopied(true);}catch{setError('Selecione o texto do resumo para copiar.');}}
 const selectCards=()=>{const multi=node.type==='multi';return <fieldset aria-describedby={multi?undefined:'pick-help'} onPointerDown={watch.down} onKeyDown={watch.key} className={`choices ${home?'entry-grid':''} ${node.options.length>5&&!home?'compact':''} ${id==='S1'?'service-grid':''}`}><legend className="sr-only">{node.title}</legend>{node.options.map(option=><label className={`choice ${(multi?value?.includes(option.value):value===option.value)?'selected':''}`} key={option.value} onMouseEnter={home?()=>setPeek(option.value):undefined} onMouseLeave={home?()=>setPeek(null):undefined}><span>{home?<><strong>{option.label}</strong><small>{descriptions[option.value]}</small></>:option.label}</span><input type={multi?'checkbox':'radio'} name={id} checked={multi?!!value?.includes(option.value):value===option.value} onChange={()=>change(multi?toggle(value,option.value,id==='REG_C4'?'Não sei/não tenho agora':id==='CA7'?'Não sei quais preciso':undefined):option.value)} onClick={multi?undefined:()=>{if(watch.take())pick(option.value);}}/></label>)}</fieldset>;};
 const stage=home?0:id==='X4'?3:id.startsWith('X3')?2:id==='X1'?1:1;
 const caseSent=id==='X4'&&submitted&&sendState==='sent';
 const followUpHref=caseSent
   ? postSubmitWhatsAppHref(sendResult?.pricingStatus,sendResult?.submission_id)
   : null;
 return <div className={`app-shell global-v1 ${home?'is-entry':''}`}>
 <a className="skip-link" href="#question">Ir para a pergunta</a>
 <header className="site-header"><a href="/" aria-label="DEMELLO — página inicial"><img src="/assets/images/logo-branca.png" alt="DEMELLO Engenharia"/></a><span>CALCULAR ESTIMATIVA</span><a className="site-link" href="/" aria-label="Voltar ao site"><span>Voltar ao site</span></a></header>
 <div className="workspace"><main className="question-panel" id="question" data-state={id} ref={panel}>
 {!home&&<div className="section-label"><button type="button" className="icon-button" onClick={back} aria-label="Voltar à pergunta anterior"><ArrowLeft size={18}/></button><span>{routes[answers.route]}</span></div>}
 <h1 id="question-title" tabIndex={-1} ref={heading}>{p1?p1.titulo:titleOf(id,answers)}</h1>
 {p1&&<p className="rooms-step"><span>{titleOf(id,answers).replace('?','')} · {Math.min(passo,passos.length-1)+1} de {passos.length}</span><b aria-hidden="true">{areaDaResposta(value,node.modo)} m²</b></p>}
 {home&&<p className="helper entry-helper" id="pick-help">Escolha o que mais se aproxima do seu caso. Não precisa saber o nome técnico. A próxima pergunta abre sozinha.<span className="sr-only"> Pelo teclado, confirme com Enter.</span></p>}
 {!home&&(picksOne(node)||node.type==='location'||id==='CA5')&&<p className="helper pick-help" id="pick-help">{node.type==='location'?'Escolha a UF e, na lista, o município.':id==='CA5'?'Escolha ou digite.':'Escolha uma opção.'} A próxima pergunta abre sozinha.<span className="sr-only"> Pelo teclado, confirme com Enter.</span></p>}
 {node.type==='multi'&&!suggesting&&<p className="helper">Pode marcar mais de uma opção.</p>}
 {id==='SUP1'&&<p className="helper">Consultoria é apoio técnico pontual; mentoria é acompanhamento para você aprender e se desenvolver. Nenhuma das duas é execução de projeto nem gera ART automaticamente.</p>}
 {id==='S1'&&value?.some(s=>HOURLY.includes(s))&&<p className="helper">Consultoria e mentoria técnica são apoio por hora: não são execução de projeto nem geram ART automaticamente.</p>}
 {id==='P2'&&<p className="helper">Não precisa saber o nome técnico. Explique do seu jeito ou envie uma foto.</p>}
 {id==='S3'&&answers.services?.includes('Arquitetura')&&<p className="helper" id="measure-help">Para a arquitetura, é a área construída pretendida do projeto. Não sabe? Marque “Ainda não sei”: perguntamos o terreno e o que você imagina para a casa, e estimamos uma área de referência para o orçamento.</p>}
 {id==='ARQ_PROG'&&<p className="helper">Conte o que você imagina — é só para estimar a área, não é projeto. Se ainda não sabe, marque “Ainda não sei os ambientes”.</p>}
 {id==='Q_TERR_ARQ'&&<p className="helper" id="measure-help">O terreno ajuda a estimar uma faixa de referência para o orçamento. Não é potencial construtivo, e a construção normalmente não ocupa o terreno todo. Não sabe? Marque “Ainda não sei”.</p>}
 
 {id==='Q_TERR'&&<p className="helper" id="measure-help">Informe somente a área do terreno. Não usamos área construída, área nova nem volume no lugar dela.</p>}
 {id==='Q_ORC'&&<p className="helper" id="measure-help">É a área que o orçamento e o cronograma vão abranger. Orçamento e cronograma é um serviço contratado: não é esta estimativa nem o orçamento final da obra.</p>}
 {id==='Q_FUND'&&<p className="helper" id="measure-help">É a área que a construção ocupa no chão. Em um térreo, é igual à área construída; com mais de um pavimento, informe só a área do pavimento que toca o solo.</p>}
 {rooms&&!p1&&<p className="helper">{ajudaDe(tipoDe(answers.property),node.modo)}</p>}
 {id==='X1'&&<p className="helper">Confira as informações. Você pode editar qualquer resposta.</p>}
 <form id="question-form" onSubmit={next} noValidate>
 {['entry','single','multi'].includes(node.type)&&!suggesting&&selectCards()}
 {id==='S1'&&value?.includes('Outro')&&<label className="text-field contextual-field">Qual serviço?<input maxLength={180} placeholder="Nome do serviço que você procura" value={answers.otherService??''} onChange={e=>patch({otherService:e.target.value})}/><span className="small-note">Regularização e avaliação técnica seguem para suas rotas, com os dados compatíveis preservados.</span></label>}
 {id==='CA1'&&<div className="route-shortcuts"><span>Já construiu ou ampliou e falta a documentação?</span><button type="button" className="text-button" onClick={()=>redirect('regularize',{REG_R1:'B'})}>Regularização</button></div>}
 {id==='S1'&&<div className="route-shortcuts"><span>É outro tipo de atendimento?</span><button type="button" className="text-button" onClick={()=>redirect('regularize')}>Regularização</button><button type="button" className="text-button" onClick={()=>redirect('problem')}>Avaliação técnica</button></div>}
 {suggesting&&<section className="suggestions" aria-labelledby="suggestions-title"><h2 id="suggestions-title">Projetos que fazem sentido avaliar</h2><p>Sugestão ilustrativa com base no tipo de empreendimento e nos pavimentos informados. Ajuste e confirme; não é uma definição técnica do escopo.</p><fieldset className="choices"><legend className="sr-only">Ajustar projetos sugeridos</legend>{nodes.CA7.options.filter(o=>o.value!=='Não sei quais preciso').map(o=><label className={`choice ${(answers.confirmedSuggestions??suggestedServices(answers)).includes(o.value)?'selected':''}`} key={o.value}><span>{o.label}</span><input type="checkbox" checked={(answers.confirmedSuggestions??suggestedServices(answers)).includes(o.value)} onChange={()=>patch({confirmedSuggestions:toggle(answers.confirmedSuggestions??suggestedServices(answers),o.value),suggestionConfirmed:false})}/></label>)}</fieldset><button type="button" className="secondary-button" disabled={!(answers.confirmedSuggestions??suggestedServices(answers)).length} onClick={()=>go({...answers,confirmedSuggestions:answers.confirmedSuggestions??suggestedServices(answers),suggestionConfirmed:true})}>{answers.suggestionConfirmed?<><Check size={18}/>Seleção confirmada</>:'Confirmar projetos para avaliação'}</button><button type="button" className="text-button" onClick={()=>change([])}>Voltar à seleção de projetos</button></section>}
 {node.type==='location'&&<LocationPicker value={value} onChange={change} onPicked={pick}/>}
 {rooms&&value&&<RoomsForm value={value} modo={node.modo} passo={p1?.id??null} onPicked={tocou} onChange={(v,k)=>{change(v);setRoom(k&&node.modo==='novo'?`novo-${k}`:k);}}/>}
 {rooms&&!p1&&<div className="route-shortcuts"><span>Prefere não escolher agora?</span><button type="button" className="text-button" onClick={skipRooms}>Seguir sem a área</button></div>}
 {node.type==='program'&&<ProgramForm value={value} onChange={change}/>}
 {['area','integer','hours'].includes(node.type)&&<div className="area-fields">{node.type==='integer'&&<fieldset className="choices floor-picks" aria-describedby="pick-help" onPointerDown={watch.down} onKeyDown={watch.key}><legend className="sr-only">{node.title}</legend>{FLOOR_PICKS.map(n=>{const on=value?.unknown!==true&&value?.value===n,v={value:n,unknown:false};return <label className={`choice ${on?'selected':''}`} key={n}><span>{n}</span><input type="radio" name={id} checked={on} onChange={()=>change(v)} onClick={()=>{if(watch.take())pick(v);}}/></label>;})}</fieldset>}<label htmlFor="measure" id="measure-label">{node.type==='integer'?`Mais de ${FLOOR_PICKS.length}? Digite o número`:(node.label??'Área informada')}</label><div className="measure"><input id="measure" autoComplete="off" enterKeyHint="go" aria-labelledby="question-title measure-label" aria-describedby="measure-help" inputMode={node.type==='integer'?'numeric':'decimal'} maxLength={node.type==='integer'?3:14} placeholder={node.type==='integer'?'Ex.: 2':node.type==='hours'?'Ex.: 5':'0,00'} value={value?.value??''} onChange={e=>change({value:e.target.value,unknown:false})}/>{node.type==='area'&&<span>m²</span>}{node.type==='hours'&&<span>h</span>}</div>{node.type!=='hours'&&<button type="button" className={`secondary-button unknown-button ${value?.unknown?'selected':''}`} onClick={dontKnow}>{value?.unknown&&<Check size={18}/>}{id.startsWith('REG_')?'Não sei':'Ainda não sei'}{value?.unknown&&<span className="sr-only"> (sua resposta)</span>}</button>}{value?.value&&!canContinue&&<p className="field-error">{node.type==='integer'?'Informe um número inteiro entre 1 e 200.':areaZeroValid(id)?'Use um número igual ou maior que zero, sem separador de milhar e com até duas casas decimais.':'Use um valor maior que zero, sem separador de milhar, com até duas casas decimais.'}</p>}</div>}
 {['text','story'].includes(node.type)&&<><label className="text-field" htmlFor="story">{node.type==='story'?'Seu relato':id==='HRS_CTX'?'O que você precisa?':'O que está acontecendo?'}</label><textarea id="story" rows={3} maxLength={node.type==='story'?600:280} placeholder={node.type==='story'?'Conte em poucas palavras...':'Uma frase é suficiente.'} value={value??''} onChange={e=>change(e.target.value)}/><div className="character-count">{value?.length??0}/{node.type==='story'?600:280}</div></>}
 {id==='P2'&&<div className="photos"><input className="sr-only" ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple aria-label="Selecionar fotos opcionais" onChange={addPhotos}/><button type="button" className="secondary-button" onClick={()=>fileInput.current?.click()}><Plus size={20}/>Adicionar fotos</button><p className="small-note">Opcional · Até 6 fotos JPG, PNG ou WebP, de até 8 MB cada. As imagens ficam apenas nesta página, sem envio ou análise automática.</p>{!!answers.photos?.length&&<ul className="photo-list">{answers.photos.map((p,i)=><li key={p.url}><img src={p.url} alt={`Foto anexada: ${p.name}`}/><span>{p.name}</span><button type="button" className="icon-button" aria-label={`Remover foto ${i+1}`} onClick={()=>removePhoto(i)}><X size={18}/></button></li>)}</ul>}<p className="examples">Exemplos: “Apareceu uma rachadura depois da reforma.” · “Quero tirar uma parede.” · “Tem água aparecendo no teto.” · “Quero avaliar o imóvel antes de comprar.”</p></div>}
 {id==='X1'&&<div className="review-summary"><Summary rows={rows} onEdit={edit}/></div>}
 {(id==='X3A'||id==='X3B')&&<Result answers={answers} isPreview={id==='X3A'} cupom={cupom} setCupom={setCupom} onEmitted={e=>{emitted.current=e;}}/>}
 {id==='X4'&&!submitted&&answers.request_intent==='scope_question'&&<div className="scope-question"><label className="text-field" htmlFor="scope-question">Qual é a sua dúvida?</label><textarea id="scope-question" rows={3} maxLength={SCOPE_QUESTION_MAX} placeholder="Uma ou duas frases bastam." aria-describedby="scope-question-count scope-question-error" aria-invalid={!!(sqError&&answers.scope_question)} value={answers.scope_question??''} onChange={e=>patch({scope_question:e.target.value})}/><div id="scope-question-count" className="character-count">{(answers.scope_question??'').length}/{SCOPE_QUESTION_MAX} · limite de {SCOPE_QUESTION_MAX} caracteres</div><p id="scope-question-error" className="field-error" role="alert">{sqError&&answers.scope_question?SCOPE_QUESTION_MESSAGE[sqError]:''}</p></div>}
 {id==='X4'&&!submitted&&<><p className="helper">Seu nome e pelo menos um meio de contato.</p><ContactFields value={value} onChange={change}/><div aria-hidden="true" style={{position:'absolute',width:1,height:1,overflow:'hidden',clip:'rect(0 0 0 0)',whiteSpace:'nowrap'}}><label>Não preencha este campo<input type="text" tabIndex={-1} autoComplete="off" value={hp} onChange={e=>setHp(e.target.value)}/></label></div><p className="small-note">Ao concluir, você envia estes dados e as respostas do seu caso para a DEMELLO Engenharia, que poderá usá-los para analisar seu caso e entrar em contato pelos meios informados. As fotos não são enviadas. {answers.request_intent==='scope_question'?'A sua dúvida segue junto com o caso. ':''}Veja Privacidade.</p></>}
 {id==='X4'&&submitted&&sendState==='sending'&&<div className="result-card" role="status" aria-live="polite"><p>Enviando as informações do seu caso…</p></div>}
 {caseSent&&<div className="result-card success" role="status">
   <Check size={36}/>
   <h2>{SENT_TITLE[answers.request_intent]??'Recebemos as informações do seu caso.'}</h2>
   <p>{SENT_TEXT[answers.request_intent]??SENT_TEXT.evaluation_only}</p>
   <button type="button" className="secondary-button" onClick={download}><DownloadSimple size={20}/>Baixar resumo do seu caso</button>
   {followUpHref&&<div className="post-submit-contact">
     <p id="post-submit-contact-hint">Quer adiantar a conversa?</p>
     <a className="secondary-button" href={followUpHref} target="_blank" rel="noopener"
       data-contact-placement="body" aria-describedby="post-submit-contact-hint">Falar agora no WhatsApp</a>
   </div>}
 </div>}
 {id==='X4'&&submitted&&sendState==='error'&&<div className="result-card needs-review" role="alert"><h2>Não foi possível enviar agora.</h2><p>Sua estimativa e o resumo continuam disponíveis. Tente enviar novamente ou fale com a DEMELLO pelos canais do site.</p><div className="actions"><button type="button" className="secondary-button" onClick={()=>sendCase(sentPayload.current)}>Tentar enviar novamente</button><button type="button" className="secondary-button" onClick={download}><DownloadSimple size={20}/>Baixar resumo do seu caso</button></div></div>}
 </form>
 {home&&<div className="auxiliary"><button type="button" className="text-button" onClick={()=>setAux(x=>!x)} aria-expanded={aux}>Meu caso é outro<ArrowRight size={18}/></button>{aux&&<div className="aux-content"><p>Use “Avaliar um problema” para relatar o que precisa entender, sem escolher um serviço técnico.</p><button className="secondary-button" onClick={()=>redirect('problem')}>Ir para Avaliar um problema<ArrowRight size={18}/></button></div>}</div>}
 {id==='REG_C4'&&<p className="small-note">Não precisa enviar os documentos agora.</p>}
 {error&&<p className="field-error" role="alert">{error}</p>}
 {(id==='X1'||id.startsWith('X3'))&&<button type="button" className="text-button copy-button" onClick={copy}>{copied?'Resumo copiado':'Copiar resumo'}</button>}
 <div className="actions">{!home&&!submitted&&<button className="back-button" onClick={back}><ArrowLeft size={19}/>Voltar</button>}{submitted?(sendState==='sending'?<button className="primary-button" disabled>Enviando…</button>:<button className="primary-button" onClick={reset}>Recomeçar<ArrowRight size={22}/></button>):resultStep?<div className="intent-actions" role="group" aria-label="Como você quer continuar">{allowedIntents(answers,mode).map((intent,i)=><button key={intent} type="button" className={i===0?'primary-button':'secondary-button'} onClick={()=>chooseIntent(intent)}>{INTENT_LABEL[intent]}{i===0&&<ArrowRight size={22}/>}</button>)}</div>:p1&&passo===0&&p1.escolha?<button type="button" className="text-button rooms-skip" onClick={skipRooms}>Seguir sem a área</button>:showContinue&&!p1?.escolha&&<button className="primary-button" type="submit" form="question-form" disabled={!canContinue}>{id==='X4'?SUBMIT_LABEL[answers.request_intent]??'Enviar meu caso':'Continuar'}<ArrowRight size={22}/></button>}</div>
 {!canContinue&&!resultStep&&!waitsPick&&<p className="continue-hint">{node.type==='story'?'Escreva um relato curto ou adicione uma foto.':node.type==='program'?'Preencha quartos, suítes, banheiros, garagem, pavimentos e padrão — ou marque “Ainda não sei os ambientes”.':node.type==='contact'?(sqError?SCOPE_QUESTION_MESSAGE[sqError]:contactHint(value)):['area','integer'].includes(node.type)?'Informe o valor ou toque em que ainda não sabe.':'Preencha a informação indicada para continuar.'}</p>}
 </main>
 <aside className={`case-panel ${expanded||(rooms&&celular)?'expanded':''} ${types?'is-typing':''} ${rooms?'is-rooms':''}`} aria-label="Resumo"><div className="case-heading"><h2>{home?'Seu caso, organizado.':project?'Seu projeto':'Seu caso'}</h2>{!home&&!expanded&&!rooms&&<LiveChip answers={answers}/>}{!home&&<button className="mobile-summary-toggle" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded} aria-controls="case-body">{/* No celular a maquete fica sempre à vista; aqui abrem os controles dela, os valores e as respostas */}{expanded?'Voltar à pergunta':'Ver detalhes'}<CaretDown size={18}/></button>}{rooms&&<p className="rooms-area">Área pela soma dos ambientes. Não é projeto.</p>}</div>{home?<p className="entry-summary-intro">Suas escolhas vão formar o escopo da sua estimativa.</p>:<p className="case-subtitle">{routes[answers.route]}</p>}<div className="case-body" id="case-body"><LivePlan answers={answers} expanded={expanded||home||rooms} always={home||project} demo={home} rooms={rooms&&!closing} room={room} focus={home?(peek??answers.route??null):null}/>{home?<div className="entry-promise"><ClipboardText size={38}/><div><strong>Primeiro, a estimativa.<br/> Depois, seu contato.</strong><p>Alguns casos precisam de avaliação técnica antes do valor.</p></div></div>:<details className="case-answers"><summary>Suas respostas</summary><Summary rows={rows} onEdit={edit}/></details>}</div></aside>
 </div>
 <footer className="site-footer"><ol className="progress" aria-label="Etapas">{['Seu caso','Escopo','Estimativa',...(home?[]:['Contato'])].map((label,i)=><li key={label} className={`${i===stage?'active':''} ${i<stage?'done':''}`} aria-current={i===stage?'step':undefined}><span className="step-number">{i<stage?<Check size={12}/>:i+1}</span><span>{label}</span></li>)}</ol><nav aria-label="Informações"><button onClick={()=>setModal('how')}>Como funciona</button><button onClick={()=>setModal('privacy')}>Privacidade</button><a className="sa-badge" href="https://www.simpleanalytics.com?utm_source=demelloeng.com.br&utm_content=badge" referrerPolicy="origin" target="_blank"><img src="/assets/images/simple-analytics-badge.svg" width="100" height="24" alt="Simple Analytics" loading="lazy"/></a></nav>
  <p className="rodape-normas">Projetos conforme as normas técnicas da ABNT e do Corpo de Bombeiros do estado da obra. Cada projeto entregue com ART registrada no CREA.<br/>NBR 6118 · 6120 · 6122 · 5626 · 8160 · 10844 · 15526 · 15575 · 9050 · ISO 19650</p>
 </footer>
 <div className="demo-bar">Estimativa inicial DEMELLO · Envio só ao concluir</div>
 {modal&&<Dialog title={modal==='privacy'?'Privacidade':'Como funciona'} onClose={()=>setModal(null)}>{modal==='privacy'?<><p>As respostas e a estimativa ficam nesta página enquanto você a usa. Quando você conclui e confirma o envio, os dados do seu caso e o contato informado são enviados à DEMELLO Engenharia para análise e eventual retorno. As fotos não são enviadas. A estimativa é um valor inicial calculado nesta página — não é proposta, contrato nem garantia de preço.</p><p>Recomeçar ou atualizar a página apaga o conteúdo. O arquivo baixado é um resumo humano do caso e não inclui fotos nem dados técnicos internos.</p></>:<><p>Escolha uma das {ENTRY_COUNT_WORD} entradas e responda apenas às perguntas do seu percurso. Todas chegam ao mesmo resumo e ao mesmo resultado, e o seu contato só é pedido depois dele.</p><p>O lápis permite revisar respostas. Informações compatíveis podem ser reaproveitadas; áreas e escopos não são transferidos automaticamente entre rotas.</p><p>A estimativa é calculada nesta página pela {TABLE_LABEL}, por serviço, com um motor determinístico — nunca a IA. É uma estimativa inicial, não uma proposta; o escopo final é confirmado pela equipe.</p><p>Depois do resultado, você escolhe entre receber uma proposta ou tirar uma dúvida sobre o escopo. Só então pedimos seu contato.</p></>}</Dialog>}
 </div>;
}
