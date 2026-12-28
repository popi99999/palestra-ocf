/* ================= SEGNI SULLE DOMANDE: evidenziare, sottolineare, cerchiare, disegnare =================
   Un segno appartiene alla domanda, non alla schermata: si ritrova ovunque la domanda compaia.
   È ancorato alle lettere del testo (non ai pixel), così resta al suo posto con altri schermi, altre dimensioni
   del testo e con le risposte mescolate. Campi: 0 = domanda, 1-4 = risposte nell'ordine originale (1 = giusta).
   Testo:  ["h"|"u", campo, inizio, fine, colore]
   Forme:  ["o"|"r"|"t"|"s"|"a", campo, lettera, dx, dy, larghezza, altezza, colore]   (misure in centesimi di em)
   Matita: ["p", campo, lettera, dx, dy, [x,y,…], colore]
   Salvati in S.n["d:<numero>"] = [ora, testo JSON]: si sincronizzano come le domande salvate. */
const ANN_MAX=4000; // limite di una nota in cleanNotes: oltre, il testo verrebbe tagliato e i segni persi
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
  ["p","Matita",annI('<path d="M3 17c3-8 6-8 7-3s4 5 5 0 3-6 6-5"/>'),"Disegna a mano libera."],
  ["x","Gomma",annI('<path d="m8 20-5-5L14 4l6 6-10 10zM8 20h12M9 9l6 6"/>'),"Tocca un segno per toglierlo."]];
