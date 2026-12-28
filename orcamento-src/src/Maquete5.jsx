import {useEffect,useMemo,useRef,useState} from 'react';
import {LAYER_LABEL,generate,circulationNote} from './maquete5_building.mjs';

// Palco da maquete V05 dentro da calculadora. A cena (Three.js) entra por import() dinâmico: o formulário nunca espera por ela.
// Se a cena não carregar ou não houver WebGL, chama onFail e a calculadora volta para a maquete anterior.
// As listas abaixo repetem as da cena de propósito: assim este componente não puxa o módulo pesado para a primeira tela.
// R06: vistas principais (exterior, por dentro e planta) em destaque; Disciplinas e Pavimentos seguem a um toque, discretas.
const VIEWS=[{id:'conjunto',label:'Conjunto'},{id:'corte',label:'Corte'},{id:'planta',label:'Planta'},{id:'disciplinas',label:'Disciplinas',sec:true},{id:'pavimentos',label:'Pavimentos',sec:true}];
const INSIDE=['corte','planta'];
const LAYER_COLOR={arquitetura:'#f4f2ee',estrutura:'#9aa7b4',hidrossanitario:'#35a8e8',eletrica:'#f2b134',incendio:'#e5484a',gas:'#a78bfa',terreno:'#59c08a',drenagem:'#2dd4bf',ampliacao:'#ffb454',reforma:'#ffb454',compatibilizacao:'#ff4d8d'};

// Giro: ligado até a pessoa pausar; a escolha vale até o fim da visita (sem armazenamento).
let spinPref=true;

// Apresentação do primeiro passo: a maquete mostra o próprio produto em sequência (montagem, cada disciplina, por dentro,
// pavimentos) até a pessoa pausar ou assumir o controle. Os rótulos são os que a calculadora já usa.
const TOUR_LAYERS=['estrutura','hidrossanitario','drenagem','eletrica','incendio','gas'];
// O que a maquete mostra quando a pessoa aponta ou escolhe uma opção da primeira pergunta: [vista, montar de novo]
const FOCUS_VIEW={build:['conjunto',true],regularize:['planta'],problem:['corte'],known:['disciplinas'],support:['pavimentos']};

