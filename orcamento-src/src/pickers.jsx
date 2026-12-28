import {useEffect,useId,useRef,useState} from 'react';
import {Minus,Plus} from '@phosphor-icons/react';
import {programa,mudar,pode,respostaValida,areaDaResposta,fraseArea,efeitoDoPadrao,PADROES} from './comodos.mjs';
import {ufs} from './flow.mjs';
import {loadCatalog,getIndex,search} from './municipios.mjs';
import {contactCheck,parsePhone} from './phone.mjs';

// Catálogo oficial do IBGE, do próprio site (gerado por scripts/gerar-municipios-ibge.py). Não há chamada a API externa.
const CATALOG_URL=`${import.meta.env.BASE_URL}assets/municipios-ibge.v1.json`;

// Localização (P02): UF primeiro, depois o município numa lista da própria UF. A resposta só existe quando o visitante
// escolhe um item da lista: digitar um nome que não está na lista deixa a pergunta sem resposta.
// Tocar no município da lista já responde (onPicked abre a próxima). Pelo teclado, Enter escolhe e um novo Enter segue.
export function LocationPicker({value,onChange,onPicked}){
 const uf=value?.uf??'',city=value?.city??'',chosen=!!value?.ibge_id;
 const [catalog,setCatalog]=useState(getIndex()?'ready':'loading');
 const [query,setQuery]=useState(city);
 const [open,setOpen]=useState(false);
 const [active,setActive]=useState(0);
 const uid=useId(),listId=`${uid}-list`,statusId=`${uid}-status`;
 const input=useRef(null),byPointer=useRef(false),toCity=useRef(false);
 // UF escolhida com o dedo ou o mouse: o cursor já vai para o município. Pelo teclado não, porque cada seta troca a UF.
 useEffect(()=>{if(toCity.current){toCity.current=false;input.current?.focus();}},[uf]);
 const load=()=>{setCatalog('loading');loadCatalog(CATALOG_URL).then(()=>setCatalog('ready')).catch(()=>setCatalog('error'));};
 useEffect(()=>{if(!getIndex())load();},[]);
 const results=catalog==='ready'&&uf?search(getIndex(),uf,query):[];
 const shown=open&&results.length>0;
 const pick=item=>{const v={uf,city:item.nome,ibge_id:item.id};onChange(v);setQuery(item.nome);setOpen(false);return v;};
 const onUf=e=>{toCity.current=byPointer.current&&!!e.target.value;onChange({uf:e.target.value,city:'',ibge_id:''});setQuery('');setOpen(false);setActive(0);};
 const onText=e=>{const text=e.target.value;setQuery(text);setOpen(true);setActive(0);if(chosen||city)onChange({uf,city:'',ibge_id:''});};
 const onKey=e=>{
  if(e.key==='ArrowDown'){e.preventDefault();if(!shown){setOpen(true);return;}setActive(i=>Math.min(i+1,results.length-1));}
  else if(e.key==='ArrowUp'){e.preventDefault();setActive(i=>Math.max(i-1,0));}
  else if(e.key==='Enter'){if(shown&&results[active]){e.preventDefault();pick(results[active]);}}
  else if(e.key==='Escape'){if(open){e.preventDefault();setOpen(false);}}
 };
 const status=catalog!=='ready'?'':!uf?'':chosen?`Município selecionado: ${city}/${uf}.`:query.trim()?(results.length?`${results.length} ${results.length===1?'município encontrado':'municípios encontrados'} em ${uf}.`:`Nenhum município de ${uf} com esse nome. Confira a grafia.`):'';
 return <div className="location-fields picker">
  <label>UF<select autoComplete="address-level1" value={uf} onPointerDown={()=>{byPointer.current=true;}} onKeyDown={()=>{byPointer.current=false;}} onChange={onUf}><option value="">Selecione</option>{ufs.map(u=><option key={u}>{u}</option>)}</select></label>
  <div className="combo">
   <label htmlFor={`${uid}-city`}>Município</label>
   <input ref={input} id={`${uid}-city`} role="combobox" aria-expanded={shown} aria-controls={listId} aria-autocomplete="list" aria-describedby={statusId} aria-activedescendant={shown?`${uid}-o${active}`:undefined} autoComplete="off" maxLength={90} disabled={!uf||catalog!=='ready'} placeholder={!uf?'Escolha a UF primeiro':catalog==='loading'?'Carregando a lista…':'Digite para buscar'} value={query} onChange={onText} onKeyDown={onKey} onFocus={()=>{if(uf&&!chosen)setOpen(true);}} onBlur={()=>setOpen(false)}/>
   {shown&&<ul id={listId} role="listbox" aria-label={`Municípios de ${uf}`} className="combo-list">{results.map((r,i)=><li key={r.id} id={`${uid}-o${i}`} role="option" aria-selected={i===active} className={i===active?'active':''} onMouseDown={e=>e.preventDefault()} onClick={()=>{const v=pick(r);onPicked?.(v);}}>{r.nome}{r.apelido&&<small> · {r.apelido}</small>}</li>)}</ul>}
  </div>
  <p id={statusId} className="field-hint" aria-live="polite">{status}</p>
  {uf==='DF'&&<p className="field-hint">No Distrito Federal, o município é Brasília. Taguatinga, Ceilândia e as demais são regiões administrativas. Digite o nome e a lista leva a Brasília.</p>}
  {catalog==='error'&&<div role="alert" className="field-error">Não foi possível carregar a lista agora. <button type="button" className="text-button" onClick={load}>Tentar de novo</button> ou <a href="/contato/">fale direto com a DEMELLO</a>.</div>}
 </div>;
}