const ANN_KEY="palestra-ocf-penna";
const ann={tool:null, col:ANN_COL[0], custom:"#6D4C41", undo:{}, drag:null, open:null, pen:false}; // pen: si sta usando la Pencil, quindi il dito scorre e non segna;
try{ const c=JSON.parse(lsGet(ANN_KEY)||"{}"); if(/^#[0-9a-f]{6}$/i.test(c.col)) ann.col=c.col; if(/^#[0-9a-f]{6}$/i.test(c.custom)) ann.custom=c.custom; }catch(e){}
// i colori aggiunti da te: una nota come le altre, quindi uguali su tutti i dispositivi
const ANN_MINE="k:colori", ANN_MINE_MAX=20;
function annMine(){ let a=[]; try{ a=JSON.parse(((S.n||{})[ANN_MINE]||[])[1]||"[]"); }catch(e){} return [...new Set((Array.isArray(a)?a:[]).filter(c=>typeof c==="string"&&/^#[0-9a-f]{6}$/.test(c)))].slice(0,ANN_MINE_MAX); }
function annMineSet(a){ if(!S.n) S.n={}; const old=S.n[ANN_MINE]; S.n[ANN_MINE]=[Math.max(Date.now(),(old?old[0]:0)+1), JSON.stringify(a)]; lsWrite(); if(IN_CLAUDE) artifactSave(); else queueSync(1500); }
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
function annSet(n, marks, noUndo){
  const t=marks.length?JSON.stringify(marks):""; if(t.length>ANN_MAX) return false;
  if(!noUndo) (ann.undo[n]=ann.undo[n]||[]).push(annOf(n));
  if(!S.n) S.n={}; const old=S.n["d:"+n]; S.n["d:"+n]=[Math.max(Date.now(),(old?old[0]:0)+1), t];
  lsWrite(); if(IN_CLAUDE) artifactSave(); else queueSync(1500); return true;
}
function annotated(ids){ return ids.filter(n=>annOf(n).length); }
// --- testo con evidenziature e sottolineature
function annInk(hex){ // tinta chiara dell'evidenziatore e colore delle lettere che ci si legge sopra
  const c=[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*.6+255*.4)); return `background:rgb(${c});color:${(c[0]*299+c[1]*587+c[2]*114)/1000<125?"#fff":"#1F2937"}`; }
function annText(n,f){
  const t=annField(n,f), M=annOf(n).filter(m=>m[1]===f && (m[0]==="h"||m[0]==="u")); if(!M.length) return esc(t);
  const cut=[...new Set([0,t.length,...M.flatMap(m=>[m[2],m[3]])])].sort((a,b)=>a-b); let h="";
  for(let i=0;i<cut.length-1;i++){ const a=cut[i], b=cut[i+1], on=M.filter(m=>m[2]<=a && m[3]>=b), hi=on.filter(m=>m[0]==="h").pop(), un=on.filter(m=>m[0]==="u").pop(), s=esc(t.slice(a,b));
    h+= hi||un ? `<span style="${hi?annInk(hi[4]):""}${un?`;text-decoration:underline ${un[4]} .15em;text-underline-offset:.16em;text-decoration-skip-ink:none`:""}">${s}</span>` : s; }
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
function annPaint(box, draft){
  const n=+box.dataset.ann; let h="";
  annOf(n).forEach((m,i)=>{ if(m[0]==="h"||m[0]==="u"||!box.querySelector(`[data-f="${m[1]}"]`)||(m[1]>0 && box.dataset.hide)) return;
    const c=annRects(box,m[1],m[2],m[2]+1)[0]; if(!c) return; const e=annEm(box,m[1])/100, x=c.x+m[3]*e, y=c.y+m[4]*e;
    const g=m[0]==="p" ? `<polyline points="${m[5].map((v,j)=>(j%2?y:x)+v*e).join(" ")}"/>` : annShape(m[0],x,y,m[5]*e,m[6]*e);
    h+=`<g data-i="${i}" stroke="${m[0]==="p"?m[6]:m[7]}">${g}</g>`; });
  let svg=box.querySelector(":scope>.ann-svg"); if(!svg){ svg=document.createElementNS("http://www.w3.org/2000/svg","svg"); svg.setAttribute("class","ann-svg"); svg.setAttribute("aria-hidden","true"); box.appendChild(svg); }
  svg.innerHTML=`<g fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${h}${draft||""}</g>`;
}
function annRefresh(box){ const n=+box.dataset.ann; box.querySelectorAll("[data-f]").forEach(s=>{ const f=+s.dataset.f; s.innerHTML = f>0 && box.dataset.hide ? esc(annField(n,f)) : annText(n,f); }); annPaint(box); annTouch(box); }
// --- barra degli strumenti
function annBarHTML(n){
  const mine=annMine(), isMine=mine.includes(ann.col), any=!ANN_COL.includes(ann.col) && !isMine, t=ANN_TOOLS.find(x=>x[0]===ann.tool);
  return `<div class="ann-grp" role="group" aria-label="Strumenti">${ANN_TOOLS.map(([k,l,i])=>`<button type="button" class="ann-t" data-at="${k}" aria-pressed="${ann.tool===k}" aria-label="${l}" title="${l}">${i}</button>`).join("")}
      <button type="button" class="ann-t" data-aundo ${(ann.undo[n]||[]).length?"":"disabled"} aria-label="Annulla l'ultimo segno" title="Annulla">${annI('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>')}</button>
      <button type="button" class="ann-t" data-aclear ${annOf(n).length?"":"disabled"} aria-label="Togli tutti i segni" title="Togli tutti i segni">${annI('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>')}</button></div>
    <div class="ann-grp" role="group" aria-label="Colore">${ANN_COL.map((c,i)=>`<button type="button" class="ann-c" data-ac="${c}" style="--c:${c}" aria-pressed="${ann.col===c}" aria-label="${ANN_COLN[i]}" title="${ANN_COLN[i]}"><i></i></button>`).join("")}${mine.map((c,i)=>`<button type="button" class="ann-c" data-ac="${c}" style="--c:${c}" aria-pressed="${ann.col===c}" aria-label="Mio colore ${i+1}" title="Mio colore ${i+1}"><i></i></button>`).join("")}
      <label class="ann-any" style="--c:${any?ann.col:ann.custom}" title="Qualsiasi colore"><i></i><input type="color" data-acustom value="${any?ann.col:ann.custom}" aria-label="Scegli un altro colore"></label></div>
    ${any?`<button type="button" class="btn btn-filled btn-sm ann-dito" data-aadd ${mine.length>=ANN_MINE_MAX?"disabled":""}><i class="ann-dot" style="--c:${ann.col}"></i>${mine.length>=ANN_MINE_MAX?`Hai già ${ANN_MINE_MAX} colori: togline uno`:"Salva questo colore"}</button>`:isMine?`<button type="button" class="btn btn-outlined btn-sm ann-dito" data-adel><i class="ann-dot" style="--c:${ann.col}"></i>Togli dai miei colori</button>`:""}
    ${ann.pen?`<button type="button" class="btn btn-outlined btn-sm ann-dito" data-adito>Pencil attiva: il dito scorre. Tocca per segnare col dito</button>`:""}
    <span class="ann-msg" aria-live="polite">${t?`<b>${t[1]}.</b> ${t[3]} Ritocca lo strumento per spegnerlo.`:"Scegli uno strumento per segnare la domanda. I segni si salvano da soli."}</span>`;
}
function annMsg(box,t){ const e=box.parentNode.querySelector(".ann-msg"); if(e){ e.textContent=t; e.classList.add("warn"); } }
function annBar(bar,box){ // collega una barra al suo riquadro
  const n=+box.dataset.ann, draw=()=>{ bar.innerHTML=annBarHTML(n); }, keep=()=>lsSet(ANN_KEY,JSON.stringify({col:ann.col,custom:ann.custom}));
  draw(); bar._draw=draw;
  bar.onclick=e=>{ const b=e.target.closest("button"); if(!b) return;
    if(b.dataset.at) ann.tool=ann.tool===b.dataset.at?null:b.dataset.at;
    else if(b.dataset.aadd!=null) annMineSet([...annMine(),ann.col]);
    else if(b.dataset.adel!=null){ annMineSet(annMine().filter(c=>c!==ann.col)); ann.custom=ann.col; }
    else if(b.dataset.adito!=null) ann.pen=false;
    else if(b.dataset.ac){ ann.col=b.dataset.ac; keep(); }
    else if(b.dataset.aundo!=null){ const p=(ann.undo[n]||[]).pop(); if(p) annSet(n,p,true); annRefresh(box); }
    else if(b.dataset.aclear!=null){ annSet(n,[]); annRefresh(box); }
    const q=b.dataset.at?`[data-at="${b.dataset.at}"]`:b.dataset.ac?`[data-ac="${b.dataset.ac}"]`:null; draw(); annTouch(box); if(q) bar.querySelector(q).focus({preventScroll:true}); };
  bar.onchange=e=>{ if(e.target.dataset.acustom==null) return; ann.col=ann.custom=e.target.value.toLowerCase(); keep(); draw(); };
}
// --- disegno: uno strato trasparente sopra il testo, presente solo con uno strumento acceso
function annTouch(box){
  const bar=box.parentNode.querySelector(":scope>.ann-bar"); let L0=box.querySelector(":scope>.ann-layer");
  if(!bar || !ann.tool){ if(L0) L0.remove(); return; }
  if(!L0){ L0=document.createElement("div"); L0.className="ann-layer"; box.appendChild(L0); annBind(box,L0); }
  L0.style.touchAction=ann.pen?"pan-y pinch-zoom":"none";
  // prima di rispondere si segna solo la domanda: le risposte restano da toccare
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
function annPaintOver(marks,k,f,a,b,col){ // un nuovo tratto sostituisce quelli dello stesso tipo che copre: niente doppioni nascosti
  const out=[]; for(const m of marks){ if(m[0]!==k || m[1]!==f || m[3]<=a || m[2]>=b){ out.push(m); continue; } if(m[2]<a) out.push([k,f,m[2],a,m[4]]); if(m[3]>b) out.push([k,f,b,m[3],m[4]]); }
  out.push([k,f,a,b,col]); return out; }
function annErase(box,C,x,y){
  const n=+box.dataset.ann, M=annOf(n), g=annGeo(box), svg=box.querySelector(":scope>.ann-svg"); let hit=-1, bd=14;
  svg.querySelectorAll("[data-i]").forEach(e=>e.querySelectorAll("*").forEach(s=>{ const len=s.getTotalLength?s.getTotalLength():0; for(let d=0;d<=len;d+=4){ const p=s.getPointAtLength(d), q=Math.hypot(p.x-x,p.y-y); if(q<bd){ bd=q; hit=+e.dataset.i; } } }));
  if(hit<0){ const c=annNear(C,x,y); if(c && x>=c.x-8 && x<=c.x+c.w+8 && y>=c.y-6 && y<=c.y+c.h+8) for(let i=M.length-1;i>=0 && hit<0;i--){ const m=M[i]; if((m[0]==="h"||m[0]==="u") && m[1]===c.f && c.i>=m[2] && c.i<m[3]) hit=i; } }
  return hit<0?null:M.filter((_,i)=>i!==hit);
}
function annBind(box,layer){
  const n=+box.dataset.ann, pos=e=>{ const g=annGeo(box); return [g.x(e.clientX),g.y(e.clientY)]; }, r=v=>Math.round(v*10)/10;
  const save=marks=>{ const ok=annSet(n,marks); annRefresh(box); const bar=box.parentNode.querySelector(":scope>.ann-bar"); if(bar&&bar._draw) bar._draw(); if(!ok) annMsg(box,"Questa domanda ha già troppi segni: togline qualcuno per aggiungerne altri."); };
  // Pencil e dito: con la Pencil in uso il dito scorre la pagina (e il palmo non lascia segni); senza, segna anche il dito
  let last=""; layer.addEventListener("touchstart",e=>{ const pen=last==="pen" || [...e.changedTouches].some(x=>x.touchType==="stylus"); if(pen || !ann.pen) e.preventDefault(); },{passive:false});
  layer.onpointerdown=e=>{ last=e.pointerType; if(last==="pen"){ ann.pen=true; if(ann.drag && ann.drag.type!=="pen") ann.drag=null; } else if(last==="touch" && ann.pen) return;
    if(ann.drag || (e.pointerType==="mouse" && e.button)) return; e.preventDefault(); const [x,y]=pos(e), C=annChars(box); if(!C.length) return;
    try{ layer.setPointerCapture(e.pointerId); }catch(_){}
    ann.drag={id:e.pointerId, type:last, box, x, y, X:x, Y:y, C, c:annAt(box,C,x,y), pts:[x,y], k:ann.tool}; };
  layer.onpointermove=e=>{ const D=ann.drag; if(!D || D.id!==e.pointerId || D.k==="x") return; const [x,y]=pos(e); D.X=x; D.Y=y; if(Math.hypot(x-D.x,y-D.y)>6) D.moved=true;
    if(D.k==="h"||D.k==="u"){ const B=annNear(D.C,x,y,D.c.f), [a,b]=annSpanOf(n,D.c,B), R=annRects(box,D.c.f,a,b);
      return annPaint(box, R.map(q=>D.k==="h"?`<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="${ann.col}" fill-opacity=".45" stroke="none"/>`:`<path d="M${q.x} ${q.y+q.h}h${q.w}" stroke="${ann.col}"/>`).join("")); }
    if(D.k==="p"){ const l=D.pts.length; if(Math.hypot(x-D.pts[l-2],y-D.pts[l-1])>=3) D.pts.push(r(x),r(y)); return annPaint(box,`<polyline points="${D.pts.join(" ")}" stroke="${ann.col}"/>`); }
    if(D.moved) annPaint(box,`<g stroke="${ann.col}">${D.k==="a"?annShape("a",D.x,D.y,x-D.x,y-D.y):annShape(D.k,Math.min(x,D.x),Math.min(y,D.y),Math.abs(x-D.x),Math.abs(y-D.y))}</g>`); };
  layer.onpointercancel=e=>{ if(ann.drag && ann.drag.id===e.pointerId){ ann.drag=null; annPaint(box); } };
  layer.onpointerup=e=>{ const D=ann.drag; if(!D || D.id!==e.pointerId) return; ann.drag=null; if(D.type==="pen"){ const bar=box.parentNode.querySelector(":scope>.ann-bar"); if(bar&&bar._draw) bar._draw(); annTouch(box); } const M=annOf(n), k=D.k, col=ann.col;
    if(k==="x"){ const m=annErase(box,D.C,D.x,D.y); if(m) save(m); return; }
    if(k==="h"||k==="u"){ const [a,b]=annSpanOf(n,D.c,annNear(D.C,D.X,D.Y,D.c.f)); return save(annPaintOver(M,k,D.c.f,a,b,col)); }
    let x=Math.min(D.x,D.X), y=Math.min(D.y,D.Y), w=Math.abs(D.X-D.x), h=Math.abs(D.Y-D.y);
    if(k==="p"){ let P=D.pts; if(P.length<4) return annPaint(box); while(P.length>120) P=P.filter((_,i)=>(i>>1)%2===0 || i>=P.length-2);
      const c=annAt(box,D.C,P[0],P[1]), s=100/annEm(box,c.f), q=v=>Math.round(v*s/4)*4; return save([...M,["p",c.f,c.i,q(P[0]-c.x),q(P[1]-c.y),P.map((v,i)=>q(v-P[i%2])),col]]); }
    if(!D.moved){ if(k==="a") return annPaint(box); // un tocco: la forma si adatta da sola alla parola
      const [a,b]=annWord(n,D.c.f,D.c.i), R=annRects(box,D.c.f,a,b); if(!R.length) return; const q=R[0], px=k==="t"?q.w*.35+10:k==="s"?q.w*.3+14:k==="o"?7:4, py=k==="t"?q.h*.6:k==="s"?q.w*.3+8:k==="o"?3:1;
      x=q.x-px; y=q.y-(k==="t"?py*1.3:py); w=q.w+px*2; h=q.h+py*(k==="t"?1.5:2); }
    const c=annAt(box,D.C,x+w/2,y+h/2), s=100/annEm(box,c.f), q=v=>Math.round(v*s);
    save([...M, k==="a" ? [k,c.f,c.i,q(D.x-c.x),q(D.y-c.y),q(D.X-D.x),q(D.Y-D.y),col] : [k,c.f,c.i,q(x-c.x),q(y-c.y),q(w),q(h),col]]); };
}
// dopo ogni ridisegno: si disegnano le forme e si seguono i cambi di misura (rotazione, A+, finestra)
const annRO = ("ResizeObserver" in window) ? new ResizeObserver(es=>es.forEach(e=>{ if(e.target.isConnected && !ann.drag){ annPaint(e.target); annTouch(e.target); } })) : null;
function annMount(){
  if(annRO) annRO.disconnect();
  document.querySelectorAll("#view [data-ann]").forEach(box=>{ const bar=box.parentNode.querySelector(":scope>.ann-bar"); if(bar) annBar(bar,box); annPaint(box); annTouch(box); if(annRO) annRO.observe(box); });
}
if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>{ if(!ann.drag) annMount(); });
