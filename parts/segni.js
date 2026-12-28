/* ================= SEGNI SULLE DOMANDE: evidenziare, sottolineare, cerchiare, disegnare =================
   Un segno appartiene alla domanda, non alla schermata: si ritrova ovunque la domanda compaia.
   È ancorato alle lettere del testo (non ai pixel), così resta al suo posto con altri schermi, altre dimensioni
   del testo e con le risposte mescolate. Campi: 0 = domanda, 1-4 = risposte nell'ordine originale (1 = giusta).
   Testo:  ["h"|"u", campo, inizio, fine, colore]
   Forme:  ["o"|"r"|"t"|"s"|"a", campo, lettera, dx, dy, larghezza, altezza, colore]   (misure in centesimi di em)
   Matita: ["p", campo, lettera, dx, dy, [x,y,…], colore]
   In fondo può esserci lo spessore, 1-4 (assente = 2, medio).
   Salvati in S.n["d:<numero>"] = [ora, testo JSON]: si sincronizzano come le domande salvate. */
const ANN_MAX=60000; // limite dei segni di una domanda, lo stesso di cleanNotes: oltre, il testo verrebbe tagliato e i segni persi
const ANN_COL=["#FFD600","#FF6D00","#E53935","#EC407A","#8E24AA","#1E88E5","#00ACC1","#43A047","#212121"];
const ANN_COLN=["Giallo","Arancione","Rosso","Rosa","Viola","Blu","Azzurro","Verde","Nero"];
const annI=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ANN_TOOLS=[
  ["h","Evidenzia",annI('<path d="M5 15 15 5l4 4L9 19H5z"/><path d="M3 22h18" stroke-width="3"/>'),"Passa sopra le parole da evidenziare."],
  ["u","Sottolinea",annI('<path d="M7 4v7a5 5 0 0 0 10 0V4M5 21h14"/>'),"Passa sopra le parole da sottolineare."],
  ["o","Cerchio",annI('<ellipse cx="12" cy="12" rx="9" ry="7"/>'),"Tocca una parola per cerchiarla, o trascina per disegnare."],
  ["r","Rettangolo",annI('<rect x="3" y="6" width="18" height="12" rx="1"/>'),"Tocca una parola per riquadrarla, o trascina per disegnare."],
  ["t","Triangolo",annI('<path d="M12 4 21 20H3z"/>'),"Tocca una parola, o trascina per disegnare."],
  ["s","Stella",annI('<path d="m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z"/>'),"Tocca una parola, o trascina per disegnare."],
  ["a","Freccia",annI('<path d="M4 20 20 4M10 4h10v10"/>'),"Trascina da dove parte a dove punta."],
  ["p","Matita",annI('<path d="M3 17c3-8 6-8 7-3s4 5 5 0 3-6 6-5"/>'),"Scrivi o disegna a mano libera."],
  ["x","Gomma",annI('<path d="m8 20-5-5L14 4l6 6-10 10zM8 20h12M9 9l6 6"/>'),"Passa sopra i segni per cancellarli."]];
