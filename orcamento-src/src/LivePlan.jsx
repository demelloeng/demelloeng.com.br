import {Component,useEffect,useMemo,useRef,useState} from 'react';
import {livePlanModel,LAYER_LABEL,areaPhrase,rowLabel,legendLayers,ILLUSTRATIVE_LABEL,ILLUSTRATIVE_NOTICE} from './live_plan.mjs';
import {sceneSpec,describeScene,VIEWS,LAYER_COLOR,isoShapes,isoViewBox} from './maquete_model.mjs';
import {friendlyServiceName as serviceName} from './client_summary.mjs';
import {brlStr} from './pricing/decimal.mjs';
import {maquete5Input,stageFacts} from './maquete5_input.mjs';
import {buildingSpec,carregaAmbientes,ambientesProntos,describe as describe5,LAYER_LABEL as LAYER_LABEL5} from './maquete5_building.mjs';
import {Stage5} from './Maquete5.jsx';

// Maquete V05: liga por padrão no painel aberto. '?maquete=atual' volta para a maquete anterior sem recompilar.
const ARQ_SWATCH='#f4f2ee';
const SWATCH5={drenagem:'#2dd4bf',ampliacao:'#ffb454',reforma:'#ffb454',compatibilizacao:'#ff4d8d'};   // camadas que só a V05 desenha   // R05: mesma cor da camada de Arquitetura na V05
const FORCE_OLD=typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('maquete')==='atual';

// Maquete que se forma enquanto a pessoa responde + estimativa. Só lê o modelo (dados reais do motor); não calcula preço.
// Primeira pintura: SVG isométrico (instantâneo, também serve sem WebGL). Depois, a cena 3D carrega por cima, sem travar o formulário.

const reduced=()=>typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const useMedia=query=>{
 const get=()=>typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia(query).matches;
 const [on,setOn]=useState(get);
 useEffect(()=>{if(typeof window.matchMedia!=='function')return undefined;const mq=window.matchMedia(query),f=()=>setOn(mq.matches);mq.addEventListener('change',f);return()=>mq.removeEventListener('change',f);},[query]);
 return on;
};

// O valor "anda" até o novo total em ~450 ms (setInterval, que continua em aba de fundo). O último passo é exatamente o valor do motor.
function useTween(target){
 const [shown,setShown]=useState(target);
 const from=useRef(target);
 useEffect(()=>{
  if(target===null||from.current===null||reduced()||from.current===target){from.current=target;setShown(target);return undefined;}
  const start=Number(from.current),end=Number(target),t0=Date.now();
  const id=setInterval(()=>{
   const p=Math.min(1,(Date.now()-t0)/450);
   if(p>=1){clearInterval(id);from.current=target;setShown(target);}
   else setShown((start+(end-start)*(1-Math.pow(1-p,3))).toFixed(2));
  },30);
  return ()=>clearInterval(id);
 },[target]);
 return shown;
}

// Desenho isométrico: fallback e primeira pintura.
function IsoSvg({spec,view,label}){
 const vb=isoViewBox(spec,view);
 const shapes=isoShapes(spec,view);
 return <svg className="mq-svg" viewBox={`${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`} role="img" aria-label={label} focusable="false">
  {shapes.map((s,i)=>{
   if(s.points)return <polygon key={i} className={`mq-${s.kind}`} points={s.points}/>;
   if(s.d)return <path key={i} className={`mq-${s.kind}`} d={s.d}/>;
   if(s.cx!==undefined)return <circle key={i} className={`mq-${s.kind}`} cx={s.cx} cy={s.cy} r="0.45"/>;
   return null;
  })}
 </svg>;
}