// Contato (P02): nome + WhatsApp e/ou e-mail. Mostra o erro do campo depois que o visitante sai dele, e o número já
// normalizado para ele conferir. A tela não declara nada sobre a existência de conta: só o formato é conferido.
export function ContactFields({value,onChange}){
 const c=value??{};
 const [touched,setTouched]=useState({});
 const check=contactCheck(c);
 const touch=f=>setTouched(t=>({...t,[f]:true}));
 const field=(name,label,type,extra={})=>{
  const err=touched[name]&&check.errors[name];
  const eid=`contact-${name}-error`;
  return <label key={name}>{label}<input type={type} aria-invalid={!!err} aria-describedby={err?eid:undefined} value={c[name]??''} onChange={e=>onChange({...c,[name]:e.target.value})} onBlur={()=>touch(name)} {...extra}/>{err&&<span id={eid} className="field-error" role="alert">{err}</span>}</label>;
 };
 const phone=c.whatsapp&&parsePhone(c.whatsapp);
 return <div className="contact-fields">
  {field('name','Nome','text',{autoComplete:'name',maxLength:160})}
  {field('whatsapp','WhatsApp','tel',{autoComplete:'tel',inputMode:'tel',maxLength:24,placeholder:'(41) 98765-4321'})}
  {phone&&phone.ok&&<p className="field-hint ok" role="status">Vamos usar {phone.display}. Se estiver errado, corrija antes de enviar.</p>}
  {field('email','E-mail','email',{autoComplete:'email',inputMode:'email',maxLength:160})}
 </div>;
}