const ANN_W=[0,1.4,2.6,4.8,8], ANN_WU=[0,.07,.15,.26,.4], ANN_WN=["","Fine","Medio","Grosso","Molto grosso"]; // spessori: forme e matita in px, sottolineatura in em
const annW=(m,i)=>[1,2,3,4].includes(m[i])?m[i]:2;
const ANN_KEY="palestra-ocf-penna";
const ann={tool:null, col:ANN_COL[0], custom:"#6D4C41", w:2, cover:false, undo:{}, seen:{}, drag:null, open:null, pen:navigator.maxTouchPoints>0 && Math.min(screen.width,screen.height)>=700, last:"p", prev:null, tap:null}; // pen: su iPad, o dove si è usata una Pencil, il dito scorre e basta; su iPhone segna il dito
try{ const c=JSON.parse(lsGet(ANN_KEY)||"{}"); if(/^#[0-9a-f]{6}$/i.test(c.col)) ann.col=c.col; if(/^#[0-9a-f]{6}$/i.test(c.custom)) ann.custom=c.custom; if([1,2,3,4].includes(c.w)) ann.w=c.w; ann.cover=c.cover===true; if(c.pen) ann.pen=true; }catch(e){}
// i colori aggiunti da te: una nota come le altre, quindi uguali su tutti i dispositivi
const ANN_MINE="k:colori", ANN_MINE_MAX=20;
function annMine(){ let a=[]; try{ a=JSON.parse(((S.n||{})[ANN_MINE]||[])[1]||"[]"); }catch(e){} return [...new Set((Array.isArray(a)?a:[]).filter(c=>typeof c==="string"&&/^#[0-9a-f]{6}$/.test(c)))].slice(0,ANN_MINE_MAX); }
function annMineSet(a){ if(!S.n) S.n={}; const old=S.n[ANN_MINE]; S.n[ANN_MINE]=[Math.max(Date.now(),(old?old[0]:0)+1), JSON.stringify(a)]; lsWrite(); if(IN_CLAUDE) artifactSave(); else queueSync(1500); }
const annPrefs=()=>JSON.stringify({col:ann.col,custom:ann.custom,w:ann.w,cover:ann.cover,pen:ann.pen?1:0});
const annField=(n,f)=>f===0?Q[n-1][4]:Q[n-1][4+f];
const _annCache=new Map();
function annOf(n){ // i dati arrivano anche dal server: si accetta solo ciò che ha la forma giusta
  const raw=((S.n||{})["d:"+n]||[])[1]||"", c=_annCache.get(n); if(c && c.raw===raw) return c.v;
  let a=[]; try{ a=raw?JSON.parse(raw):[]; }catch(e){}
  const num=(v,l)=>Number.isFinite(v)&&Math.abs(v)<=l, col=v=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v);
  const v=(Array.isArray(a)?a:[]).filter(m=>{ if(!Array.isArray(m) || ![0,1,2,3,4].includes(m[1])) return false; const len=annField(n,m[1]).length;
    if(!Number.isInteger(m[2]) || m[2]<0 || m[2]>=len) return false;
    if(m[0]==="h"||m[0]==="u") return Number.isInteger(m[3]) && m[3]>m[2] && m[3]<=len && col(m[4]);
    if(["o","r","t","s","a"].includes(m[0])) return [3,4,5,6].every(i=>num(m[i],2e4)) && col(m[7]);
    return m[0]==="p" && num(m[3],2e4) && num(m[4],2e4) && Array.isArray(m[5]) && m[5].length>=4 && m[5].length%2===0 && m[5].every(x=>num(x,2e4)) && col(m[6]); });
  _annCache.set(n,{raw,v}); return v;
}
// scrivere tutto lo storico a ogni tratto rallenterebbe la Pencil: si salva appena la mano si ferma (e sempre quando si esce)
let annSaveT=null; function annSave(){ clearTimeout(annSaveT); annSaveT=setTimeout(()=>{ if(ann.drag) return annSave(); lsWrite(); if(IN_CLAUDE) artifactSave(); else queueSync(1500); },400); }
function annUndo(n){ // passi da annullare; se nel frattempo i segni sono cambiati da un altro dispositivo si riparte, se no si cancellerebbero i suoi
  const raw=((S.n||{})["d:"+n]||[])[1]||""; if(ann.seen[n]!==raw){ ann.seen[n]=raw; ann.undo[n]=[]; } return ann.undo[n]; }
function annSet(n, marks, noUndo){
  const t=marks.length?JSON.stringify(marks):""; if(t.length>ANN_MAX) return false;
  const U=annUndo(n); if(!noUndo) U.push(annOf(n));
  if(!S.n) S.n={}; markDirty("d:"+n); const old=S.n["d:"+n]; S.n["d:"+n]=[Math.max(Date.now(),(old?old[0]:0)+1), t]; ann.seen[n]=t;
  annSave(); return true;
}
function annotated(ids){ return ids.filter(n=>annOf(n).length); }
// --- testo con evidenziature e sottolineature
function annInk(hex){ // tinta chiara dell'evidenziatore e colore delle lettere che ci si legge sopra
  const c=[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*.6+255*.4)); return `background:rgb(${c});color:${(c[0]*299+c[1]*587+c[2]*114)/1000<125?"#fff":"#1F2937"}`; }
function annText(n,f){
  const t=annField(n,f), M=annOf(n).filter(m=>m[1]===f && (m[0]==="h"||m[0]==="u")); if(!M.length) return esc(t);
  const cut=[...new Set([0,t.length,...M.flatMap(m=>[m[2],m[3]])])].sort((a,b)=>a-b); let h="";
  for(let i=0;i<cut.length-1;i++){ const a=cut[i], b=cut[i+1], on=M.filter(m=>m[2]<=a && m[3]>=b), hi=on.filter(m=>m[0]==="h").pop(), un=on.filter(m=>m[0]==="u").pop(), s=esc(t.slice(a,b));
    h+= hi||un ? `<span style="${hi?annInk(hi[4]):""}${un?`;text-decoration:underline ${un[4]} ${ANN_WU[annW(un,5)]}em;text-underline-offset:.16em;text-decoration-skip-ink:none`:""}">${s}</span>` : s; }
  return h;
}
const annSpan=(n,f)=>`<span data-f="${f}">${annText(n,f)}</span>`;
// --- misure: tutto nelle coordinate del riquadro .ann, anche se la pagina è ingrandita
function annGeo(box){ const r=box.getBoundingClientRect(), k=r.width/box.offsetWidth||1; return {k, x:v=>(v-r.left)/k, y:v=>(v-r.top)/k}; }
function annRange(span,a,b){ // intervallo di lettere dentro un campo già spezzato in pezzi colorati
  const w=document.createTreeWalker(span,NodeFilter.SHOW_TEXT), R=document.createRange(); let p=0, node, started=false;
  while((node=w.nextNode())){ const e=p+node.length; if(!started && a<e){ R.setStart(node,a-p); started=true; } if(started && b<=e){ R.setEnd(node,b-p); return R; } p=e; }
  return null;
}
function annRects(box,f,a,b){ const s=box.querySelector(`[data-f="${f}"]`), R=s&&annRange(s,a,b); if(!R) return []; const g=annGeo(box);
  return [...R.getClientRects()].filter(r=>r.width>0).map(r=>({x:g.x(r.left), y:g.y(r.top), w:r.width/g.k, h:r.height/g.k})); }
const annEm=(box,f)=>parseFloat(getComputedStyle(box.querySelector(`[data-f="${f}"]`)).fontSize)||16;
function annShape(k,x,y,w,h){
  if(k==="o") return `<ellipse cx="${x+w/2}" cy="${y+h/2}" rx="${Math.abs(w/2)}" ry="${Math.abs(h/2)}"/>`;
  if(k==="r") return `<rect x="${x}" y="${y}" width="${Math.abs(w)}" height="${Math.abs(h)}" rx="3"/>`;
  if(k==="t") return `<path d="M${x+w/2} ${y}L${x+w} ${y+h}H${x}Z"/>`;
  if(k==="s"){ const P=[]; for(let i=0;i<10;i++){ const r=i%2?.21:.5, a=-Math.PI/2+i*Math.PI/5; P.push(`${x+w/2+Math.cos(a)*r*w} ${y+h/2+Math.sin(a)*r*h}`); } return `<path d="M${P.join("L")}Z"/>`; }
  const X=x+w, Y=y+h, a=Math.atan2(h,w), q=Math.min(14,Math.hypot(w,h)*.4), p=d=>`${X-Math.cos(a+d)*q} ${Y-Math.sin(a+d)*q}`;
  return `<path d="M${x} ${y}L${X} ${Y}M${p(.5)}L${X} ${Y}L${p(-.5)}"/>`;
}
function annCurve(P){ // punti [x,y,…] uniti da curve, così la scrittura non è spezzata
  if(P.length<6) return `<path d="M${P[0]} ${P[1]}L${P[P.length-2]} ${P[P.length-1]}"/>`; let d=`M${P[0]} ${P[1]}`;
  for(let i=2;i<P.length-2;i+=2) d+=`Q${P[i]} ${P[i+1]} ${(P[i]+P[i+2])/2} ${(P[i+1]+P[i+3])/2}`; return `<path d="${d}L${P[P.length-2]} ${P[P.length-1]}"/>`; }
function annThin(P,tol){ // toglie i punti che non cambiano la forma (Douglas-Peucker): meno spazio, stesso disegno
  const n=P.length/2, keep=new Uint8Array(n), st=[[0,n-1]]; keep[0]=keep[n-1]=1;
  while(st.length){ const [a,b]=st.pop(), ax=P[a*2], ay=P[a*2+1], dx=P[b*2]-ax, dy=P[b*2+1]-ay, L2=dx*dx+dy*dy; let m=-1, md=tol;
    for(let i=a+1;i<b;i++){ const px=P[i*2]-ax, py=P[i*2+1]-ay, u=L2?Math.max(0,Math.min(1,(px*dx+py*dy)/L2)):0, q=Math.hypot(px-u*dx,py-u*dy); if(q>md){ md=q; m=i; } }
    if(m>0){ keep[m]=1; st.push([a,m],[m,b]); } }
  return P.filter((_,i)=>keep[i>>1]); }
function annPaint(box, draft){
  const n=+box.dataset.ann; let h=""; box._m=annOf(n);
  box._m.forEach((m,i)=>{ if(m[0]==="h"||m[0]==="u"||!box.querySelector(`[data-f="${m[1]}"]`)||(m[1]>0 && box.dataset.hide)) return;
    let c=annRects(box,m[1],m[2],m[2]+1)[0]; for(let j=m[2]-1;!c && j>=0;j--){ const q=annRects(box,m[1],j,j+1)[0]; if(q) c={x:q.x+q.w,y:q.y}; } if(!c) return; // uno spazio finito a capo non ha misura: vale la lettera prima
    const e=annEm(box,m[1])/100, x=c.x+m[3]*e, y=c.y+m[4]*e;
    const g=m[0]==="p" ? annCurve(m[5].map((v,j)=>(j%2?y:x)+v*e)) : annShape(m[0],x,y,m[5]*e,m[6]*e);
    h+=`<g data-i="${i}" stroke="${m[0]==="p"?m[6]:m[7]}" stroke-width="${ANN_W[annW(m,m[0]==="p"?7:8)]}">${g}</g>`; });
  let svg=box.querySelector(":scope>.ann-svg"); if(!svg){ svg=document.createElementNS("http://www.w3.org/2000/svg","svg"); svg.setAttribute("class","ann-svg"); svg.setAttribute("aria-hidden","true"); box.appendChild(svg); }
  svg.innerHTML=`<g fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${h}${draft||""}</g>`;
}
function annRefresh(box){ const n=+box.dataset.ann; box.querySelectorAll("[data-f]").forEach(s=>{ const f=+s.dataset.f; s.innerHTML = f>0 && box.dataset.hide ? esc(annField(n,f)) : annText(n,f); }); annPaint(box); annTouch(box); }
// --- barra degli strumenti
function annBarHTML(n,wait){
  const onAns=wait && annOf(n).some(m=>m[1]>0);
  const mine=annMine(), isMine=mine.includes(ann.col), any=!ANN_COL.includes(ann.col) && !isMine, t=ANN_TOOLS.find(x=>x[0]===ann.tool);
  return `<div class="ann-grp" role="group" aria-label="Strumenti">${ANN_TOOLS.map(([k,l,i])=>`<button type="button" class="ann-t" data-at="${k}" aria-pressed="${ann.tool===k}" aria-label="${l}" title="${l}">${i}</button>`).join("")}
      <button type="button" class="ann-t" data-aundo ${annUndo(n).length?"":"disabled"} aria-label="Annulla l'ultimo segno" title="Annulla">${annI('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>')}</button>
      <button type="button" class="ann-t" data-aclear ${annOf(n).length?"":"disabled"} aria-label="Togli tutti i segni" title="Togli tutti i segni">${annI('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>')}</button></div>
    <div class="ann-grp" role="group" aria-label="Colore">${ANN_COL.map((c,i)=>`<button type="button" class="ann-c" data-ac="${c}" style="--c:${c}" aria-pressed="${ann.col===c}" aria-label="${ANN_COLN[i]}" title="${ANN_COLN[i]}"><i></i></button>`).join("")}${mine.map((c,i)=>`<button type="button" class="ann-c" data-ac="${c}" style="--c:${c}" aria-pressed="${ann.col===c}" aria-label="Mio colore ${i+1}" title="Mio colore ${i+1}"><i></i></button>`).join("")}
      <label class="ann-any" style="--c:${any?ann.col:ann.custom}" title="Qualsiasi colore"><i></i><input type="color" data-acustom value="${any?ann.col:ann.custom}" aria-label="Scegli un altro colore"></label></div>
    <div class="ann-grp ann-ws" role="group" aria-label="Spessore del tratto">${[1,2,3,4].map(i=>`<button type="button" class="ann-t" data-aw="${i}" aria-pressed="${ann.w===i}" aria-label="Tratto: ${ANN_WN[i]}" title="${ANN_WN[i]}" ${ann.tool==="h"||ann.tool==="x"?"disabled":""}><i style="height:${ANN_W[i]}px"></i></button>`).join("")}</div>
    ${any?`<button type="button" class="btn btn-filled btn-sm ann-dito" data-aadd ${mine.length>=ANN_MINE_MAX?"disabled":""}><i class="ann-dot" style="--c:${ann.col}"></i>${mine.length>=ANN_MINE_MAX?`Hai già ${ANN_MINE_MAX} colori: togline uno`:"Salva questo colore"}</button>`:isMine?`<button type="button" class="btn btn-outlined btn-sm ann-dito" data-adel><i class="ann-dot" style="--c:${ann.col}"></i>Togli dai miei colori</button>`:""}
    ${wait||state.view==="session"?`<button type="button" class="btn btn-outlined btn-sm ann-dito" data-acover ${wait&&(onAns||ann.cover)?"":"disabled"}>${ann.cover?"Mostra i segni sulle risposte":"Nascondi i segni sulle risposte"}</button>`:""}
    <span class="ann-msg" aria-live="polite">${t?`<b>${t[1]}.</b> ${t[3]} ${ann.pen?(ann.tool==="x"?"Il dito scorre. Due tocchi rapidi con la punta: penna.":"Il dito scorre. Due tocchi rapidi con la punta: gomma."):"Ritocca lo strumento per spegnerlo."}`:"Scegli uno strumento per segnare la domanda. I segni si salvano da soli."}</span>`;
}
function annMsg(box,t){ const e=box.parentNode.querySelector(".ann-msg"); if(e){ e.textContent=t; e.classList.add("warn"); } }
function annBar(bar,box){ // collega una barra al suo riquadro
  let was=""; const n=+box.dataset.ann, draw=()=>{ const h=annBarHTML(n,!!box.dataset.wait); if(h===was && !bar.querySelector(".warn")) return;
    // la domanda non deve mai spostarsi sotto la penna: la barra ha altezza fissa e, se cambia lo stesso, si compensa scorrendo
    if(!was){ bar.innerHTML=was=h; return; } // appena creata: non c'è niente da compensare, se no la pagina salterebbe a ogni risposta
    const y=box.getBoundingClientRect().top; bar.innerHTML=was=h; const d=box.getBoundingClientRect().top-y; if(Math.abs(d)>.5) window.scrollBy(0,d); }, keep=()=>lsSet(ANN_KEY,annPrefs());
  draw(); bar._draw=draw;
  bar.onclick=e=>{ if(e.target.dataset.acustom!=null){ ann.col=e.target.value.toLowerCase(); keep(); bar.querySelectorAll(".ann-c").forEach(c=>c.setAttribute("aria-pressed","false")); return; } // riprendere lo stesso colore non fa scattare «change»
    const b=e.target.closest("button"); if(!b) return;
    if(b.dataset.at){ if(ann.tool && ann.tool!=="x") ann.prev=ann.tool; ann.tool=ann.tool===b.dataset.at?null:b.dataset.at; if(ann.tool && ann.tool!=="x") ann.last=ann.tool; }
    else if(b.dataset.aw){ ann.w=+b.dataset.aw; keep(); }
    else if(b.dataset.aadd!=null) annMineSet([...annMine(),ann.col]);
    else if(b.dataset.adel!=null){ annMineSet(annMine().filter(c=>c!==ann.col)); ann.custom=ann.col; }
    else if(b.dataset.acover!=null){ ann.cover=!ann.cover; keep(); if(ann.cover) box.dataset.hide="1"; else delete box.dataset.hide; annRefresh(box); }
    else if(b.dataset.ac){ ann.col=b.dataset.ac; keep(); }
    else if(b.dataset.aundo!=null){ const p=annUndo(n).pop(); if(p) annSet(n,p,true); annRefresh(box); }
    else if(b.dataset.aclear!=null){ annSet(n,[]); annRefresh(box); }
    const q=b.dataset.at?`[data-at="${b.dataset.at}"]`:b.dataset.ac?`[data-ac="${b.dataset.ac}"]`:b.dataset.aw?`[data-aw="${b.dataset.aw}"]`:null; draw(); annTouch(box); if(q) bar.querySelector(q).focus({preventScroll:true}); };
  bar.onchange=e=>{ if(e.target.dataset.acustom==null) return; ann.col=ann.custom=e.target.value.toLowerCase(); keep(); draw(); };
}
// --- disegno: uno strato trasparente sopra il testo, presente solo con uno strumento acceso
function annTouch(box){
  const bar=box.parentNode.querySelector(":scope>.ann-bar"); let L0=box.querySelector(":scope>.ann-layer");
  if(!bar || !(ann.tool || navigator.maxTouchPoints>0)){ if(L0) L0.remove(); return; }
  if(!L0){ L0=document.createElement("div"); L0.className="ann-layer"; box.appendChild(L0); annBind(box,L0); }
  L0.style.cursor=ann.tool?"":"auto"; L0.style.touchAction=ann.pen||!ann.tool?"pan-y pinch-zoom":"none";
  // con i segni sulle risposte nascosti si segna solo la domanda; altrimenti si scrive ovunque e un tocco su una risposta la sceglie (annPick)
  const q=box.dataset.hide && box.querySelector(".quesito-box");
  Object.assign(L0.style, q?{left:q.offsetLeft+"px",top:q.offsetTop+"px",width:q.offsetWidth+"px",height:q.offsetHeight+"px"}:{left:0,top:0,width:"100%",height:"100%"});
}
function annChars(box){ // posizione di ogni lettera visibile
  const n=+box.dataset.ann, g=annGeo(box), out=[], R=document.createRange();
  box.querySelectorAll("[data-f]").forEach(s=>{ const f=+s.dataset.f; if(f>0 && box.dataset.hide) return; const w=document.createTreeWalker(s,NodeFilter.SHOW_TEXT); let p=0, t;
    while((t=w.nextNode())){ for(let i=0;i<t.length;i++){ R.setStart(t,i); R.setEnd(t,i+1); const r=R.getBoundingClientRect(); if(r.width>0) out.push({f, i:p+i, x:g.x(r.left), y:g.y(r.top), w:r.width/g.k, h:r.height/g.k}); } p+=t.length; } });
  return out;
}
function annNear(C,x,y,f){ let best=null, bd=1e12; for(const c of C){ if(f!=null && c.f!==f) continue; const dx=Math.max(c.x-x,0,x-c.x-c.w), dy=Math.max(c.y-y,0,y-c.y-c.h), d=dx*dx+dy*dy*9; if(d<bd){ bd=d; best=c; } } return best; }
function annAt(box,C,x,y){ // la lettera più vicina, restando nel riquadro toccato (un segno in un angolo della domanda è della domanda)
  const g=annGeo(box); for(const s of box.querySelectorAll("[data-f]")){ const r=s.closest(".quesito-box,.quesito-alt-row,.q,.a").getBoundingClientRect(), f=+s.dataset.f;
    if(x>=g.x(r.left) && x<=g.x(r.right) && y>=g.y(r.top) && y<=g.y(r.bottom)){ const c=annNear(C,x,y,f); if(c) return c; } }
  return annNear(C,x,y); }
function annWord(n,f,i){ // la parola intera attorno a una lettera (l'articolo con l'apostrofo resta a parte)
  const t=annField(n,f), ok=c=>c!==undefined && /[\p{L}\p{N}%€]/u.test(c); let a=i, b=i+1; if(!ok(t[i])) return [a,b];
  while(ok(t[a-1])) a--; while(ok(t[b]) || (/[.,\-\/]/.test(t[b]||"") && ok(t[b+1]))) b++; while(/[.,\-\/]/.test(t[a-1]||"") && ok(t[a-2])){ a--; while(ok(t[a-1])) a--; } return [a,b]; }
function annSpanOf(n,A,B){ const lo=Math.min(A.i,B.i), hi=Math.max(A.i,B.i); let a=annWord(n,A.f,lo)[0], b=annWord(n,A.f,hi)[1]; const t=annField(n,A.f);
  while(a<b-1 && /\s/.test(t[a])) a++; while(b>a+1 && /\s/.test(t[b-1])) b--; return [a,b]; }
function annPaintOver(marks,k,f,a,b,col,w){ // un nuovo tratto sostituisce quelli dello stesso tipo che copre: niente doppioni nascosti
  const out=[]; for(const m of marks){ if(m[0]!==k || m[1]!==f || m[3]<=a || m[2]>=b){ out.push(m); continue; } if(m[2]<a) out.push([k,f,m[2],a,...m.slice(4)]); if(m[3]>b) out.push([k,f,b,m[3],...m.slice(4)]); }
  out.push([k,f,a,b,col,...w]); return out; }
function annErase(box,C,x,y,edge){ // segni sotto la gomma
  const n=+box.dataset.ann, M=annOf(n), g=annGeo(box), svg=box.querySelector(":scope>.ann-svg"); let hit=-1, bd=16;
  svg.querySelectorAll("[data-i]").forEach(e=>e.querySelectorAll("*").forEach(s=>{ const bb=s.getBBox(); if(x<bb.x-bd||x>bb.x+bb.width+bd||y<bb.y-bd||y>bb.y+bb.height+bd) return; const len=s.getTotalLength?s.getTotalLength():0; for(let d=0;d<=len;d+=5){ const p=s.getPointAtLength(d), q=Math.hypot(p.x-x,p.y-y); if(q<bd){ bd=q; hit=+e.dataset.i; } } }));
  if(hit<0){ const c=annNear(C.filter(c=>M.some(m=>(m[0]==="h"||m[0]==="u") && m[1]===c.f && c.i>=m[2] && c.i<m[3])),x,y); if(c && x>=c.x-8 && x<=c.x+c.w+8 && y>=c.y-6 && y<=c.y+c.h+8) for(let i=M.length-1;i>=0 && hit<0;i--){ const m=M[i]; if((m[0]==="h"||m[0]==="u") && m[1]===c.f && c.i>=m[2] && c.i<m[3]) hit=i; } }
  if(hit<0 && !edge){ let ba=1e12; svg.querySelectorAll("[data-i]").forEach(e=>{ const i=+e.dataset.i; if(!["o","r","t","s"].includes(M[i][0])) return; const b=e.getBBox(), A=b.width*b.height; if(x>=b.x && x<=b.x+b.width && y>=b.y && y<=b.y+b.height && A<ba){ ba=A; hit=i; } }); } // dentro una forma: la più piccola (ma non se questa passata ha già cancellato qualcosa: si voleva quello)
  return hit<0?null:M.filter((_,i)=>i!==hit);
}
function annPick(box,e){ // un tocco fermo su una risposta ancora da dare la sceglie, anche con uno strumento acceso
  if(!box.dataset.wait || !box.isConnected) return false; const o=document.elementsFromPoint(e.clientX,e.clientY).map(x=>x.closest("[data-o]")).find(x=>x&&box.contains(x)); if(!o) return false; o.click(); return true; }
function annBind(box,layer){
  const n=+box.dataset.ann, pos=e=>{ const g=annGeo(box); return [g.x(e.clientX),g.y(e.clientY)]; }, r=v=>Math.round(v*10)/10, bar=()=>box.parentNode.querySelector(":scope>.ann-bar");
  const redraw=()=>{ const b=bar(); if(b&&b._draw) b._draw(); annTouch(box); };
  const save=marks=>{ const ok=annSet(n,marks); annRefresh(box); redraw(); if(!ok) annMsg(box,"Questa domanda ha già troppi segni: togline qualcuno per aggiungerne altri."); return ok; };
  const wipe=(D,x,y)=>{ if(box._m!==annOf(n)) annRefresh(box); const m=annErase(box,D.C,x,y,D.wiped); if(!m) return; if(!D.wiped){ D.wiped=true; annUndo(n).push(annOf(n)); } annSet(n,m,true); annRefresh(box); D.C=annChars(box); };
  // doppio tocco (due colpetti netti della punta nello stesso punto): penna <-> gomma. Safari non passa ai siti il doppio tap sul corpo della Pencil.
  const double=(x,y,before)=>{ const t=ann.tap, now=Date.now(); if(t && t.n===n && now-t.t<300 && Math.hypot(x-t.x,y-t.y)<7){ ann.tap=null;
      if(t.before && JSON.stringify(t.before)!==JSON.stringify(annOf(n))){ annUndo(n).pop(); annSet(n,t.before,true); annRefresh(box); } // il primo tocco non deve lasciare un segno
      if(ann.tool==="x") ann.tool=ann.prev||ann.last; else { ann.prev=ann.tool||ann.last; ann.tool="x"; } redraw(); return true; }
    ann.tap={n,x,y,t:now,before}; return false; };
  // Pencil e dito: con la Pencil in uso il dito scorre la pagina (e il palmo non lascia segni); senza, segna anche il dito
  let last="", miss=null; layer.addEventListener("touchstart",e=>{ const pen=[...e.changedTouches].some(x=>x.touchType==="stylus"); if(pen || (ann.drag && ann.drag.type==="pen") || (ann.tool && !ann.pen)) e.preventDefault(); },{passive:false});
  layer.onpointerdown=e=>{ last=e.pointerType; miss=null; const [x,y]=pos(e);
    if(last==="pen"){ if(!ann.pen){ ann.pen=true; lsSet(ANN_KEY,annPrefs()); } if(!ann.tool) ann.tool=ann.last; ann.drag=null; } // un tratto rimasto a metà non deve bloccare i successivi
    else if(last==="touch" && ann.pen)return;
    if(ann.drag && e.isPrimary){ ann.drag=null; annPaint(box); }
    if(!ann.tool || ann.drag || (last==="mouse" && e.button)) return; e.preventDefault(); const C=annChars(box); if(!C.length) return;
    if(ann.tool==="h"||ann.tool==="u"){ const c=annAt(box,C,x,y); if(Math.max(c.x-x,x-c.x-c.w,0)>30 || Math.max(c.y-y,y-c.y-c.h,0)>16){ miss={id:e.pointerId,x:e.clientX,y:e.clientY}; annMsg(box,"Qui non ci sono parole: per scrivere a mano scegli la matita."); return; } }
    try{ layer.setPointerCapture(e.pointerId); }catch(_){}
    const D=ann.drag={id:e.pointerId, type:last, box, x, y, X:x, Y:y, C, c:annAt(box,C,x,y), pts:[x,y], k:e.buttons&32?"x":ann.tool, before:annOf(n), t:Date.now()}; // 32 = lato gomma delle altre penne
    if(D.k==="x") wipe(D,x,y); };
  layer.onpointermove=e=>{ const D=ann.drag; if(!D || D.id!==e.pointerId) return; const [x,y]=pos(e), far=Math.hypot(x-D.X,y-D.Y); if(Math.hypot(x-D.x,y-D.y)>6) D.moved=true;
    if(D.k==="x"){ if(far>=4){ const s=Math.ceil(far/10); for(let i=1;i<=s;i++) wipe(D,D.X+(x-D.X)*i/s,D.Y+(y-D.Y)*i/s); D.X=x; D.Y=y; } return; }
    D.X=x; D.Y=y;
    if(D.k==="h"||D.k==="u"){ const B=annNear(D.C,x,y,D.c.f), [a,b]=annSpanOf(n,D.c,B), R=annRects(box,D.c.f,a,b);
      return annPaint(box, R.map(q=>D.k==="h"?`<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="${ann.col}" fill-opacity=".45" stroke="none"/>`:`<path d="M${q.x} ${q.y+q.h}h${q.w}" stroke="${ann.col}" stroke-width="${ANN_WU[ann.w]*annEm(box,D.c.f)}"/>`).join("")); }
    if(D.k==="p"){ let all=e.getCoalescedEvents?e.getCoalescedEvents():[]; const z=all[all.length-1]; if(!z || Math.hypot(z.clientX-e.clientX,z.clientY-e.clientY)>3) all=[e]; for(const v of all){ const [a,b]=pos(v), l=D.pts.length; if(Math.hypot(a-D.pts[l-2],b-D.pts[l-1])>=1.2) D.pts.push(r(a),r(b)); }
      return annDraft(box,`<g stroke="${ann.col}" stroke-width="${ANN_W[ann.w]}">${annCurve(D.pts)}</g>`); }
    if(D.moved) annDraft(box,`<g stroke="${ann.col}" stroke-width="${ANN_W[ann.w]}">${D.k==="a"?annShape("a",D.x,D.y,x-D.x,y-D.y):annShape(D.k,Math.min(x,D.x),Math.min(y,D.y),Math.abs(x-D.x),Math.abs(y-D.y))}</g>`); };
  const end=(e,cancel)=>{ const D=ann.drag; if(!D || D.id!==e.pointerId) return; ann.drag=null; const M=annOf(n), k=D.k, col=ann.col, W=ann.w===2?[]:[ann.w];
    if(cancel && !(k==="p" && D.pts.length>8)) return annPaint(box); // un tratto a mano interrotto dal sistema si tiene
    if(D.moved || D.wiped || D.type!=="pen" || Date.now()-D.t>180) ann.tap=null; else if(double(D.x,D.y,D.before)) return;
    if(D.type==="pen") redraw();
    if(k==="x") return redraw();
    if(k==="h"||k==="u"){ const [a,b]=annSpanOf(n,D.c,annNear(D.C,D.X,D.Y,D.c.f)); return save(annPaintOver(M,k,D.c.f,a,b,col,k==="u"?W:[])); }
    let x=Math.min(D.x,D.X), y=Math.min(D.y,D.Y), w=Math.abs(D.X-D.x), h=Math.abs(D.Y-D.y);
    if(k==="p"){ if(D.pts.length<4) D.pts.push(D.pts[0]+.6,D.pts[1]); const P=annThin(D.pts,.5); // un tocco è un puntino (la «i», il punto)
      const X=P.filter((_,i)=>i%2===0), Y=P.filter((_,i)=>i%2), c=annAt(box,D.C,(Math.min(...X)+Math.max(...X))/2,(Math.min(...Y)+Math.max(...Y))/2), s=100/annEm(box,c.f), q=v=>Math.round(v*s); return save([...M,["p",c.f,c.i,q(P[0]-c.x),q(P[1]-c.y),P.map((v,i)=>q(v-P[i%2])),col,...W]]); }
    if(!D.moved){ if(k==="a") return annPaint(box); // un tocco: la forma si adatta da sola alla parola
      const [a,b]=annWord(n,D.c.f,D.c.i), R=annRects(box,D.c.f,a,b); if(!R.length) return; const q=R[0], px=k==="t"?q.w*.35+10:k==="s"?q.w*.3+14:k==="o"?7:4, py=k==="t"?q.h*.6:k==="s"?q.w*.3+8:k==="o"?3:1;
      x=q.x-px; y=q.y-(k==="t"?py*1.3:py); w=q.w+px*2; h=q.h+py*(k==="t"?1.5:2); }
    if(k!=="a"){ if(w<8){ x-=(8-w)/2; w=8; } if(h<8){ y-=(8-h)/2; h=8; } } // una forma senza altezza non si vedrebbe
    const c=annAt(box,D.C,x+w/2,y+h/2), s=100/annEm(box,c.f), q=v=>Math.round(v*s);
    save([...M, k==="a" ? [k,c.f,c.i,q(D.x-c.x),q(D.y-c.y),q(D.X-D.x),q(D.Y-D.y),col,...W] : [k,c.f,c.i,q(x-c.x),q(y-c.y),q(w),q(h),col,...W]]); };
  layer.addEventListener("touchmove",e=>{ if(ann.drag || [...e.touches].some(x=>x.touchType==="stylus")) e.preventDefault(); },{passive:false}); // senza, Scribble di iPadOS può mangiarsi i tratti
  layer.addEventListener("lostpointercapture",e=>end(e,true)); // dopo un pointerup normale non trova più nulla da chiudere
  let done=0; layer.onclick=e=>{ if(Date.now()-done>500 && (!ann.tool || (ann.pen && last==="touch"))) annPick(box,e); };
  layer.onpointerup=e=>{ const D=ann.drag, m=miss; miss=null;
    if(!D && m && m.id===e.pointerId && Math.hypot(e.clientX-m.x,e.clientY-m.y)<=6 && annPick(box,e)){ done=Date.now(); return; } // tocco sulla parte bianca di una risposta
    if(D && D.id===e.pointerId && !D.moved && D.k!=="x" && box.dataset.wait){ ann.drag=null; if(annPick(box,e)){ done=Date.now(); return; } ann.drag=D; }
    end(e,false); }; layer.onpointercancel=e=>end(e,true);
}
// segni arrivati da un altro dispositivo mentre la domanda è aperta
function annStale(){ if(ann.drag) return; document.querySelectorAll("#view [data-ann]").forEach(box=>{ if(!box._m || box._m===annOf(+box.dataset.ann)) return; annRefresh(box); const bar=box.parentNode.querySelector(":scope>.ann-bar"); if(bar && bar._draw) bar._draw(); }); }
// mentre si disegna cambia solo il tratto in corso, non tutti gli altri segni
function annDraft(box,h){ let g=box.querySelector(".ann-svg .ann-draft"); if(!g){ annPaint(box,'<g class="ann-draft"></g>'); g=box.querySelector(".ann-svg .ann-draft"); } g.innerHTML=h; }
// dopo ogni ridisegno: si disegnano le forme e si seguono i cambi di misura (rotazione, A+, finestra)
const annRO = ("ResizeObserver" in window) ? new ResizeObserver(es=>es.forEach(e=>{ if(e.target.isConnected && !ann.drag){ annPaint(e.target); annTouch(e.target); } })) : null;
function annMount(){
  if(annRO) annRO.disconnect();
  document.querySelectorAll("#view [data-ann]").forEach(box=>{ const bar=box.parentNode.querySelector(":scope>.ann-bar"); if(bar) annBar(bar,box); annPaint(box); annTouch(box); if(annRO) annRO.observe(box); });
}
if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>{ if(!ann.drag) annMount(); });