function Stage({spec,view,setView,want3d,mobile,label,compact}){
 const stage=useRef(null),host=useRef(null),scene=useRef(null);
 const [ready,setReady]=useState(false);
 const [failed,setFailed]=useState(false);
 const specKey=JSON.stringify(spec);
 const latest=useRef({spec,view});
 latest.current={spec,view};

 // Carrega a cena só quando pedida e visível; libera a GPU quando deixa de ser pedida.
 useEffect(()=>{
  if(!want3d)return undefined;
  let dead=false,io=null;
  (async()=>{
   try{
    const m=await import('./maquete3d.mjs');
    if(dead||!m.webglAvailable()){if(!dead)setFailed(true);return;}
    const sc=await m.createMaquete(host.current,{reduced:reduced(),mobile});
    if(dead){sc.destroy();return;}
    scene.current=sc;
    sc.update(latest.current.spec,latest.current.view);
    setReady(true);
    io=new IntersectionObserver(([e])=>sc.setVisible(e.isIntersecting));
    io.observe(stage.current);
   }catch{if(!dead)setFailed(true);}
  })();
  return()=>{dead=true;io?.disconnect();scene.current?.destroy();scene.current=null;setReady(false);};
 },[want3d,mobile]);

 // Atualiza a cena quando as respostas mudam (com pequena espera: a pessoa ainda está digitando).
 useEffect(()=>{
  if(!scene.current)return undefined;
  const id=setTimeout(()=>scene.current?.update(latest.current.spec,latest.current.view),140);
  return()=>clearTimeout(id);
 },[specKey,ready]);
 useEffect(()=>{scene.current?.setView(view);},[view,ready]);

 return <div className={`mq-stage${compact?' mq-compact':''}`} ref={stage} data-3d={ready?'ready':failed?'fallback':'loading'}>
  <IsoSvg spec={spec} view={view} label={label}/>
  <div className="mq-host" ref={host} tabIndex={ready?0:-1} aria-label={ready?'Maquete 3D. Arraste ou use as setas para girar.':undefined} role={ready?'group':undefined}/>
  {!compact&&<div className="mq-tabs" role="group" aria-label="Vista da maquete">{VIEWS.map(v=><button key={v.id} type="button" className="mq-tab" aria-pressed={view===v.id} onClick={()=>setView(v.id)}>{v.label}</button>)}</div>}
 </div>;
}

// Primeiro passo: disciplinas da apresentação (ilustrativa; nada disso vai para o payload nem para o preço).
const DEMO_SERVICES=['ARQUITETURA','ESTRUTURAL','HIDROSSANITARIO','ELETRICA'];