export function Stage5({spec,mobile,reduced,label,onFail,facts,tour=false,focus=null,rooms=false,room=null}){
 const [spin,setSpinState]=useState(()=>spinPref&&!reduced);
 const setSpin=on=>{spinPref=on;setSpinState(on);};
 const [tourTag,setTourTag]=useState(null);
 const [roofOff,setRoofOff]=useState(false);
 const tourAt=useRef(0);
 const smooth=useRef(false);
 const stage=useRef(null),host=useRef(null),api=useRef(null);
 const scaleBox=useRef(null),scaleBar=useRef(null),scaleTxt=useRef(null),levels=useRef(null),names=useRef(null),scrub=useRef(null),stageName=useRef(null),crono=useRef(null),prevWork=useRef(null);
 const [ready,setReady]=useState(false);
 const [view,setView]=useState(rooms?'comodos':'conjunto');
 // R11: ampliação voluntária do palco no MESMO nó (classe CSS): mesma cena, mesmo estado, nenhum segundo canvas.
 const [full,setFull]=useState(false);
 const back=useRef(null);
 const openFull=()=>{back.current={y:window.scrollY};setFull(true);};
 // o botão Ampliar é renderizado de novo ao fechar: o foco volta para ele (não para o nó antigo) e a rolagem é restaurada
 const closeFull=()=>{setFull(false);const b=back.current;back.current=null;requestAnimationFrame(()=>{if(b)window.scrollTo(0,b.y);stage.current?.querySelector('[aria-label="Ampliar maquete"]')?.focus();});};
 useEffect(()=>{
  if(!full)return undefined;
  const onKey=e=>{if(e.key==='Escape'){e.preventDefault();closeFull();}};
  document.addEventListener('keydown',onKey);document.documentElement.classList.add('v5-full-open');
  stage.current?.querySelector('.v5-close')?.focus();
  return()=>{document.removeEventListener('keydown',onKey);document.documentElement.classList.remove('v5-full-open');};
 },[full]);
 // R04: o vão da escada vem do mesmo gerador da cena (nada de regra paralela); a indicação depende da vista.
 const stairDims=useMemo(()=>{try{return generate(spec).dims;}catch{return null;}},[JSON.stringify(spec)]);
 const circ=circulationNote(spec,stairDims,view);
 const [isolate,setIsolate]=useState(null);
 const [floor,setFloor]=useState(0);
 const [pick,setPick]=useState(null);
 const [layers,setLayers]=useState([]);
 const firstRooms=useRef(true),hadNew=useRef(0);
 const lastRoom=useRef(null);lastRoom.current=room;
 const latest=useRef({spec,view,rooms});
 latest.current={spec,view,rooms};
 const specKey=JSON.stringify(spec);

 // Chamado pela cena a cada quadro desenhado: atualiza escala, níveis e etapa direto no DOM (sem renderizar o React por quadro).
 const onFrame=useRef(a=>{
  const {spec:sp,view:v}=latest.current;
  const show=!!sp?.hasArea&&v!=='pavimentos';
  if(scaleBox.current){
   scaleBox.current.hidden=!show;
   if(show){const s=a.scale();scaleBar.current.style.width=`${s.px.toFixed(0)}px`;scaleTxt.current.textContent=`${String(s.meters).replace('.',',')} m`;}
  }
  // O rótulo de nível fica à esquerda do ponto: no painel estreito ele não pode sair do palco (por isso o Math.max).
  const box=levels.current;
  if(box){
   const lv=a.levels();
   while(box.children.length<lv.length)box.append(document.createElement('span'));
   [...box.children].forEach((el,i)=>{const l=lv[i];el.hidden=!l;if(l){el.textContent=l.label;el.style.left=`${Math.max(l.x,el.offsetWidth+6).toFixed(1)}px`;el.style.top=`${l.y.toFixed(1)}px`;}});
  }
  // Nome de cada cômodo sobre o piso dele. Se dois nomes se encostam, fica o do cômodo recém-posto ou o do maior.
  const nb=names.current;
  if(nb){
   const ls=a.rooms().sort((p,q)=>(q.key===lastRoom.current)-(p.key===lastRoom.current)||q.a-p.a),put=[];
   while(nb.children.length<ls.length)nb.append(document.createElement('span'));
   [...nb.children].forEach((el,i)=>{const l=ls[i];if(!l){el.hidden=true;return;}el.hidden=false;if(el.textContent!==l.label)el.textContent=l.label;const w=el.offsetWidth/2+3,W=nb.clientWidth;if(W)l.x=Math.max(w,Math.min(W-w,l.x));const h=el.offsetHeight/2+3,livre=[0,-13,13,-22,22].map(dy=>l.y+dy).find(ny=>!put.some(([x,y,pw,ph])=>Math.abs(x-l.x)<w+pw&&Math.abs(y-ny)<h+ph));el.classList.toggle('now',l.key===lastRoom.current);if(livre===undefined){el.hidden=true;return;}put.push([l.x,livre,w,h]);el.style.left=`${l.x.toFixed(1)}px`;el.style.top=`${livre.toFixed(1)}px`;});
  }
  const p=a.progress();
  if(scrub.current&&document.activeElement!==scrub.current)scrub.current.value=String(Math.round(p*1000));
  if(stageName.current){const st=a.stages().filter(x=>x.frac<=p+1e-6).pop();stageName.current.textContent=p>=0.999?'Pronta':(st?.label??'');}
  // Orçamento e cronograma: as etapas da montagem viram uma linha do tempo; tocar numa etapa leva a obra até o fim dela.
  const cr=crono.current;
  if(cr){
   const st=a.stages(),k=st.map(s=>s.label).join('|');
   if(cr.dataset.k!==k){
    cr.dataset.k=k;
    cr.replaceChildren(...st.map((s,i)=>{const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.textContent=s.label;b.addEventListener('click',()=>a.scrub(st[i+1]?.frac??1));li.append(b);return li;}));
   }
   [...cr.children].forEach((li,i)=>{const on=st[i].frac<=p+1e-6,next=st[i+1]&&st[i+1].frac<=p+1e-6;li.classList.toggle('on',on);li.classList.toggle('now',on&&!next&&p<0.999);});
  }
 });

 useEffect(()=>{
  let dead=false,io=null;
  (async()=>{
   try{
    const m=await import('./maquete5_scene.mjs');
    if(dead)return;
    if(!m.webglAvailable()){onFail();return;}
    const sc=await m.createMaqueteV5(host.current,{reduced,mobile,ao:!mobile,onPick:p=>setPick(p),onFrame:a=>onFrame.current(a)});
    if(dead){sc.destroy();return;}
    api.current=sc;
    sc.update(latest.current.spec,latest.current.view);
    setLayers(sc.layers().filter(l=>l!=='volume'));
    await sc.whenReady();   // a imagem parada fica até o 3D poder aparecer
    if(dead)return;
    setReady(true);
    io=new IntersectionObserver(([e])=>sc.setVisible(e.isIntersecting));
    io.observe(stage.current);
   }catch{if(!dead)onFail();}
  })();
  return()=>{dead=true;io?.disconnect();api.current?.destroy();api.current=null;setReady(false);};
 },[mobile]);

 // Respostas mudaram: atualiza a cena com pequena espera (a pessoa ainda pode estar digitando).
 useEffect(()=>{
  if(!api.current)return undefined;
  const id=setTimeout(()=>{
   const sc=api.current;if(!sc)return;
   sc.update(latest.current.spec,latest.current.view);
   const ls=sc.layers().filter(l=>l!=='volume');
   setLayers(ls);
   setIsolate(cur=>{if(cur&&!ls.includes(cur)){sc.setIsolate(null);return null;}return cur;});
   // o andar em que o ambiente recém-posto ficou; no prédio, os apartamentos
   if(latest.current.rooms){const pr=latest.current.spec.programa,novo=pr?(pr.novo?2:1):0;if(novo!==hadNew.current){hadNew.current=novo;firstRooms.current=true;}const f=room?sc.roomFloor(room):-1;if(f>=0||firstRooms.current||room){const g=f>=0?f:sc.vista();sc.setPlanFloor(g);setFloor(g);}firstRooms.current=false;}
   setFloor(cur=>{if(cur>=latest.current.spec.floors){sc.setPlanFloor(0);return 0;}return cur;});
   // "Construir do zero" e "Orçamento e cronograma" respondem ao clique montando a obra de novo
   const now={work:latest.current.spec.work??null,schedule:!!latest.current.spec.schedule,frame:!!latest.current.spec.roofFrame},was=prevWork.current;
   if(was&&now.frame&&!was.frame)sc.peekRoof();   // marcou Estrutural: a cobertura sobe um instante e mostra as tesouras
   if(was&&((now.work==='new'&&was.work!=='new')||(now.schedule&&!was.schedule)))sc.replay();
   prevWork.current=now;
  },140);
  return()=>clearTimeout(id);
 },[specKey,ready]);
 useEffect(()=>{const a=api.current;if(!a)return;if(smooth.current&&view!=='corte'&&view!=='planta')a.tourView(view);else a.setView(view);},[view,ready]);
 useEffect(()=>{api.current?.setSpin(spin);},[spin,ready]);
 // Pergunta dos cômodos: a casa se abre; ao seguir, se fecha. É a mesma cena, só muda a vista.
 const wasRooms=useRef(rooms);
 useEffect(()=>{if(rooms===wasRooms.current)return;wasRooms.current=rooms;firstRooms.current=true;setView(rooms?'comodos':'conjunto');},[rooms]);
 useEffect(()=>{api.current?.setRoof(roofOff);},[roofOff,ready]);
 const touring=tour&&spin&&!reduced&&!focus&&ready;
 smooth.current=tour&&spin&&!reduced;
 const layerKey=layers.join();
 useEffect(()=>{
  if(!touring)return undefined;
  const sc=api.current;
  const steps=[['conjunto',null,5600,LAYER_LABEL.arquitetura??'Arquitetura',true],
   ...TOUR_LAYERS.filter(l=>layers.includes(l)).map(l=>['disciplinas',l,2500,LAYER_LABEL[l]]),
   ['disciplinas',null,2600,'Disciplinas'],['corte',null,3800,'Por dentro'],['pavimentos',null,3200,'Pavimentos']];
  let id=0;
  const run=()=>{
   const i=tourAt.current%steps.length,[v,iso,ms,tag,build]=steps[i];
   setView(v);setIsolate(iso);sc.setIsolate(iso);
   if(build&&tourAt.current>0)sc.replay();   // na primeira volta a cena já chega montando
   setTourTag({tag,layer:iso});
   tourAt.current+=1;
   id=setTimeout(run,ms);
  };
  run();
  return()=>clearTimeout(id);
 },[touring,layerKey]);
 useEffect(()=>{
  if(!tour||!ready||!focus)return;
  const f=FOCUS_VIEW[focus];if(!f)return;
  const sc=api.current;
  setIsolate(null);sc.setIsolate(null);setView(f[0]);if(f[1])sc.replay();setTourTag(null);
 },[focus,tour,ready]);
 useEffect(()=>{if(!touring&&!focus)setTourTag(null);},[touring,focus]);
 useEffect(()=>{if(!tour){setView(wasRooms.current?'comodos':'conjunto');setIsolate(null);api.current?.setIsolate(null);setTourTag(null);}},[tour]);

 const pickIsolate=id=>{setIsolate(id);api.current?.setIsolate(id);};
 const pickFloor=i=>{setFloor(i);api.current?.setPlanFloor(i);};

 return <>
  <div className={`mq-stage mq-v5${full?' is-full':''}${touring?' is-touring':''}${rooms?' is-rooms':''}`} ref={stage} onClickCapture={e=>{if(tour&&spin&&!e.target.closest('.v5-spin'))setSpin(false);}} data-3d={ready?'ready':'loading'} role={full?'dialog':undefined} aria-modal={full?'true':undefined} aria-label={full?'Maquete ampliada':undefined}>
   <div className="mq-host" ref={host} onPointerDown={()=>{if(spin)setSpin(false);}} onKeyDown={e=>{if(spin&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))setSpin(false);}} tabIndex={ready?0:-1} role={ready?'group':undefined} aria-label={ready?`${label} Arraste para girar; toque em uma peça para ver o nome.`:undefined}/>
   {!ready&&<p className="v5-loading" role="status">Carregando a maquete…</p>}
   <div className="v5-topleft">
    {tourTag&&<p className="v5-tourtag" aria-hidden="true">{tourTag.layer&&<i style={{background:LAYER_COLOR[tourTag.layer]}}/>}{tourTag.tag}</p>}
    {(facts?.area||facts?.floors)&&<p className="v5-facts">{[facts.area,facts.floors].filter(Boolean).map(t=><span key={t}>{t}</span>)}</p>}
    <div className="v5-scale" ref={scaleBox} hidden><span ref={scaleBar}/><b ref={scaleTxt}/></div>
   </div>
   {full&&<button type="button" className="v5-close" onClick={closeFull}>Fechar ✕</button>}
   <div className="v5-zoom">{!reduced&&(tour||view==='conjunto')&&<button type="button" className="v5-spin" aria-label={spin?'Pausar giro':'Girar maquete'} title={spin?'Pausar giro':'Girar maquete'} onClick={()=>setSpin(!spin)}>{spin?'❚❚':'▶'}</button>}{!full&&<button type="button" aria-label="Ampliar maquete" title="Ampliar maquete" onClick={openFull}>⤢</button>}<button type="button" aria-label="Aproximar" onClick={()=>api.current?.zoomBy(0.87)}>+</button><button type="button" aria-label="Afastar" onClick={()=>api.current?.zoomBy(1.15)}>−</button></div>
   <div className="v5-levels" ref={levels} aria-hidden="true"/>
   <div className="v5-rooms" ref={names} aria-hidden="true"/>
   {pick&&<div className="v5-pick" role="status" aria-live="polite"><b>{pick.name} <i>· {pick.layerLabel}</i></b>{pick.note}</div>}
   <div className="v5-bottom">
    <div className="v5-tool">
     {view==='disciplinas'&&layers.length>0&&<>
      <button type="button" className="v5-chip" aria-pressed={isolate===null} onClick={()=>pickIsolate(null)}>Todas</button>
      {layers.map(l=><button key={l} type="button" className="v5-chip" aria-pressed={isolate===l} onClick={()=>pickIsolate(l)}><i style={{background:LAYER_COLOR[l]}}/>{LAYER_LABEL[l]}</button>)}
     </>}
     {view==='corte'&&<label>Posição do corte <input type="range" min="5" max="95" defaultValue="36" aria-label="Posição do corte" onInput={e=>api.current?.setCut(Number(e.target.value)/100)}/></label>}
     {(view==='planta'||view==='comodos')&&spec.floors>1&&!spec.shed&&Array.from({length:view==='comodos'?2:spec.floors},(_,i)=><button key={i} type="button" className="v5-chip" aria-pressed={floor===i} onClick={()=>pickFloor(i)}>{i===0?'Térreo':view==='comodos'&&spec.kind==='PREDIO'?'Apartamentos':`${i+1}º pav.`}</button>)}
    </div>
    <div className="v5-row">
     {/* R06: atalho principal — Ver por dentro (Corte) / Voltar ao exterior (Conjunto) */}
     <button type="button" className="v5-inside" onClick={()=>setView(INSIDE.includes(view)?'conjunto':'corte')}>{INSIDE.includes(view)?'Voltar ao exterior':'Ver por dentro'}</button>
     {!INSIDE.includes(view)&&<button type="button" className="v5-inside v5-roof" aria-pressed={roofOff} onClick={()=>setRoofOff(!roofOff)}>{roofOff?'Pôr a cobertura':'Tirar a cobertura'}</button>}
     <div className="mq-tabs" role="group" aria-label="Vista da maquete">{VIEWS.map(v=><button key={v.id} type="button" className={`mq-tab${v.sec?' mq-tab-sec':''}`} aria-pressed={view===v.id} onClick={()=>setView(v.id)}>{v.label}</button>)}</div>
    </div>
   </div>
  </div>
  {/* R04/R06: a indicação de circulação fica fora do palco, para não cobrir o modelo */}
  {circ&&<p className="v5-note" role="note">{circ}</p>}
  <div className="v5-build">
   <button type="button" onClick={()=>api.current?.replay()}>Montar de novo</button>
   <input type="range" min="0" max="1000" defaultValue="1000" ref={scrub} aria-label="Etapa da montagem" onInput={e=>api.current?.scrub(Number(e.target.value)/1000)}/>
   <span ref={stageName}/>
  </div>
  {spec.schedule&&<ol className="v5-crono" ref={crono} aria-label="Etapas da obra"/>}
 </>;
}