// Ambientes da obra: quem não sabe a área escolhe o que quer. Cada toque muda a maquete e a área na hora.
// Um só na obra: marca e desmarca, como nas outras perguntas. Mais de um: menos e mais. Fileira de botões: escolha única.
// `passo`: no celular, só aquele pedaço da resposta aparece; `onPicked` avisa que uma escolha única foi tocada.
export function RoomsForm({value:v,modo,onChange,passo=null,onPicked}){
 const p=programa(v.tipo,modo),de=id=>p.itens.find(c=>c.id===id),um=passo!==null,mostra=id=>!um||passo===id;
 const set=(id,sentido)=>{const n=mudar(v,modo,id,sentido);if(n!==v)onChange(n,sentido>0?`${id}-${n.qtd[id]}`:null);};
 const escolhe=(n,k)=>{onChange(n,k);if(um)onPicked?.();};
 const fila=(nome,titulo,lista,atual,toca,legenda=true)=><fieldset className={`choices floor-picks rooms-row rooms-${lista.length}`}><legend className={legenda&&!um?'rooms-cap':'sr-only'}>{titulo}</legend>{lista.map(([k,t,m])=><label className={`choice ${atual===k?'selected':''}`} key={k}><span>{t}{m!=null&&<small>{m} m²</small>}</span><input type="radio" name={`rooms-${nome}`} checked={atual===k} onChange={()=>toca(k)} onClick={()=>{if(um&&atual===k)onPicked?.();}}/></label>)}</fieldset>;
 const conta=(c,n,menos,mais,podeMenos,podeMais)=><div className={`choice ${n?'selected':''}`} key={c.varios} role="group" aria-label={c.varios}><span>{um?c.curto??c.varios:c.varios}</span><div className="stepper"><button type="button" aria-label={`Menos: ${c.um}`} disabled={!podeMenos} onClick={menos}><Minus size={18}/></button><output aria-live="polite">{n}</output><button type="button" aria-label={`Mais: ${c.um}`} disabled={!podeMais} onClick={mais}><Plus size={18}/></button></div></div>;
 const andares=Number(v.pavimentos),comAndar=!p.parte,area=areaDaResposta(v,modo);
 return <div className={`rooms-form${um?' is-step':''}`}>
  {mostra('andar')&&comAndar&&p.pavimentos&&fila('floors','Pavimentos',p.pavimentos,v.pavimentos,k=>escolhe({...v,pavimentos:k},null),false)}
  {mostra('padrao')&&<>{fila('padrao','Padrão',PADROES.map(t=>[t,t,areaDaResposta({...v,padrao:t},modo)]),v.padrao,k=>escolhe({...v,padrao:k},v.tipo==='predio'?'vista':null))}<p className="small-note rooms-why">{efeitoDoPadrao(v.tipo,modo)}</p></>}
  {mostra('tam')&&p.aberto&&fila('tam',p.aberto.legenda,p.parte?[['0','Não'],...p.aberto.tam]:p.aberto.tam,v.tam,k=>{const n={...v,tam:k};if(respostaValida(n,v.tipo,modo))escolhe(n,null);})}
  {mostra('vezes')&&<fieldset className="choices rooms-many"><legend className="sr-only">Quantos de cada</legend>{comAndar&&p.andares&&conta({um:'Pavimento',varios:'Pavimentos, com o térreo',curto:'Pavimentos'},andares,()=>onChange({...v,pavimentos:String(andares-1)},null),()=>onChange({...v,pavimentos:String(andares+1)},null),andares>p.andares.min,andares<p.andares.max)}{p.vezes.map(id=>conta(de(id),v.qtd[id],()=>set(id,-1),()=>set(id,1),pode(v,modo,id,-1),pode(v,modo,id,1)))}</fieldset>}
  {mostra('um')&&<fieldset className={`choices rooms-one${v.tipo==='casa'?' rooms-one-3':''}`}><legend className="sr-only">Também quer</legend>{p.um.map(de).map(c=><label className={`choice ${v.qtd[c.id]?'selected':''}`} key={c.id}><span>{c.um}</span><input type="checkbox" checked={!!v.qtd[c.id]} onChange={()=>set(c.id,v.qtd[c.id]?-1:1)}/></label>)}</fieldset>}
  <p className={um?'sr-only':'rooms-total'} role="status">{fraseArea(v.tipo,modo)} <strong>{area} m²</strong></p>
  {!um&&<p className="small-note rooms-note">Área estimada pela soma dos ambientes, com paredes e circulação. É ponto de partida, não é projeto.</p>}
 </div>;
}