function LivePlanInner({answers,expanded,always,demo,focus,rooms,room}){
 const m=livePlanModel(answers);
 const tween=useTween(m?m.total:null);
 const mobile=useMedia('(max-width:900px)');
 const [picked,setPicked]=useState(null);
 const [v5Failed,setV5Failed]=useState(false);
 const spec=useMemo(()=>m?sceneSpec(m):null,[m&&JSON.stringify([m.area?.footprint,m.floorsDrawn,m.layers,m.area?.kind])]);
 // Primeiro passo: sem serviço nem área ainda, a maquete já aparece com o volume genérico do gerador (nenhum dado inventado
 // junto dela: sem área, sem pavimentos, sem valor). É o mesmo palco das etapas seguintes, então não recarrega ao avançar.
 const in5=maquete5Input(answers);
 // Plantas e móveis dos ambientes: pedidos só quando a obra foi montada por eles. Ao chegar, a maquete se refaz.
 const comAmbientes=!!in5?.programa,[,chegou]=useState(ambientesProntos);
 useEffect(()=>{if(!comAmbientes||ambientesProntos())return undefined;let vivo=true;carregaAmbientes().then(ok=>{if(vivo&&ok)chegou(true);});return()=>{vivo=false;};},[comAmbientes]);
 if(!m){
  if(!always||v5Failed||FORCE_OLD||(mobile&&!expanded))return null;
  const base0=in5??{};
  const spec0=buildingSpec(demo?{...base0,floors:2,standard:'Alto',services:DEMO_SERVICES,drainage:true,hydro:true}:base0);
  return <section className="live-plan lp-entry" aria-label="Maquete">
   <figure className="lp-figure">
    <Stage5 spec={spec0} mobile={mobile} reduced={reduced()} label={describe5(spec0)} facts={null} onFail={()=>setV5Failed(true)} tour={!!demo} focus={demo?focus:null} rooms={rooms} room={room}/>
    <figcaption><span className="lp-tag">{ILLUSTRATIVE_LABEL}</span> <span className="lp-notice">{ILLUSTRATIVE_NOTICE}</span></figcaption>
   </figure>
   {(demo||spec0.layers.length>0)&&<ul className="lp-legend" aria-label="Disciplinas da maquete">{(demo?['arquitetura',...spec0.layers.filter(l=>l!=='arquitetura')]:spec0.layers).map(l=><li key={l} className="lp-key"><span className="lp-swatch" style={{background:LAYER_COLOR[l]??SWATCH5[l]??ARQ_SWATCH}} aria-hidden="true"/>{LAYER_LABEL5[l]??LAYER_LABEL[l]}</li>)}</ul>}
  </section>;
 }
 const compact=mobile&&!expanded;
 const spec5=in5?buildingSpec(in5):null;
 const useV5=!compact&&!!spec5&&!v5Failed&&!FORCE_OLD;   // se a V05 falhar, a maquete anterior assume
 const view=picked??(spec.layers.length?'camadas':'conjunto');
 const total=tween??m.total;
 const legend=legendLayers(m.layers,useV5?spec5.layers:null);   // R05: Arquitetura só quando a V05 a desenha
 const layerNames=legend.map(l=>LAYER_LABEL5[l]??LAYER_LABEL[l]);
 const label=`${describeScene(spec,LAYER_LABEL)}${m.area?` ${areaPhrase(m.area)}`:''}`;   // R03: a área é nomeada pela origem
 return <section className={`live-plan lp-${m.mode}`} aria-label="Maquete e estimativa">
  <figure className="lp-figure">
   {useV5
    ?<Stage5 spec={spec5} mobile={mobile} reduced={reduced()} label={describe5(spec5)} facts={stageFacts(answers,spec5)} rooms={rooms} room={room} onFail={()=>setV5Failed(true)}/>
    :<Stage spec={spec} view={view} setView={setPicked} want3d={!compact} mobile={mobile} label={label} compact={compact}/>}
   <figcaption><span className="lp-tag">{m.label}</span> {m.notice}</figcaption>
  </figure>
  {layerNames.length>0&&<ul className="lp-legend" aria-label="Disciplinas escolhidas">{legend.map(l=><li key={l} className="lp-key"><span className="lp-swatch" style={{background:LAYER_COLOR[l]??SWATCH5[l]??ARQ_SWATCH}} aria-hidden="true"/>{LAYER_LABEL5[l]??LAYER_LABEL[l]}</li>)}</ul>}
  {m.rows.length>0&&<div className="lp-budget">
   <ul>{m.rows.map(r=><li key={r.key} className={`lp-row lp-${r.state}`}><span>{serviceName(r.service)}</span><strong>{r.state==='priced'?brlStr(r.total):rowLabel(r)}</strong></li>)}</ul>
   <p className="lp-total" role="status" aria-live="polite">{m.total!==null?<>Estimativa inicial <strong>{brlStr(total)}</strong></>:m.mode==='over_limit'?'Sem valor automático para esse porte.':'Faltam dados para somar o valor.'}</p>
  </div>}
 </section>;
}

// Elemento de apoio: se algo no painel falhar, ele some em silêncio e a calculadora segue funcionando.
class Guard extends Component{
 constructor(p){super(p);this.state={failed:false};}
 static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(){}
 render(){return this.state.failed?null:this.props.children;}
}
export function LivePlan({answers,expanded,always=false,demo=false,focus=null,rooms=false,room=null}){return <Guard><LivePlanInner answers={answers} expanded={expanded} always={always} demo={demo} focus={focus} rooms={rooms} room={room}/></Guard>;}

// Miniatura e resumo de uma linha para o painel recolhido no celular: a maquete em ponto pequeno e a estimativa quando o motor calculou.
function LiveChipInner({answers}){
 const m=livePlanModel(answers);
 if(!m)return null;
 const spec=sceneSpec(m);
 return <div className="lp-chip">
  <span className="lp-thumb"><IsoSvg spec={spec} view="conjunto" label=""/></span>
  {m.total!==null&&<p>Estimativa inicial <strong>{brlStr(m.total)}</strong></p>}
 </div>;
}
export function LiveChip({answers}){return <Guard><LiveChipInner answers={answers}/></Guard>;}
