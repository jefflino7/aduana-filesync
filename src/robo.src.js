// ==UserScript==
// @name         Aduana FileSync ⇄ Sigraweb
// @namespace    jl-sistemas
// @version      1.1.0
// @description  Solte todos os documentos no processo: reconhece o tipo, dá o nome padrão e anexa de uma vez.
// @author       JL Sistemas
// @homepageURL  https://jefflino7.github.io/aduana-filesync/
// @updateURL    https://jefflino7.github.io/aduana-filesync/aduana-filesync.user.js
// @downloadURL  https://jefflino7.github.io/aduana-filesync/aduana-filesync.user.js
// @match        https://app.sigraweb.com/*
// @grant        none
// @run-at       document-idle
// @noframes
// ==/UserScript==
(()=>{'use strict';
if(window.__filesync)return;window.__filesync='1.1.0';
/*MOTOR1*/
/* ============ Bibliotecas: só carregam no primeiro uso, com versão e assinatura conferidas ============ */
const CDN='https://cdn.jsdelivr.net/npm/';
const HASH={'pdfjs-dist@3.11.174/build/pdf.min.js':'5b5799e6f8c680663207ac5b42ee14eed2a406fa7af48f50c154f0c0b1566946','pdfjs-dist@3.11.174/build/pdf.worker.min.js':'feabdf309770ed24bba31a5467836cdc8cf639c705af27d52b585b041bb8527b','tesseract.js@5.1.1/dist/tesseract.min.js':'a8e29918d098b2b06e1012bdaeffb4aec0445c5d5654709023e0bd1f442a80e8'};
const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
const lib=async p=>{const b=await(await fetch(CDN+p)).arrayBuffer();if(await hex(b)!==HASH[p])throw Error('biblioteca não confere');return new TextDecoder().decode(b)};
// module/define escondidos para não mexer no RequireJS do Sigraweb
const rodar=(c,g)=>{const m={exports:{}};new Function('module','exports','define',c)(m,m.exports,undefined);return m.exports&&Object.keys(m.exports).length?m.exports:window[g]};
let _pdf,ocr;
const pdf=()=>_pdf||=(async()=>{const[a,w]=await Promise.all([lib('pdfjs-dist@3.11.174/build/pdf.min.js'),lib('pdfjs-dist@3.11.174/build/pdf.worker.min.js')]);const L=rodar(a,'pdfjsLib');L.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([w],{type:'text/javascript'}));return L})().catch(e=>{_pdf=null;throw e});
const pedirOcr=()=>ocr||=(async()=>rodar(await lib('tesseract.js@5.1.1/dist/tesseract.min.js'),'Tesseract').createWorker('por'))().catch(e=>{ocr=null;throw e});
/*LEITURA*/
/* ============ Sigraweb ============ */
const $svc=n=>window.angular.element(document.body).injector().get(n);
const ctl=()=>{if(!window.angular||!/^#\/(importacao|exportacao)\/\d+/.test(location.hash))return null;const e=document.querySelector('[ng-controller*="ProcessoDocumentoCtrl"]'),s=e&&window.angular.element(e).scope(),p=s&&s.$parent&&s.$parent.processo;return p&&p.id&&!s.userIsClient?{e,s,p}:null};
const codigo=p=>RXREF.test(p.codigo||'')?p.codigo:'';const RXREF=/^(AI|MI|MR|ER|EM|EA)-\d{2}\/\d{4}$/;
const SERVE=/^\.(pdf|jpe?g|png|xlsx?)$/,MAX=15e6;
const ext=n=>(/\.[^.\s]{1,8}$/.exec(n)||[''])[0],stemDe=n=>n.slice(0,n.length-ext(n).length);
const seguro=t=>t.replace(/[\/\\]/g,'-').replace(/[<>:"|?*]/g,'').replace(/[ .]+$/,'');
const lc=s=>String(s||'').normalize('NFC').toLowerCase().trim(),dig=s=>String(s||'').replace(/\D/g,'');
const FAT='Fatura Comercial',ROM='Romaneio de Carga (packing list)';
const COMNUM=[FAT,ROM,CONH]; // estes levam o número do documento; os outros levam o nome padrão

function numeroDe(i,p){
 let st=stemDe(i.f.name);const tx=i.s||'';
 if(SIGRA.test(st)&&tipoBaixado(st)===i.t)st=SIGRA.exec(st)[1].slice(i.t.length).replace(/^ - /,'').trim(); // arquivo baixado do Sigraweb: sobra só o número
 if(i.t===CONH&&p.docCarga&&dig(p.docCarga).length>4&&dig(st+' '+tx.slice(0,9000)).includes(dig(p.docCarga)))return p.docCarga;
 const nome=/scan|digitaliza|whats|img[_ -]?\d|image|^doc(umento)?[ _-]?\(?\d{0,3}\)?$/i.test(st)?'':(limpaRef(st).replace(/\d{4}-\d{2}-\d{2}T[\d_:. -]*/g,' ').replace(/\b\d{2}[ .-]\d{2}[ .-]\d{4}\b|\b\d{4}-\d{2}-\d{2}\b/g,' ').match(/[A-Z0-9\/.-]*\d{4,}[A-Z0-9\/.-]*/i)||[''])[0].replace(/^[.\/-]+|[.\/-]+$/g,'');
 const rx=i.t===FAT?/(?:INVOICE|FATURA)\s*(?:N(?:O|R|UMBER|[º°])?)?\s*[.:#]*\s*([A-Z0-9][A-Z0-9\/.-]{2,24})/gi:i.t===ROM?/(?:PACKING LIST|ROMANEIO|INVOICE)\s*(?:N(?:O|R|UMBER|[º°])?)?\s*[.:#]*\s*([A-Z0-9][A-Z0-9\/.-]{2,24})/gi:/(?:B\/?L|WAYBILL|AWB|CRT)\s*(?:N(?:O|R|UMBER|[º°])?)?\s*[.:#]*\s*([A-Z0-9][A-Z0-9 -]{5,18}\d)/gi;
 const n=nome||[...tx.slice(0,6000).matchAll(rx)].map(m=>m[1].trim()).find(x=>/\d{2}/.test(x))||'';
 return i.t===ROM&&n&&nome?'PL_'+n:n}

/* ============ Janela ============ */
const host=document.createElement('div');host.id='filesync';const R=host.attachShadow({mode:'open'});
R.innerHTML=`<style>
:host{all:initial}*{box-sizing:border-box;min-width:0}[hidden]{display:none!important}
.v,.d{position:fixed;inset:0;z-index:2147483000;font:15px/1.45 "Open Sans","Segoe UI",sans-serif;color:#1d1b33}
.v{background:#14102e8c;display:grid;place-items:center;padding:20px}
.d{background:#3a0bbde6;color:#fff;display:grid;place-content:center;text-align:center;pointer-events:none}
.d b{font-size:32px;font-weight:600}.d span{font-size:17px;margin-top:8px}
.j{background:#fff;border-radius:10px;width:min(1120px,100%);max-height:calc(100vh - 40px);display:flex;flex-direction:column;overflow:hidden}
header{background:linear-gradient(90deg,#1c0a5e,#3c00c2);color:#fff;padding:14px 22px;display:flex;gap:14px;align-items:center}
h2{font-size:18px;font-weight:600;margin:0;flex:1}
button,input,select{font:inherit;color:inherit}
button{cursor:pointer;min-height:38px;padding:6px 14px;border:1px solid #cfcde0;border-radius:6px;background:#fff}
button:disabled{opacity:.45;cursor:default}.p{background:#3c00c2;border-color:#3c00c2;color:#fff;font-weight:600}
header button{background:none;color:#fff;border-color:#8a74dd}
.l{border:0;background:none;color:#3c00c2;text-decoration:underline;text-underline-offset:3px;padding:4px}
:focus-visible{outline:3px solid #a99bf0;outline-offset:1px}
.m{overflow:auto;padding:14px 22px;flex:1;min-height:240px}
.s{margin:0 0 10px;font-size:17px;font-weight:600}.a{padding:8px 12px;border-radius:6px;background:#fff0d3;color:#7d4a00;margin:0 0 10px}.a.e{background:#fde6e7;color:#a81a27}
.r{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1.35fr) minmax(0,1fr) 92px 62px;gap:4px 12px;align-items:start;padding:10px 0;border-top:1px solid #e4e2ef}
#fr{display:flex;flex-direction:column}.r.fora{opacity:.75}
.n{border:0;padding:8px 0 0;min-height:0;text-align:left;background:none;overflow-wrap:anywhere;color:#1d1b33;text-decoration:underline;text-decoration-color:#cfcde0;text-underline-offset:3px}
.w{font-size:13.5px;color:#5d5a76}.w.x{color:#a81a27;font-weight:600}
.c{position:relative}.c input,.k input{width:100%;height:38px;padding:4px 10px;border:1px solid #b9b6cf;border-radius:6px;background:#fff}
.c input{font-weight:600}.falta{border:2px solid #b3202c!important}
ul{position:fixed;z-index:5;max-height:260px;overflow:auto;margin:0;padding:4px;list-style:none;background:#fff;border:1px solid #b9b6cf;border-radius:6px;box-shadow:0 10px 26px #14102e40}
li{padding:7px 9px;border-radius:4px;cursor:pointer}li[aria-selected=true]{background:#3c00c2;color:#fff}
.t{font-size:13.5px;font-weight:600;border-radius:20px;padding:3px 10px;justify-self:start;margin-top:6px;white-space:nowrap;background:#f0eff7;color:#5d5a76}
.t.ok{background:#e0f4ea;color:#0a6a45}.t.co{background:#fff0d3;color:#7d4a00}.t.no{background:#fde6e7;color:#a81a27}
footer{border-top:1px solid #e4e2ef;padding:12px 22px;display:flex;gap:10px 18px;flex-wrap:wrap;align-items:center}
footer label{display:flex;gap:8px;align-items:center}select{height:38px;border:1px solid #b9b6cf;border-radius:6px;padding:4px 8px;background:#fff}
input[type=checkbox]{width:19px;height:19px;accent-color:#3c00c2}.g{flex:1}
ol{padding-left:22px;columns:2 340px;gap:36px}ol li{cursor:default;padding:3px 0;break-inside:avoid;overflow-wrap:anywhere}
@media(max-width:800px){.r{grid-template-columns:minmax(0,1fr) auto}.r>.c,.r>.k,.r>div:first-child{grid-column:1/-1}}
</style>
<div class="d" hidden><b></b><span>Pode soltar todos juntos</span></div>
<div class="v" hidden><div class="j" role="dialog" aria-modal="true" aria-labelledby="fst"><header><h2 id="fst"></h2><button id="fx">Fechar</button></header>
<div class="m"><p class="a" id="fa" role="status" hidden></p><p class="s" id="fs" role="status"></p><div id="fr"></div></div>
<footer id="ff"><label>Versão <select id="fv"><option>Original</option><option>Cópia</option><option>Confere com Original</option></select></label><label><input type="checkbox" id="fc" checked> Visível para clientes</label><span class="g"></span><button id="fm">Adicionar mais</button><button class="p" id="fo"></button></footer>
<footer id="fg" hidden><span class="g" id="fgt"></span><button id="fp">Salvar cópias na pasta do processo</button><button class="p" id="fz">Concluir</button></footer></div></div>
<input type="file" id="fi" multiple hidden accept=".pdf,.jpg,.jpeg,.png,.xls,.xlsx">`;
const $=i=>R.getElementById(i),V=R.querySelector('.v'),D=R.querySelector('.d'),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
let P=null,itens=[],env=false,feitos=[],seq=0;
const aviso=(t,e)=>{$('fa').hidden=!t;$('fa').textContent=t||'';$('fa').className='a'+(e?' e':'')};
const suf=()=>{const c=codigo(P);return c?c.slice(0,2)+c.slice(-4):seguro(String(P.codigo||P.id))};
const padrao=t=>seguro(t)+'-'+suf();
const docs=()=>P.documentos||[];
const oficial=t=>PORNOME.get(norm(t||''))||t||''; // BL e CONHECIMENTO DE EMBARQUE = Conhecimento de Embarque

function nomear(){ // título no Sigraweb e nome do arquivo, sem repetir
 const tit=new Set(docs().map(d=>lc(d.numero))),arq=new Set;
 for(const i of itens){i.dup='';i.falta=false;if(!i.t){i.num='';i.arq='';continue}
  const b=padrao(i.t),e=ext(i.f.name).toLowerCase(),ja=docs().filter(d=>oficial(d.tipo)===i.t).length;let k=ja+1,a=(k>1?`${b}(${k})`:b)+e;while(arq.has(lc(a)))a=`${b}(${++k})${e}`;if(!i.fora)arq.add(lc(a));i.arq=a;
  if(!i.numMan){if(COMNUM.includes(i.t))i.num=numeroDe(i,P).slice(0,50)||(i.t===CONH?b:'');else{let k=1;const q=/OUTROS$/i.test(i.t)&&!SIGRA.test(stemDe(i.f.name))&&norm(stemDe(i.f.name))!==norm(i.t)?limpaRef(stemDe(i.f.name)).replace(/ +/g,' ').trim().slice(0,38)+'-'+suf():b;i.num=q.slice(0,50);while(tit.has(lc(i.num)))i.num=q.slice(0,46)+`(${++k})`;if(k>1&&docs().some(d=>lc(d.numero)===lc(q)))i.dup='Já existe um deste tipo no processo'}}
  i.falta=!i.num.trim();
  if(COMNUM.includes(i.t)&&i.num&&docs().some(d=>oficial(d.tipo)===i.t&&(lc(d.numero)===lc(i.num)||dig(i.num).length>4&&dig(d.numero).includes(dig(i.num))))){i.dup='Já está no processo com este número';if(i.fora==null)i.fora=true}
  else if(!i.dupMan&&i.fora&&!i.dup)i.fora=null;
  if(!i.fora){if(tit.has(lc(i.num))&&!i.dup)i.dup='Número repetido';tit.add(lc(i.num))}}}
const cita=i=>{const v=codigo(P);if(!v)return'';const rs=[...refs(i.f.name),...refs(i.s||'',1)];if(rs.length)return rs.includes(v)?'':rs[0];const c=/(?<![A-Z0-9])(AI|MI|MR|ER|EM|EA)\d{4}(?!\d)/i.exec(i.f.name)?.[0].toUpperCase();return c&&c!==suf()?c:''};
const classificar=i=>{if(i.man)return;Object.assign(i,(({t,p,w,alt})=>({t,p,w,alt:alt||[]}))(reconhecer(stemDe(i.f.name),i.s||'',codigo(P).slice(0,2)||'  ')))};

async function abrir(fs){
 const c=ctl();if(!c)return;if(!V.hidden&&(env||!$('fg').hidden))return;
 if(V.hidden){P=c.p;itens=[];feitos=[];$('fr').replaceChildren();$('ff').hidden=false;$('fg').hidden=true;V.hidden=false;$('fst').textContent=`Anexar em ${P.codigo||'processo'}${P.parceiro&&P.parceiro.nome?' · '+P.parceiro.nome:''}`;aviso('');$('fx').focus()}
 else if(c.p.id!==P.id)return aviso('Você mudou de processo. Feche esta janela e solte os documentos de novo.',1);
 const ruim=[],novos=[];
 for(const f of fs){if(!f.size||/^(\.|~\$|desktop\.ini|thumbs\.db)/i.test(f.name))continue;if(!SERVE.test(ext(f.name).toLowerCase())){ruim.push(f.name+' (o Sigraweb aceita PDF, JPG, PNG e Excel)');continue}if(f.size>MAX){ruim.push(f.name+' (maior que 15 MB)');continue}
  const h=await hex(await f.arrayBuffer());if([...itens,...novos].some(i=>i.h===h)){ruim.push(f.name+' (repetido)');continue}novos.push({id:++seq,f,h,t:'',p:0,w:'',alt:[],num:'',lendo:true})}
 if(ruim.length)aviso('Não incluído: '+ruim.join('; '));itens.push(...novos);tela();
 await Promise.all(novos.map(async i=>{let r={s:''};try{r=await lerTexto(i.f)}catch{i.err=true}i.s=r.s;classificar(i);i.lendo=!!(r.img&&i.p<75);tela();if(i.lendo){try{i.s=await lerImg(r.img)}catch{i.err=true}i.lendo=false;classificar(i);tela()}}));
 // o que pede atenção sobe para o topo
 for(const i of itens)i.el.style.order=!i.t||i.falta?0:i.fora?3:i.p<75||cita(i)||i.dup?1:2}

const ESS=[[CONH,/^(conhecimento de embarque|bl)$/i],[FAT,/^fatura comercial$/i],['Romaneio de Carga',/^(romaneio|packing)/i]];
function tela(){
 nomear();for(const i of itens){if(!i.el)$('fr').append(i.el=linha(i));i.atual()}
 const v=itens.filter(i=>!i.fora),L=v.filter(i=>i.lendo).length,F=v.filter(i=>!i.lendo&&(!i.t||i.falta)).length,C=v.filter(i=>!i.lendo&&i.t&&!i.falta&&(i.p<75||cita(i)||i.dup)).length;
 const tem=t=>docs().some(d=>t.test(d.tipo||''))||v.some(i=>t.test(i.t)),ft=/^#\/importacao/.test(location.hash)?ESS.filter(e=>!tem(e[1])).map(e=>e[0]):[];
 $('fs').textContent=env?'Anexando no Sigraweb…':L?`Lendo ${L} de ${v.length} documentos…`:F?`Falta completar ${F} documento${F>1?'s':''}`:C?`${C} para conferir. O restante está pronto.`:v.length?'Tudo pronto para anexar'+(ft.length?`. Ainda falta no processo: ${ft.join(', ')}.`:'.'):'Nenhum documento novo para anexar.';
 $('fo').textContent=`Anexar ${v.length} documento${v.length===1?'':'s'}`;$('fo').disabled=env||L||F||!v.length;$('fm').disabled=env;$('fx').disabled=env}
function linha(i){
 const r=el('div','r'),a=el('div'),n=el('button','n',i.f.name),w=el('div','w'),c=el('div','c'),inp=el('input'),ul=el('ul'),k=el('div','k'),num=el('input'),arq=el('div','w'),t=el('span','t'),x=el('button','l','Retirar');
 n.title='Abrir o documento';n.onclick=()=>{const u=URL.createObjectURL(i.f);window.open(u,'_blank');setTimeout(()=>URL.revokeObjectURL(u),60000)};
 inp.placeholder='Escolha o tipo';inp.setAttribute('aria-label','Tipo de '+i.f.name);inp.setAttribute('role','combobox');inp.setAttribute('aria-expanded','false');inp.autocomplete='off';num.setAttribute('aria-label','Número de '+i.f.name);num.placeholder='Número do documento';num.maxLength=50;num.autocomplete='off';ul.hidden=true;
 a.append(n,w);c.append(inp,ul);k.append(num);c.append(arq);r.append(a,c,k,t,x);let s=0,o=[];
 const abre=q=>{const ps=norm(q).split(' ').filter(Boolean);o=ps.length?TIPOS.filter(z=>ps.every(p=>BUSCA.get(z).includes(p))):[...new Set([...(i.t?[i.t]:[]),...i.alt,...TIPOS])];s=0;ul.replaceChildren(...o.map((z,j)=>{const l=el('li','',z);l.setAttribute('aria-selected',!j);l.onpointerdown=e=>{e.preventDefault();usa(z)};return l}));ul.hidden=!o.length;const b=inp.getBoundingClientRect(),up=innerHeight-b.bottom<270&&b.top>270;Object.assign(ul.style,{left:b.left+'px',width:b.width+'px',top:up?'auto':b.bottom+3+'px',bottom:up?innerHeight-b.top+3+'px':'auto'});inp.setAttribute('aria-expanded',!ul.hidden)};
 const fecha=()=>{ul.hidden=true;inp.value=i.t;inp.setAttribute('aria-expanded','false')};
 const usa=z=>{Object.assign(i,{t:z,p:100,man:true,w:'escolhido por você',numMan:false,fora:null,dupMan:false});aprender(stemDe(i.f.name),z);fecha();tela();(i.falta?num:itens.find(q=>!q.t&&!q.lendo&&!q.fora)?.inp)?.focus()};
 i.inp=inp;inp.onfocus=()=>{inp.select();abre('')};inp.oninput=()=>abre(inp.value);inp.onblur=fecha;
 inp.onkeydown=e=>{if(/^Arrow(Up|Down)$/.test(e.key)&&!ul.hidden){e.preventDefault();ul.children[s].setAttribute('aria-selected',false);s=(s+(e.key==='ArrowDown'?1:-1)+o.length)%o.length;ul.children[s].setAttribute('aria-selected',true);ul.children[s].scrollIntoView({block:'nearest'})}else if(e.key==='Enter'&&!ul.hidden){e.preventDefault();usa(o[s])}else if(e.key==='Escape'){e.stopPropagation();fecha()}};
 num.oninput=()=>{i.num=num.value;i.numMan=true;i.fora=null;tela()};
 x.onclick=()=>{if(i.fora){i.fora=false;i.dupMan=true}else{itens=itens.filter(z=>z!==i);r.remove()}tela()};
 i.atual=()=>{const ci=cita(i),st=i.fora?['','Já existe']:i.lendo?['','Lendo…']:!i.t?['no','Escolher']:i.falta?['no','Número']:i.p<75||ci||i.dup?['co','Conferir']:['ok','Pronto'];r.className='r'+(i.fora?' fora':'');t.className='t '+st[0];t.textContent=st[1];
  if(R.activeElement!==inp)inp.value=i.t;if(R.activeElement!==num)num.value=i.num;inp.disabled=i.lendo||env;num.disabled=i.lendo||env||!i.t;x.disabled=env;x.textContent=i.fora?'Incluir':'Retirar';inp.classList.toggle('falta',!i.lendo&&!i.t);num.classList.toggle('falta',!!i.t&&i.falta);arq.textContent=i.t?i.arq:'';
  w.className='w'+(ci||i.dup?' x':'');w.textContent=ci?`Atenção: o documento cita ${ci}`:i.dup||(i.lendo?'':i.t?'Reconhecido: '+i.w:i.err?'Não consegui ler; escolha o tipo':'Não reconhecido')};
 return r}

/* ============ Anexar: mesmo caminho da tela (Adicionar / Adicionar em Lote) ============ */
const b64=f=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result.slice(r.result.indexOf(',')+1));r.onerror=()=>no(r.error);r.readAsDataURL(f)});
$('fo').onclick=async()=>{
 const c=ctl();if(!c||c.p.id!==P.id)return aviso('O processo aberto na tela mudou. Volte ao processo '+P.codigo+' para anexar.',1);
 env=true;aviso('');tela();const versao=$('fv').value,interno=!$('fc').checked,S=$svc('ProcessoDocumentoService'),fila=itens.filter(i=>!i.fora),emp=$svc('UserService').getEmpresa();
 try{if(!emp||!emp.id)throw Error('sessão do Sigraweb sem empresa selecionada');
  const lotes=[];let l=[],z=0;for(const i of fila){if(l.length&&(l.length>=(interno?1:10)||z+i.f.size>2e7)){lotes.push(l);l=[];z=0}l.push(i);z+=i.f.size}if(l.length)lotes.push(l);
  for(const lo of lotes){
   if(ctl()?.p.id!==P.id)throw Error('o processo na tela mudou');
   $('fs').textContent=`Anexando no Sigraweb… ${feitos.length} de ${feitos.length+itens.filter(i=>!i.fora).length}`;
   const ds=[];for(const i of lo)ds.push({tipo:i.t,numero:i.num.trim(),dtRecebimento:null,versao,interno,conteudo:{nome:i.arq,tipo:i.f.type,tamanho:i.f.size,conteudoBase64:await b64(i.f)}});
   // oculto do cliente: vai um a um, pela mesma rota do botão Adicionar, que é a que trata esse campo
   const res=interno?[await S.adicionarDocumento(P,ds[0])]:await S.adicionarDocumentoEmLote(P,ds),ok=Object.values(res||{}).filter(d=>d&&d.id);
   if(!ok.length)throw Error('o Sigraweb não confirmou o anexo');
   (P.documentos||=[]).push(...ok);if(ok.at(-1).processo?.dtModificacao)P.dtModificacao=ok.at(-1).processo.dtModificacao;
   feitos.push(...lo);lo.forEach(i=>i.el.remove());itens=itens.filter(i=>!lo.includes(i));
   try{c.s.montaDocumentos(P);c.s.criarDocInstrucao(ok)}catch(e){console.error('[FileSync]',e)}
   if(ok.length!==lo.length)throw Error(`o Sigraweb confirmou ${ok.length} de ${lo.length} documentos do último envio`)}
  env=false;fim()
 }catch(e){env=false;tela();aviso(`Parou: ${e?.data?.message||e?.message||(e?.status!=null?'erro '+e.status+' do Sigraweb':'falha no envio')}. ${feitos.length} anexado${feitos.length===1?'':'s'}. Confira a lista de documentos do processo antes de tentar de novo, para não duplicar.`,1)}};
function fim(){aviso('');$('fx').disabled=false;$('ff').hidden=true;$('fg').hidden=false;$('fp').hidden=!window.showDirectoryPicker;$('fgt').textContent='';$('fs').textContent=`${feitos.length} documento${feitos.length===1?' anexado':'s anexados'} em ${P.codigo}`;const o=el('ol');feitos.forEach(i=>o.append(el('li','',`${i.t}: ${i.num}`)));$('fr').replaceChildren(o);$('fz').focus()}

/* ============ Cópias com nome padrão na pasta ============ */
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('aduana-filesync',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>ok(r.result);r.onerror=no});
const guardar=async v=>{try{(await db()).transaction('k','readwrite').objectStore('k').put(v,'raiz')}catch{}};
let raiz=null;(async()=>{try{const r=(await db()).transaction('k').objectStore('k').get('raiz');r.onsuccess=()=>raiz=r.result||null}catch{}})();
$('fp').onclick=async()=>{const b=$('fp');b.disabled=true;try{
 if(raiz&&raiz.queryPermission&&await raiz.queryPermission({mode:'readwrite'})!=='granted'&&await raiz.requestPermission({mode:'readwrite'})!=='granted')raiz=null;
 if(!raiz){raiz=await showDirectoryPicker({id:'processos',mode:'readwrite'});guardar(raiz)}
 $('fgt').textContent='Procurando a pasta do processo…';const v=codigo(P),nome=seguro(String(P.codigo).replace('/','-'));let ach=refs(raiz.name).includes(v)?{h:raiz,p:raiz.name}:null,nv=[{h:raiz,p:raiz.name}];
 for(let d=0;d<3&&!ach&&v;d++){const px=[];for(const q of nv)for await(const h of q.h.values()){if(h.kind!=='directory'||h.name[0]==='.')continue;const rr=refs(h.name),z={h,p:q.p+' › '+h.name};if(rr.includes(v))ach||=z;else if(!rr.length)px.push(z)}nv=px}
 const dir=ach?ach.h:await raiz.getDirectoryHandle(nome,{create:true}),tem=new Map;for await(const h of dir.values())tem.set(lc(h.name),h);
 const hs=new Set;for(const h of tem.values())if(h.kind==='file'){const f=await h.getFile();if(feitos.some(i=>i.f.size===f.size))hs.add(await hex(await f.arrayBuffer()))}
 let n=0,j=0;for(const i of feitos){if(hs.has(i.h)){j++;continue}const e=ext(i.arq),s=padrao(i.t);let k=1,a=s+e;while(tem.has(lc(a)))a=`${s}(${++k})${e}`;const h=await dir.getFileHandle(a,{create:true}),w=await h.createWritable();await w.write(i.f);await w.close();tem.set(lc(a),h);n++}
 $('fgt').textContent=`${n} cópia${n===1?' salva':'s salvas'} em ${ach?ach.p:raiz.name+' › '+nome}${j?`. ${j} já estava${j>1?'m':''} na pasta.`:''}`;b.hidden=true
 }catch(e){$('fgt').textContent=e.name==='AbortError'?'':'Não foi possível salvar na pasta: '+(e.message||e.name)}b.disabled=false};

/* ============ Baixar já com o nome padrão ============
   O Sigraweb monta o nome do download (tipo - número - código - processo) e ignora o nome enviado no anexo.
   Todo download passa por DownloadService.download; aqui só o nome muda, nunca o conteúdo. Em dúvida, segue o original. */
let clicado=null;
const nomeDoc=(d,s,p)=>{const t=oficial(d.tipo),c=codigo(p);if(!t||!c)return'';const id=x=>+(x.id||x._id||0),k=(s.documentos||[]).filter(x=>oficial(x.tipo)===t).sort((a,b)=>id(a)-id(b)).indexOf(d)+1;return seguro(t)+'-'+c.slice(0,2)+c.slice(-4)+(k>1?`(${k})`:'')};
function zipRenomeado(u,novo){ // reescreve só os nomes dentro do ZIP
 const v=new DataView(u.buffer,u.byteOffset,u.length);let e=u.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw Error('zip');
 const n=v.getUint16(e+10,true),cd=v.getUint32(e+16,true);if(n===65535||cd===0xffffffff)throw Error('zip64');
 const L=[];for(let p=cd,i=0;i<n;i++){if(v.getUint32(p,true)!==0x02014b50)throw Error('zip');const a=v.getUint16(p+28,true),x=v.getUint16(p+30,true),c=v.getUint16(p+32,true),nb=u.subarray(p+46,p+46+a),f=v.getUint16(p+8,true);
  L.push({c:u.slice(p,p+46),o:v.getUint32(p+42,true),nome:new TextDecoder('utf-8').decode(nb)});p+=46+a+x+c}
 const lim=L.map(x=>x.o).concat(cd).sort((a,b)=>a-b),us=new Set,P1=[],P2=[];let pos=0;
 for(const x of L){if(v.getUint32(x.o,true)!==0x04034b50)throw Error('zip');
  const m=/^(.*\/)?([^\/]*)$/.exec(x.nome),ex=ext(m[2]);let b=novo(m[2]),nm=x.nome;if(b){let k=1;nm=(m[1]||'')+b+ex;while(us.has(lc(nm)))nm=(m[1]||'')+`${b}_${++k}${ex}`}us.add(lc(nm));
  const ds=x.o+30+v.getUint16(x.o+26,true)+v.getUint16(x.o+28,true),df=lim[lim.indexOf(x.o)+1],nb=new TextEncoder().encode(nm),lh=u.slice(x.o,x.o+30),a=new DataView(lh.buffer),c=new DataView(x.c.buffer);
  a.setUint16(6,a.getUint16(6,true)|2048,true);a.setUint16(26,nb.length,true);a.setUint16(28,0,true);
  c.setUint16(8,c.getUint16(8,true)|2048,true);c.setUint16(28,nb.length,true);c.setUint16(30,0,true);c.setUint16(32,0,true);c.setUint32(42,pos,true);
  const dados=u.subarray(ds,df);P1.push(lh,nb,dados);P2.push(x.c,nb);pos+=30+nb.length+dados.length}
 const tc=P2.reduce((s,x)=>s+x.length,0),f=new DataView(new ArrayBuffer(22));f.setUint32(0,0x06054b50,true);f.setUint16(8,n,true);f.setUint16(10,n,true);f.setUint32(12,tc,true);f.setUint32(16,pos,true);
 const r=new Uint8Array(pos+tc+22);let q=0;for(const x of[...P1,...P2,new Uint8Array(f.buffer)]){r.set(x,q);q+=x.length}return r}
const deB64=t=>{const b=atob(t),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
const paraB64=u=>{const p=[];for(let i=0;i<u.length;i+=0x6000)p.push(btoa(String.fromCharCode.apply(null,u.subarray(i,i+0x6000))));return p.join('')};
function renomeado(a,nome){
 const c=ctl(),cl=clicado;clicado=null;if(!c||!a||!a.conteudoBase64||!codigo(c.p))return null;
 const ds=c.s.documentos||[],bruto=String(a.nome||nome||'');
 if(/\.zip$/i.test(bruto)||/\.zip$/i.test(nome||'')){
  const z=zipRenomeado(deB64(a.conteudoBase64),n=>{const m=/ - (\d+) - (\d+)$/.exec(stemDe(n));if(!m||+m[2]!==+c.p.id)return'';const d=ds.find(x=>+(x.id||0)===+m[1]||+(x._id||0)===+m[1]);return d?nomeDoc(d,c.s,c.p):''});
  return[{...a,conteudoBase64:paraB64(z),tamanho:z.length},nome]}
 const st=lc(stemDe(bruto).replace(new RegExp('^'+c.p.id+'_'),'')),ig=bruto.startsWith(c.p.id+'_')?ds.filter(d=>d.id&&lc(d.numero)===st):[];
 const d=cl&&Date.now()-cl.em<60000&&(cl.d.readOnly||!ig.length||ig.includes(cl.d))?cl.d:ig.length===1?ig[0]:null,b=d&&nomeDoc(d,c.s,c.p);
 return b?[a,b+(ext(bruto)||ext(nome||'')).toLowerCase()]:null}
function ligarDownload(c){
 if(c.s.baixar&&!c.s.baixar.__fs){const o=c.s.baixar,f=function(d){clicado={d,em:Date.now()};return o.apply(this,arguments)};f.__fs=1;c.s.baixar=f}
 const D=$svc('DownloadService');if(D.download.__fs)return;const o=D.download;
 const f=function(a,t,nome){if(!this._captura)try{const r=renomeado(a,nome);if(r)return o.call(this,r[0],t,r[1])}catch(e){console.error('[FileSync] download sem renomear:',e)}return o.apply(this,arguments)};f.__fs=1;D.download=f}

/* ============ Entrada ============ */
const fechar=()=>{if(env)return;V.hidden=true;itens=[];feitos=[];$('fr').replaceChildren()};
$('fx').onclick=$('fz').onclick=fechar;$('fm').onclick=()=>$('fi').click();$('fi').onchange=()=>{const l=[...$('fi').files];$('fi').value='';if(l.length)abrir(l)};
V.addEventListener('keydown',e=>{if(e.key==='Escape'&&!itens.length)fechar();
 if(e.key==='Tab'){const q=[...V.querySelectorAll('button,input,select')].filter(z=>!z.disabled&&z.getClientRects().length),a=q[0],b=q.at(-1);if(e.shiftKey&&R.activeElement===a){e.preventDefault();b.focus()}else if(!e.shiftKey&&R.activeElement===b){e.preventDefault();a.focus()}}
 e.stopPropagation()});
let dd=0;const arq=e=>[...(e.dataTransfer?.types||[])].includes('Files'),nosso=e=>arq(e)&&ctl()&&!document.querySelector('.modal.in,.modal.show');
const some=()=>{dd=0;D.hidden=true};
addEventListener('dragenter',e=>{if(!nosso(e))return;e.preventDefault();dd++;D.querySelector('b').textContent=`Solte para anexar em ${ctl().p.codigo}`;D.hidden=false},true);
addEventListener('dragleave',e=>{if(!D.hidden&&--dd<=0)some()},true);
addEventListener('dragover',e=>{if(nosso(e)){e.preventDefault();e.stopPropagation()}},true);
addEventListener('drop',async e=>{if(!nosso(e))return some();e.preventDefault();e.stopImmediatePropagation();some();
 const it=[...e.dataTransfer.items].filter(i=>i.kind==='file').map(i=>({d:i.webkitGetAsEntry?.(),f:i.getAsFile()})),l=[];
 for(const{d,f}of it){if(!d?.isDirectory){if(f)l.push(f);continue}const rd=d.createReader();let p;do{p=await new Promise((ok,no)=>rd.readEntries(ok,no));for(const x of p)if(x.isFile)l.push(await new Promise((ok,no)=>x.file(ok,no)))}while(p.length)}
 if(l.length)abrir(l)},true);
addEventListener('beforeunload',e=>{if(env)e.preventDefault()});
function botao(){if(!host.isConnected)document.body.append(host);const c=ctl();if(!c)return;try{ligarDownload(c)}catch(e){console.error('[FileSync]',e)}if(c.e.querySelector('#fs-faixa'))return;
 const f=el('button','btn btn-default');f.id='fs-faixa';f.type='button';f.style.cssText='display:block;width:100%;margin:10px 0;padding:16px;border:2px dashed #7a5be0;background:#f6f3ff;color:#2b0a8f;font-weight:600;white-space:normal';f.textContent='FileSync: solte aqui todos os documentos, ou clique para escolher';f.onclick=()=>$('fi').click();const h=c.e.querySelector('h3');h?h.after(f):c.e.prepend(f)}
setInterval(botao,1200);botao();
})();
