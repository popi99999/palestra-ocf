/* ================= SEGNI SULLE DOMANDE: evidenziare, sottolineare, cerchiare, disegnare =================
   Un segno appartiene alla domanda, non alla schermata: si ritrova ovunque la domanda compaia.
   È ancorato alle lettere del testo (non ai pixel), così resta al suo posto con altri schermi, altre dimensioni
   del testo e con le risposte mescolate. Campi: 0 = domanda, 1-4 = risposte nell'ordine originale (1 = giusta).
   Testo:  ["h"|"u", campo, inizio, fine, colore]
   Forme:  [una sigla di ANN_SH, campo, lettera, dx, dy, larghezza, altezza, colore]   (misure in centesimi di em)
   Penna:  ["p", campo, lettera, dx, dy, [x,y,…], colore]
   Emoji:  ["E", campo, lettera, dx, dy, larghezza, altezza, colore, "file.nome"]   (vedi disegni.js)
   In fondo possono esserci lo spessore, 1-4 (assente = 2, medio), il tipo di tratto (ANN_ST) e, per il pennello, la pressione: una cifra 0-9 per punto.
   Salvati in S.n["d:<numero>"] = [ora, testo JSON]: si sincronizzano come le domande salvate. */
const ANN_MAX=60000; // limite dei segni di una domanda, lo stesso di cleanNotes: oltre, il testo verrebbe tagliato e i segni persi
const ANN_COL=["#FFD600","#FF6D00","#E53935","#EC407A","#8E24AA","#1E88E5","#00ACC1","#43A047","#212121"];
const ANN_COLN=["Giallo","Arancione","Rosso","Rosa","Viola","Blu","Azzurro","Verde","Nero"];
const annI=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ANN_TOOLS=[
  ["h","Evidenzia",annI('<path d="M5 15 15 5l4 4L9 19H5z"/><path d="M3 22h18" stroke-width="3"/>')],
  ["u","Sottolinea",annI('<path d="M7 4v7a5 5 0 0 0 10 0V4M5 21h14"/>')],
  ["p","Penna",annI('<path d="M3 17c3-8 6-8 7-3s4 5 5 0 3-6 6-5"/>')],
  ["x","Gomma",annI('<path d="m8 20-5-5L14 4l6 6-10 10zM8 20h12M9 9l6 6"/>')]];
// forme: sigla, nome. Quelle aperte non si possono riempire; le linee vanno da dove appoggi a dove alzi
const ANN_SH=[["o","Cerchio"],["r","Rettangolo"],["n","Rettangolo arrotondato"],["t","Triangolo"],["d","Rombo"],["g","Pentagono"],["e","Esagono"],["s","Stella"],["v","Cuore"],["c","Nuvola"],["m","Fumetto"],["j","Parallelogramma"],["z","Trapezio"],["f","Cubo"],["l","Linea"],["a","Freccia"],["b","Freccia doppia"],["i","Croce"],["y","Spunta"],["k","Più"],["q","Graffa aperta"],["w","Graffa chiusa"]];
const ANN_SHK=new Set(ANN_SH.map(x=>x[0])), ANN_LINE=new Set(["l","a","b"]), ANN_OPENS=new Set(["l","a","b","i","y","k","q","w"]);
// tipi di tratto per la penna (p), la sottolineatura (u) e le forme (s)
const ANN_ST={p:[["","Penna"],["b","Pennello"],["c","Stilografica"],["m","Matita"],["e","Evidenziatore"],["d","Tratteggio"],["t","Puntini"]], u:[["","Continua"],["2","Doppia"],["w","Onda"],["d","Tratteggio"],["t","Puntini"]], s:[["","Continuo"],["f","Riempita"],["d","Tratteggio"],["t","Puntini"]]};
const ANN_UST={"2":"double",w:"wavy",d:"dashed",t:"dotted"}, ANN_WE=[0,9,15,22,30];
const annFam=k=>k==="u"?"u":ANN_SHK.has(k)?"s":"p";
const annS=(k,v)=>ANN_ST[annFam(k)].some(x=>x[0]===v)?v:"";
const ANN_W=[0,1.4,2.6,4.8,8], ANN_WU=[0,.07,.15,.26,.4], ANN_WN=["","Fine","Medio","Grosso","Molto grosso"]; // spessori: forme e matita in px, sottolineatura in em
const annW=(m,i)=>[1,2,3,4].includes(m[i])?m[i]:2;
const ANN_KEY="palestra-ocf-penna";
const ann={tool:null, col:ANN_COL[0], custom:"#6D4C41", w:2, cover:false, undo:{}, seen:{}, drag:null, open:null, pen:navigator.maxTouchPoints>0 && Math.min(screen.width,screen.height)>=700, last:"p", prev:null, tap:null, sh:"o", st:{p:"",u:"",s:""}, pop:null, sel:null, emo:null, back:null}; // pen: su iPad, o dove si è usata una Pencil, il dito scorre e basta; su iPhone segna il dito
try{ const c=JSON.parse(lsGet(ANN_KEY)||"{}"); if(/^#[0-9a-f]{6}$/i.test(c.col)) ann.col=c.col; if(/^#[0-9a-f]{6}$/i.test(c.custom)) ann.custom=c.custom; if([1,2,3,4].includes(c.w)) ann.w=c.w; ann.cover=c.cover===true; if(ANN_SHK.has(c.sh)) ann.sh=c.sh; for(const f of ["p","u","s"]) if(c.st && ANN_ST[f].some(x=>x[0]===c.st[f])) ann.st[f]=c.st[f]; if(c.pen) ann.pen=true; }catch(e){}
// i colori aggiunti da te: una nota come le altre, quindi uguali su tutti i dispositivi
const ANN_MINE="k:colori", ANN_MINE_MAX=300; // 300 colori stanno nei 4000 caratteri di una nota
function annMine(){ let a=[]; try{ a=JSON.parse(((S.n||{})[ANN_MINE]||[])[1]||"[]"); }catch(e){} return [...new Set((Array.isArray(a)?a:[]).filter(c=>typeof c==="string"&&/^#[0-9a-f]{6}$/.test(c)))].slice(0,ANN_MINE_MAX); }
function annMineSet(a){ if(!S.n) S.n={}; const old=S.n[ANN_MINE]; S.n[ANN_MINE]=[Math.max(Date.now(),(old?old[0]:0)+1), JSON.stringify(a)]; lsWrite(); if(IN_CLAUDE) artifactSave(); else queueSync(1500); }
const annPrefs=()=>JSON.stringify({col:ann.col,custom:ann.custom,w:ann.w,cover:ann.cover,sh:ann.sh,st:ann.st,pen:ann.pen?1:0});
const annField=(n,f)=>f===0?Q[n-1][4]:Q[n-1][4+f];
const _annCache=new Map();
function annOf(n){ // i dati arrivano anche dal server: si accetta solo ciò che ha la forma giusta
  const raw=((S.n||{})["d:"+n]||[])[1]||"", c=_annCache.get(n); if(c && c.raw===raw) return c.v;
  let a=[]; try{ a=raw?JSON.parse(raw):[]; }catch(e){}
  const num=(v,l)=>Number.isFinite(v)&&Math.abs(v)<=l, col=v=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v);
  const v=(Array.isArray(a)?a:[]).filter(m=>{ if(!Array.isArray(m) || ![0,1,2,3,4].includes(m[1])) return false; const len=annField(n,m[1]).length;
    if(!Number.isInteger(m[2]) || m[2]<0 || m[2]>=len) return false;
    if(m[0]==="h"||m[0]==="u") return Number.isInteger(m[3]) && m[3]>m[2] && m[3]<=len && col(m[4]);
    if(m[0]==="E") return [3,4,5,6].every(i=>num(m[i],2e4)) && m[5]>0 && m[6]>0 && col(m[7]) && ICO_ID.test(m[8]);
    if(ANN_SHK.has(m[0])) return [3,4,5,6].every(i=>num(m[i],2e4)) && col(m[7]);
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
    h+= hi||un ? `<span style="${hi?annInk(hi[4]):""}${un?`;text-decoration:underline ${ANN_UST[annS("u",un[6])]||"solid"} ${un[4]} ${ANN_WU[annW(un,5)]}em;text-underline-offset:.16em;text-decoration-skip-ink:none`:""}">${s}</span>` : s; }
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
const ANN_POLY={t:[.5,0,1,1,0,1], d:[.5,0,1,.5,.5,1,0,.5], g:[.5,0,1,.38,.81,1,.19,1,0,.38], e:[.25,0,.75,0,1,.5,.75,1,.25,1,0,.5], j:[.25,0,1,0,.75,1,0,1], z:[.22,0,.78,0,1,1,0,1],
  s:Array.from({length:20},(_,i)=>{ const q=i>>1, d=q%2?.21:.5, a=-Math.PI/2+q*Math.PI/5; return .5+(i%2?Math.sin(a):Math.cos(a))*d; })};
const ANN_PATH={ // coordinate da 0 a 1 dentro il riquadro
  v:"M.5,1C.15,.72 0,.5 0,.28C0,.1 .12,0 .26,0C.37,0 .46,.07 .5,.2C.54,.07 .63,0 .74,0C.88,0 1,.1 1,.28C1,.5 .85,.72 .5,1Z",
  c:"M.25,.97C.08,.97 0,.84 0,.69C0,.53 .1,.42 .2,.41C.2,.17 .33,.03 .5,.03C.64,.03 .75,.14 .78,.32C.92,.33 1,.46 1,.63C1,.83 .9,.97 .75,.97Z",
  m:"M.08,0L.92,0Q1,0 1,.1L1,.65Q1,.75 .92,.75L.45,.75L.2,1L.25,.75L.08,.75Q0,.75 0,.65L0,.1Q0,0 .08,0Z",
  f:"M0,.28L.72,.28L.72,1L0,1ZM0,.28L.28,0L1,0L.72,.28M1,0L1,.72L.72,1", i:"M0,0L1,1M1,0L0,1", y:"M0,.55L.36,1L1,0", k:"M.5,0L.5,1M0,.5L1,.5",
  q:"M1,0Q.5,0 .5,.15L.5,.38Q.5,.5 0,.5Q.5,.5 .5,.62L.5,.85Q.5,1 1,1", w:"M0,0Q.5,0 .5,.15L.5,.38Q.5,.5 1,.5Q.5,.5 .5,.62L.5,.85Q.5,1 0,1"};
const annN=v=>Math.round(v*10)/10;
function annShape(k,x,y,w,h){
  if(k==="o") return `<ellipse cx="${x+w/2}" cy="${y+h/2}" rx="${Math.abs(w/2)}" ry="${Math.abs(h/2)}"/>`;
  if(k==="r"||k==="n") return `<rect x="${x}" y="${y}" width="${Math.abs(w)}" height="${Math.abs(h)}" rx="${k==="r"?3:Math.min(Math.abs(w),Math.abs(h))*.3}"/>`;
  if(ANN_POLY[k]){ const P=ANN_POLY[k]; let d=""; for(let i=0;i<P.length;i+=2) d+=`${i?"L":"M"}${annN(x+P[i]*w)} ${annN(y+P[i+1]*h)}`; return `<path d="${d}Z"/>`; }
  if(ANN_PATH[k]) return `<path d="${ANN_PATH[k].replace(/([\d.]+),([\d.]+)/g,(_,a,b)=>`${annN(x+a*w)} ${annN(y+b*h)}`)}"/>`;
  const X=x+w, Y=y+h, a=Math.atan2(h,w), q=Math.min(14,Math.hypot(w,h)*.4), tip=(X,Y,s)=>{ const p=d=>`${X-s*Math.cos(a+d)*q} ${Y-s*Math.sin(a+d)*q}`; return `M${p(.5)}L${X} ${Y}L${p(-.5)}`; };
  return `<path d="M${x} ${y}L${X} ${Y}${k==="l"?"":tip(X,Y,1)}${k==="b"?tip(x,y,-1):""}"/>`;
}
// aspetto di un segno: colore, spessore e tipo di tratto
function annLook(k,st,col,wi){
  let w=ANN_W[wi], x="";
  if(k==="p"){ if(st==="b") return `fill="${col}" stroke="none"`; if(st==="c") return `fill="${col}" stroke="${col}" stroke-width="${annN(w*.3)}"`;
    if(st==="e"){ w=ANN_WE[wi]; x=' stroke-opacity=".38"'; } if(st==="m"){ w=annN(w*.75); x=' stroke-opacity=".6"'; } }
  if(st==="d") x=` stroke-dasharray="${annN(w*2.6+2)} ${annN(w*2.2+2)}"`; if(st==="t") x=` stroke-dasharray="0.1 ${annN(w*1.9+1)}"`; if(st==="f" && !ANN_OPENS.has(k)) x=` fill="${col}" fill-opacity=".22"`;
  return `stroke="${col}" stroke-width="${w}"${x}`;
}
function annFine(P){ // punti fitti lungo la curva: [x, y, posizione fra i punti di partenza]
  const n=P.length/2, out=[[P[0],P[1],0]], at=(i,j)=>[(P[i*2]+P[j*2])/2,(P[i*2+1]+P[j*2+1])/2]; let a=[P[0],P[1]];
  const line=(b,t0,t1)=>{ const s=Math.min(10,Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6))); for(let k=1;k<=s;k++) out.push([a[0]+(b[0]-a[0])*k/s,a[1]+(b[1]-a[1])*k/s,t0+(t1-t0)*k/s]); a=b; };
  for(let i=1;i<n-1;i++){ const c=[P[i*2],P[i*2+1]], b=i===n-2?[P[n*2-2],P[n*2-1]]:at(i,i+1), t0=out[out.length-1][2], t1=i===n-2?n-1:i+.5, s=Math.min(10,Math.max(2,Math.ceil((Math.hypot(c[0]-a[0],c[1]-a[1])+Math.hypot(b[0]-c[0],b[1]-c[1]))/6)));
    for(let k=1;k<=s;k++){ const u=k/s, v=1-u; out.push([v*v*a[0]+2*u*v*c[0]+u*u*b[0], v*v*a[1]+2*u*v*c[1]+u*u*b[1], t0+(t1-t0)*u]); } a=b; }
  if(n<3) line([P[n*2-2],P[n*2-1]],0,n-1);
  return out;
}
function annPen(P,st,wi,pr){ // tratto a mano: linea semplice, pennello (più premi, più è largo) o stilografica (larga in diagonale, fine nell'altra)
  if(st!=="b" && st!=="c") return annCurve(P);
  const F=annFine(P), N=annN; let d="";
  if(st==="c"){ const v=ANN_W[wi]*.75, X=v*Math.SQRT1_2, Y=-X; // tutti i pezzi girano nello stesso verso, se no dove si sovrappongono resterebbe un buco
    for(let i=1;i<F.length;i++){ const [ax,ay]=F[i-1],[bx,by]=F[i], s=(bx-ax)*Y-(by-ay)*X<0?-1:1, x=X*s, y=Y*s; d+=`M${N(ax+x)} ${N(ay+y)}L${N(bx+x)} ${N(by+y)}L${N(bx-x)} ${N(by-y)}L${N(ax-x)} ${N(ay-y)}Z`; }
    return `<path d="${d}"/>`; }
  const R=t=>{ const i=Math.floor(t), q=j=>+((pr||"")[j]||4), v=q(i)+(q(Math.min(i+1,P.length/2-1))-q(i))*(t-i); return Math.max(.5,ANN_W[wi]*(.22+v*.13)); };
  F.forEach(([x,y,t],i)=>{ const q=R(t); d+=`M${N(x-q)} ${N(y)}a${N(q)} ${N(q)} 0 1 0 ${N(2*q)} 0a${N(q)} ${N(q)} 0 1 0 ${N(-2*q)} 0Z`; if(!i) return;
    const [ax,ay,at]=F[i-1], l=Math.hypot(x-ax,y-ay); if(l<.1) return; const r0=R(at), nx=-(y-ay)/l, ny=(x-ax)/l; d+=`M${N(ax+nx*r0)} ${N(ay+ny*r0)}L${N(x+nx*q)} ${N(y+ny*q)}L${N(x-nx*q)} ${N(y-ny*q)}L${N(ax-nx*r0)} ${N(ay-ny*r0)}Z`; });
  return `<path d="${d}"/>`;
}
function annCurve(P){ // punti [x,y,…] uniti da curve, così la scrittura non è spezzata
  if(P.length<6) return `<path d="M${P[0]} ${P[1]}L${P[P.length-2]} ${P[P.length-1]}"/>`; let d=`M${P[0]} ${P[1]}`;
  for(let i=2;i<P.length-2;i+=2) d+=`Q${P[i]} ${P[i+1]} ${(P[i]+P[i+2])/2} ${(P[i+1]+P[i+3])/2}`; return `<path d="${d}L${P[P.length-2]} ${P[P.length-1]}"/>`; }
function annKeep(P,tol){ // toglie i punti che non cambiano la forma (Douglas-Peucker): meno spazio, stesso disegno
  const n=P.length/2, keep=new Uint8Array(n), st=[[0,n-1]]; keep[0]=keep[n-1]=1;
  while(st.length){ const [a,b]=st.pop(), ax=P[a*2], ay=P[a*2+1], dx=P[b*2]-ax, dy=P[b*2+1]-ay, L2=dx*dx+dy*dy; let m=-1, md=tol;
    for(let i=a+1;i<b;i++){ const px=P[i*2]-ax, py=P[i*2+1]-ay, u=L2?Math.max(0,Math.min(1,(px*dx+py*dy)/L2)):0, q=Math.hypot(px-u*dx,py-u*dy); if(q>md){ md=q; m=i; } }
    if(m>0){ keep[m]=1; st.push([a,m],[m,b]); } }
  return keep; }
function annPaint(box, draft){
  const n=+box.dataset.ann; let h="", frame=""; box._m=annOf(n); box._e=new Map();
  box._m.forEach((m,i)=>{ if(m[0]==="h"||m[0]==="u"||!box.querySelector(`[data-f="${m[1]}"]`)||(m[1]>0 && box.dataset.hide)) return;
    let c=annRects(box,m[1],m[2],m[2]+1)[0]; for(let j=m[2]-1;!c && j>=0;j--){ const q=annRects(box,m[1],j,j+1)[0]; if(q) c={x:q.x+q.w,y:q.y}; } if(!c) return; // uno spazio finito a capo non ha misura: vale la lettera prima
    const e=annEm(box,m[1])/100, x=c.x+m[3]*e, y=c.y+m[4]*e;
    if(m[0]==="E"){ const w=m[5]*e, H=m[6]*e; box._e.set(i,[x,y,w,H]); h+=`<g data-i="${i}">${icoSvg(m[8],x,y,w,H,m[7])}</g>`; if(ann.sel && ann.sel.n===n && ann.sel.i===i && ann.tool==="E") frame=icoFrame(x,y,w,H); return; }
    const pen=m[0]==="p", at=pen?7:8, wi=annW(m,at), st=annS(m[0],m[at+1]);
    const g=pen ? annPen(m[5].map((v,j)=>(j%2?y:x)+v*e),st,wi,typeof m[9]==="string"?m[9]:"") : annShape(m[0],x,y,m[5]*e,m[6]*e);
    h+=`<g data-i="${i}" ${annLook(m[0],st,pen?m[6]:m[7],wi)}>${g}</g>`; });
  let svg=box.querySelector(":scope>.ann-svg"); if(!svg){ svg=document.createElementNS("http://www.w3.org/2000/svg","svg"); svg.setAttribute("class","ann-svg"); svg.setAttribute("aria-hidden","true"); box.appendChild(svg); }
  svg.innerHTML=`<g fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${h}${frame}${draft||""}</g>`;
}
function annRefresh(box){ const n=+box.dataset.ann; box.querySelectorAll("[data-f]").forEach(s=>{ const f=+s.dataset.f; s.innerHTML = f>0 && box.dataset.hide ? esc(annField(n,f)) : annText(n,f); }); annPaint(box); annTouch(box); }
// --- barra degli strumenti
const annShIcon=k=>annI(["q","w"].includes(k)?annShape(k,8,3,8,18):annShape(k,3,5,18,14));
function annStIcon(f,st){ // un pezzetto di tratto vero, così si vede com'è
  if(f==="s") return `<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g ${annLook("r",st,"currentColor",2)}>${annShape("r",3,5,18,14)}</g></svg>`;
  if(f==="u") return `<svg viewBox="0 0 48 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">${st==="2"?'<path d="M4 9H44M4 15H44"/>':st==="w"?'<path d="M4 12q5-7 10 0t10 0t10 0t10 0"/>':`<g ${annLook("u",st,"currentColor",2)}><path d="M4 12H44"/></g>`}</svg>`;
  const P=[4,16,10,8,17,6,20,13,26,18,32,10,37,6,44,11]; return `<svg viewBox="0 0 48 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g ${annLook("p",st,"currentColor",st==="e"?1:2)}>${annPen(P,st,2,"13689741")}</g></svg>`;
}
function annBarHTML(n,wait){
  const onAns=wait && annOf(n).some(m=>m[1]>0), k=ann.tool, sh=ANN_SHK.has(k), f=annFam(k), ST=ANN_ST[f], noW=k==="h"||k==="x", noSt=noW||k==="E";
  const mine=annMine(), isMine=mine.includes(ann.col), any=!ANN_COL.includes(ann.col) && !isMine, dot=(c,l)=>`<button type="button" class="ann-c" data-ac="${c}" style="--c:${c}" aria-pressed="${ann.col===c}" aria-label="${l}" title="${l}"><i></i></button>`;
  const btn=([t,l,i])=>`<button type="button" class="ann-t" data-at="${t}" aria-pressed="${k===t}" aria-label="${l}" title="${l}">${i}</button>`, shN=ANN_SH.find(x=>x[0]===ann.sh)[1], stN=(ST.find(x=>x[0]===ann.st[f])||ST[0])[1];
  return `<div class="ann-grp" role="group" aria-label="Strumenti">${ANN_TOOLS.slice(0,3).map(btn).join("")}
      <button type="button" class="ann-t ann-more" data-aforme data-cur="${ann.sh}" aria-pressed="${sh}" aria-expanded="${ann.pop==="f"}" aria-label="Forme: ${shN}" title="Forme">${annShIcon(ann.sh)}</button>
      <button type="button" class="ann-t ann-more" data-aico aria-pressed="${k==="E"}" aria-label="Emoji e simboli" title="Emoji e simboli">${annI('<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5v.01M15 9.5v.01" stroke-width="2.4"/>')}</button>
      ${ANN_TOOLS.slice(3).map(btn).join("")}
      <button type="button" class="ann-t" data-aundo ${annUndo(n).length?"":"disabled"} aria-label="Annulla l'ultimo segno" title="Annulla">${annI('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>')}</button>
      <button type="button" class="ann-t" data-aclear ${annOf(n).length?"":"disabled"} aria-label="Togli tutti i segni" title="Togli tutti i segni">${annI('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>')}</button></div>
    <div class="ann-grp ann-ws" role="group" aria-label="Tratto"><button type="button" class="ann-t ann-more ann-stb" data-atratto aria-expanded="${ann.pop==="t"}" aria-label="Tipo di tratto: ${stN}" title="Tipo di tratto" ${noSt?"disabled":""}>${annStIcon(f,ann.st[f])}</button>${[1,2,3,4].map(i=>`<button type="button" class="ann-t" data-aw="${i}" aria-pressed="${ann.w===i}" aria-label="${k==="E"?"Grandezza":"Spessore"}: ${ANN_WN[i]}" title="${ANN_WN[i]}" ${noW?"disabled":""}><i style="height:${ANN_W[i]}px"></i></button>`).join("")}</div>
    <div class="ann-grp ann-cols" role="group" aria-label="Colore">${ANN_COL.map((c,i)=>dot(c,ANN_COLN[i])).join("")}
      <label class="ann-any" style="--c:${any?ann.col:ann.custom}" title="Qualsiasi colore"><i></i><input type="color" data-acustom value="${any?ann.col:ann.custom}" aria-label="Scegli un altro colore"></label></div>
    ${mine.length?`<div class="ann-mine" role="group" aria-label="I miei colori">${mine.map((c,i)=>dot(c,`Mio colore ${i+1}`)).join("")}</div>`:""}
    ${any?`<button type="button" class="btn btn-filled btn-sm ann-dito" data-aadd ${mine.length>=ANN_MINE_MAX?"disabled":""}><i class="ann-dot" style="--c:${ann.col}"></i>${mine.length>=ANN_MINE_MAX?`Hai già ${ANN_MINE_MAX} colori: togline uno`:"Salva questo colore"}</button>`:isMine?`<button type="button" class="btn btn-outlined btn-sm ann-dito" data-adel><i class="ann-dot" style="--c:${ann.col}"></i>Togli dai miei colori</button>`:""}
    ${wait||state.view==="session"?`<button type="button" class="btn btn-outlined btn-sm ann-dito" data-acover ${wait&&(onAns||ann.cover)?"":"disabled"}>${ann.cover?"Mostra i segni sulle risposte":"Nascondi i segni sulle risposte"}</button>`:""}
    ${ann.pop==="f"?`<div class="ann-pop" role="group" aria-label="Forme">${ANN_SH.map(([t,l])=>`<button type="button" class="ann-t" data-at="${t}" aria-pressed="${k===t}" aria-label="${l}" title="${l}">${annShIcon(t)}</button>`).join("")}</div>`:""}
    ${ann.pop==="t"&&!noSt?`<div class="ann-pop ann-pop--t" role="group" aria-label="Tipo di tratto">${ST.map(([t,l])=>`<button type="button" class="ann-st" data-ast="${t}" aria-pressed="${ann.st[f]===t}">${annStIcon(f,t)}<span>${l}</span></button>`).join("")}</div>`:""}`;
}
let annToastT=null; function annMsg(box,t){ // avviso breve in basso: compare solo quando serve e non sposta niente
  let e=$("#ann-toast"); if(!e){ e=document.createElement("div"); e.id="ann-toast"; e.setAttribute("role","status"); document.body.appendChild(e); } e.textContent=t; e.classList.add("on"); clearTimeout(annToastT); annToastT=setTimeout(()=>e.classList.remove("on"),3500); }
function annBar(bar,box){ // collega una barra al suo riquadro
  let was="", fresh=false; const n=+box.dataset.ann, draw=()=>{ const h=annBarHTML(n,!!box.dataset.wait); if(h===was) return; const mx=(bar.querySelector(".ann-mine")||{}).scrollLeft||0;
    // la domanda non deve mai spostarsi sotto la penna: la barra ha altezza fissa e, se cambia lo stesso, si compensa scorrendo
    if(!was){ bar.innerHTML=was=h; const on=bar.querySelector('.ann-mine [aria-pressed="true"]'); if(on) on.parentNode.scrollLeft=on.offsetLeft-on.parentNode.offsetLeft-60; return; } // appena creata: non c'è niente da compensare, se no la pagina salterebbe a ogni risposta
    const y=box.getBoundingClientRect().top; bar.innerHTML=was=h; if(mx) bar.querySelectorAll(".ann-mine").forEach(m=>m.scrollLeft=mx); const d=box.getBoundingClientRect().top-y; if(Math.abs(d)>.5) window.scrollBy(0,d); }, keep=()=>lsSet(ANN_KEY,annPrefs());
  draw(); bar._draw=draw;
  bar.onclick=e=>{ if(e.target.dataset.acustom!=null){ ann.col=e.target.value.toLowerCase(); keep(); bar.querySelectorAll(".ann-c").forEach(c=>c.setAttribute("aria-pressed","false")); return; } // riprendere lo stesso colore non fa scattare «change»
    const b=e.target.closest("button"); if(!b) return; const pop=ann.pop; ann.pop=null;
    if(b.dataset.aico!=null){ if(ann.tool!=="E") ann.back=ann.tool; ann.tool="E"; ann.sel=null; draw(); annTouch(box); annPaint(box); return icoOpen(); }
    if(b.dataset.at||b.dataset.aforme!=null||b.dataset.aundo!=null||b.dataset.aclear!=null){ if(ann.sel){ ann.sel=null; annPaint(box); } ann.emo=null; if(ann.tool==="E" && b.dataset.at) ann.tool=null; }
    if(b.dataset.aforme!=null){ if(!ANN_SHK.has(ann.tool)){ if(ann.tool && ann.tool!=="x") ann.prev=ann.tool; ann.tool=ann.last=ann.sh; } if(pop!=="f") ann.pop="f"; }
    else if(b.dataset.atratto!=null){ if(pop!=="t") ann.pop="t"; }
    else if(b.dataset.ast!=null){ if(!ann.tool) ann.tool=ann.last="p"; ann.st[annFam(ann.tool)]=b.dataset.ast; keep(); }
    else if(b.dataset.at){ if(ann.tool && ann.tool!=="x") ann.prev=ann.tool; ann.tool=ann.tool===b.dataset.at?null:b.dataset.at; if(ann.tool && ann.tool!=="x") ann.last=ann.tool; if(ANN_SHK.has(ann.tool)){ ann.sh=ann.tool; keep(); } }
    else if(b.dataset.aw){ ann.w=+b.dataset.aw; keep(); icoChange(box,"w"); }
    else if(b.dataset.aadd!=null){ annMineSet([...annMine(),ann.col]); fresh=true; }
    else if(b.dataset.adel!=null){ annMineSet(annMine().filter(c=>c!==ann.col)); ann.custom=ann.col; }
    else if(b.dataset.acover!=null){ ann.cover=!ann.cover; keep(); if(ann.cover) box.dataset.hide="1"; else delete box.dataset.hide; annRefresh(box); }
    else if(b.dataset.ac){ ann.col=b.dataset.ac; keep(); icoChange(box,"c"); }
    else if(b.dataset.aundo!=null){ const p=annUndo(n).pop(); if(p) annSet(n,p,true); annRefresh(box); }
    else if(b.dataset.aclear!=null){ annSet(n,[]); annRefresh(box); }
    const q=b.dataset.at?`[data-at="${b.dataset.at}"]`:b.dataset.ac?`[data-ac="${b.dataset.ac}"]`:b.dataset.aw?`[data-aw="${b.dataset.aw}"]`:b.dataset.aforme!=null?"[data-aforme]":b.dataset.atratto!=null||b.dataset.ast!=null?"[data-atratto]":null; draw(); annTouch(box); if(fresh){ fresh=false; const m=bar.querySelector(".ann-mine"); if(m) m.scrollLeft=m.scrollWidth; } const at=q&&bar.querySelector(q); if(at) at.focus({preventScroll:true}); };
  bar.onchange=e=>{ if(e.target.dataset.acustom==null) return; ann.col=ann.custom=e.target.value.toLowerCase(); keep(); icoChange(box,"c"); draw(); };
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
  (box._e||new Map()).forEach(([a,b,w,h],i)=>{ const q=Math.max(a-x,0,x-a-w)+Math.max(b-y,0,y-b-h); if(q<=4 && 9+q<bd){ bd=9+q; hit=i; } });
  svg.querySelectorAll("[data-i]").forEach(e=>M[+e.dataset.i][0]!=="E" && e.querySelectorAll("*").forEach(s=>{ const bb=s.getBBox(); if(x<bb.x-bd||x>bb.x+bb.width+bd||y<bb.y-bd||y>bb.y+bb.height+bd) return; const len=s.getTotalLength?s.getTotalLength():0; for(let d=0;d<=len;d+=5){ const p=s.getPointAtLength(d), q=Math.hypot(p.x-x,p.y-y); if(q<bd){ bd=q; hit=+e.dataset.i; } } }));
  if(hit<0){ const c=annNear(C.filter(c=>M.some(m=>(m[0]==="h"||m[0]==="u") && m[1]===c.f && c.i>=m[2] && c.i<m[3])),x,y); if(c && x>=c.x-8 && x<=c.x+c.w+8 && y>=c.y-6 && y<=c.y+c.h+8) for(let i=M.length-1;i>=0 && hit<0;i--){ const m=M[i]; if((m[0]==="h"||m[0]==="u") && m[1]===c.f && c.i>=m[2] && c.i<m[3]) hit=i; } }
  if(hit<0 && !edge){ let ba=1e12; svg.querySelectorAll("[data-i]").forEach(e=>{ const i=+e.dataset.i; if(!ANN_SHK.has(M[i][0])||ANN_LINE.has(M[i][0])) return; const b=e.getBBox(), A=b.width*b.height; if(x>=b.x && x<=b.x+b.width && y>=b.y && y<=b.y+b.height && A<ba){ ba=A; hit=i; } }); } // dentro una forma: la più piccola (ma non se questa passata ha già cancellato qualcosa: si voleva quello)
  return hit<0?null:M.filter((_,i)=>i!==hit);
}
function annPick(box,e){ // un tocco fermo su una risposta ancora da dare la sceglie, anche con uno strumento acceso
  if(!box.dataset.wait || !box.isConnected) return false; const o=document.elementsFromPoint(e.clientX,e.clientY).map(x=>x.closest("[data-o]")).find(x=>x&&box.contains(x)); if(!o) return false; o.click(); return true; }
function annBind(box,layer){
  const n=+box.dataset.ann, pos=e=>{ const g=annGeo(box); return [g.x(e.clientX),g.y(e.clientY)]; }, r=annN, press=e=>e.pointerType==="pen"&&e.pressure>0?e.pressure:.45, look=k=>annLook(k,ann.st[annFam(k)],ann.col,ann.w), tail=k=>{ const st=ann.st[annFam(k)]; return st?[ann.w,st]:ann.w===2?[]:[ann.w]; }, digits=a=>a.map(v=>Math.min(9,Math.round(Math.sqrt(Math.max(0,v))*9.5))), bar=()=>box.parentNode.querySelector(":scope>.ann-bar");
  const redraw=()=>{ const b=bar(); if(b&&b._draw) b._draw(); annTouch(box); };
  const save=marks=>{ const ok=annSet(n,marks); annRefresh(box); redraw(); if(!ok) annMsg(box,"Questa domanda ha già troppi segni: togline qualcuno per aggiungerne altri."); return ok; };
  const wipe=(D,x,y)=>{ if(box._m!==annOf(n)) annRefresh(box); const m=annErase(box,D.C,x,y,D.wiped); if(!m) return; if(!D.wiped){ D.wiped=true; annUndo(n).push(annOf(n)); } annSet(n,m,true); annRefresh(box); D.C=annChars(box); };
  // doppio tocco (due colpetti netti della punta nello stesso punto): penna <-> gomma. Safari non passa ai siti il doppio tap sul corpo della Pencil.
  const double=(x,y,before)=>{ const t=ann.tap, now=Date.now(); if(t && t.n===n && now-t.t<300 && Math.hypot(x-t.x,y-t.y)<7){ ann.tap=null;
      if(t.before && JSON.stringify(t.before)!==JSON.stringify(annOf(n))){ annUndo(n).pop(); annSet(n,t.before,true); annRefresh(box); } // il primo tocco non deve lasciare un segno
      if(ann.tool==="x") ann.tool=ann.prev||ann.last; else { ann.prev=ann.tool||ann.last; ann.tool="x"; } redraw(); return true; }
    ann.tap={n,x,y,t:now,before}; return false; };
  // Pencil e dito: con la Pencil in uso il dito scorre la pagina (e il palmo non lascia segni); senza, segna anche il dito
  let last="", miss=null, eat=0; // eat: tocco già usato per lasciare un disegno, non deve anche rispondere
  layer.addEventListener("touchstart",e=>{ const pen=[...e.changedTouches].some(x=>x.touchType==="stylus"); if(pen || (ann.drag && ann.drag.type==="pen") || (ann.tool && !ann.pen)) e.preventDefault(); },{passive:false});
  layer.onpointerdown=e=>{ last=e.pointerType; miss=null; if(ann.pop){ ann.pop=null; const b=bar(); if(b&&b._draw) b._draw(); } const [x,y]=pos(e);
    if(last==="pen"){ if(!ann.pen){ ann.pen=true; lsSet(ANN_KEY,annPrefs()); handSync(); } if(!ann.tool) ann.tool=ann.last; if(ann.drag) ann.drag.stop(); ann.drag=null; } // un tratto rimasto a metà (Safari a volte non dice che la penna si è alzata) si salva e non blocca i successivi
    else if(last==="touch" && ann.pen)return;
    if(ann.drag && e.isPrimary){ ann.drag=null; annPaint(box); }
    if(!ann.tool || ann.drag || (last==="mouse" && e.button)) return; e.preventDefault(); const C=annChars(box); if(!C.length) return;
    if(ann.tool==="E" && !(e.buttons&32)){ const D=icoDown(box,C,x,y); if(!D){ eat=Date.now(); redraw(); return; } ann.drag=Object.assign(D,{id:e.pointerId, type:last, box, k:"E", x, y, X:x, Y:y, C, stop:()=>{ if(box.isConnected) end({pointerId:D.id},true); }}); try{ layer.setPointerCapture(e.pointerId); }catch(_){} return; }
    if(ann.tool==="h"||ann.tool==="u"){ const c=annAt(box,C,x,y); if(Math.max(c.x-x,x-c.x-c.w,0)>30 || Math.max(c.y-y,y-c.y-c.h,0)>16){ miss={id:e.pointerId,x:e.clientX,y:e.clientY}; annMsg(box,"Qui non ci sono parole: per scrivere a mano scegli la penna."); return; } }
    try{ layer.setPointerCapture(e.pointerId); }catch(_){}
    const D=ann.drag={id:e.pointerId, type:last, box, x, y, X:x, Y:y, C, c:annAt(box,C,x,y), pts:[x,y], pr:[press(e)], k:e.buttons&32?"x":ann.tool, before:annOf(n), t:Date.now(), stop:()=>{ if(box.isConnected) end({pointerId:D.id},true); }}; // 32 = lato gomma delle altre penne
    if(D.k==="x") wipe(D,x,y); };
  layer.onpointermove=e=>{ const D=ann.drag; if(!D || D.id!==e.pointerId) return; const [x,y]=pos(e), far=Math.hypot(x-D.X,y-D.Y); if(Math.hypot(x-D.x,y-D.y)>6) D.moved=true;
    if(D.k==="x"){ if(far>=4){ const s=Math.ceil(far/10); for(let i=1;i<=s;i++) wipe(D,D.X+(x-D.X)*i/s,D.Y+(y-D.Y)*i/s); D.X=x; D.Y=y; } return; }
    D.X=x; D.Y=y; if(D.k==="E") return icoMove(box,D);
    if(D.k==="h"||D.k==="u"){ const B=annNear(D.C,x,y,D.c.f), [a,b]=annSpanOf(n,D.c,B), R=annRects(box,D.c.f,a,b);
      return annPaint(box, R.map(q=>D.k==="h"?`<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="${ann.col}" fill-opacity=".45" stroke="none"/>`:`<path d="M${q.x} ${q.y+q.h}h${q.w}" stroke="${ann.col}" stroke-width="${ANN_WU[ann.w]*annEm(box,D.c.f)}"/>`).join("")); }
    if(D.k==="p"){ let all=e.getCoalescedEvents?e.getCoalescedEvents():[]; const z=all[all.length-1]; if(!z || Math.hypot(z.clientX-e.clientX,z.clientY-e.clientY)>3) all=[e]; for(const v of all){ const [a,b]=pos(v), l=D.pts.length; if(Math.hypot(a-D.pts[l-2],b-D.pts[l-1])>=1.2) { D.pts.push(r(a),r(b)); D.pr.push(D.pr[D.pr.length-1]*.6+press(v)*.4); } }
      return annDraft(box,`<g ${look("p")}>${annPen(D.pts,ann.st.p,ann.w,ann.st.p==="b"?digits(D.pr).join(""):"")}</g>`); }
    if(D.moved) annDraft(box,`<g ${look(D.k)}>${ANN_LINE.has(D.k)?annShape(D.k,D.x,D.y,x-D.x,y-D.y):annShape(D.k,Math.min(x,D.x),Math.min(y,D.y),Math.abs(x-D.x),Math.abs(y-D.y))}</g>`); };
  const end=(e,cancel)=>{ const D=ann.drag; if(!D || D.id!==e.pointerId) return; ann.drag=null; if(D.k==="E"){ ann.tap=null; if(cancel && D.type!=="pen") return annPaint(box); const m=icoEnd(box,D); if(m) save(m); else { annPaint(box); redraw(); } return; } const M=annOf(n), k=D.k, col=ann.col, W=tail(k);
    if(cancel && !(k==="p" && D.pts.length>8) && !(D.type==="pen" && D.moved && k!=="x")) return annPaint(box); // un tratto interrotto dal sistema si tiene
    if(D.moved || D.wiped || D.type!=="pen" || Date.now()-D.t>180) ann.tap=null; else if(double(D.x,D.y,D.before)) return;
    if(D.type==="pen") redraw();
    if(k==="x") return redraw();
    if(k==="h"||k==="u"){ const [a,b]=annSpanOf(n,D.c,annNear(D.C,D.X,D.Y,D.c.f)); return save(annPaintOver(M,k,D.c.f,a,b,col,k==="u"?W:[])); }
    let x=Math.min(D.x,D.X), y=Math.min(D.y,D.Y), w=Math.abs(D.X-D.x), h=Math.abs(D.Y-D.y);
    if(k==="p"){ if(D.pts.length<4){ D.pts.push(D.pts[0]+.6,D.pts[1]); D.pr.push(D.pr[0]); } const K=annKeep(D.pts,.5), dg=ann.st.p==="b"&&digits(D.pr);
      if(dg){ let l=dg[0]; dg.forEach((v,i)=>{ if(K[i]) l=v; else if(Math.abs(v-l)>1){ K[i]=1; l=v; } }); W.push(dg.filter((_,i)=>K[i]).join("")); } const P=D.pts.filter((_,i)=>K[i>>1]); // un tocco è un puntino (la «i», il punto)
      const X=P.filter((_,i)=>i%2===0), Y=P.filter((_,i)=>i%2), c=annAt(box,D.C,(Math.min(...X)+Math.max(...X))/2,(Math.min(...Y)+Math.max(...Y))/2), s=100/annEm(box,c.f), q=v=>Math.round(v*s); return save([...M,["p",c.f,c.i,q(P[0]-c.x),q(P[1]-c.y),P.map((v,i)=>q(v-P[i%2])),col,...W]]); }
    if(!D.moved){ if(ANN_LINE.has(k)) return annPaint(box); // un tocco: la forma si adatta da sola alla parola
      const [a,b]=annWord(n,D.c.f,D.c.i), R=annRects(box,D.c.f,a,b); if(!R.length) return; const q=R[0], [px,py]=({t:[q.w*.35+10,q.h*.6],s:[q.w*.3+14,q.w*.3+8],o:[7,3],r:[4,1],n:[7,2],d:[q.w*.35+12,q.h*.55],g:[q.w*.15+12,q.h*.45],e:[q.w*.2+10,q.h*.25],v:[q.w*.3+14,q.h*.65],c:[q.w*.2+14,q.h*.6],m:[9,q.h*.3],j:[q.w*.2+12,3],z:[q.w*.2+12,4],f:[q.w*.2+12,q.h*.35]})[k]||[2,0];
      x=q.x-px; y=q.y-(k==="t"?py*1.3:py); w=q.w+px*2; h=q.h+py*(k==="t"?1.5:k==="m"?2.6:2); if(k==="q"||k==="w"){ x=k==="q"?q.x-12:q.x+q.w+3; w=9; } } // la graffa sta accanto alla parola
    if(!ANN_LINE.has(k)){ if(w<8){ x-=(8-w)/2; w=8; } if(h<8){ y-=(8-h)/2; h=8; } } // una forma senza altezza non si vedrebbe
    const c=annAt(box,D.C,x+w/2,y+h/2), s=100/annEm(box,c.f), q=v=>Math.round(v*s);
    save([...M, ANN_LINE.has(k) ? [k,c.f,c.i,q(D.x-c.x),q(D.y-c.y),q(D.X-D.x),q(D.Y-D.y),col,...W] : [k,c.f,c.i,q(x-c.x),q(y-c.y),q(w),q(h),col,...W]]); };
  // anche la fine del tocco: se no due tratti corti di seguito sembrano un doppio tocco e Safari si tiene il secondo
  layer.addEventListener("touchend",e=>{ if(e.cancelable && [...e.changedTouches].some(x=>x.touchType==="stylus")) e.preventDefault(); },{passive:false});
  layer.addEventListener("touchmove",e=>{ if(ann.drag || [...e.touches].some(x=>x.touchType==="stylus")) e.preventDefault(); },{passive:false}); // senza, Scribble di iPadOS può mangiarsi i tratti
  layer.addEventListener("lostpointercapture",e=>end(e,true)); // dopo un pointerup normale non trova più nulla da chiudere
  let done=0; layer.onclick=e=>{ if(Date.now()-eat<1500){ eat=0; return; } if(Date.now()-done>500 && (!ann.tool || (ann.pen && last==="touch"))) annPick(box,e); };
  layer.onpointerup=e=>{ const D=ann.drag, m=miss; miss=null;
    if(!D && m && m.id===e.pointerId && Math.hypot(e.clientX-m.x,e.clientY-m.y)<=6 && annPick(box,e)){ done=Date.now(); return; } // tocco sulla parte bianca di una risposta
    if(D && D.id===e.pointerId && !D.moved && D.k!=="x" && D.k!=="E" && box.dataset.wait){ ann.drag=null; if(annPick(box,e)){ done=Date.now(); return; } ann.drag=D; }
    end(e,false); }; layer.onpointercancel=e=>end(e,true);
}
// ================= mano appoggiata =================
// Il dito scorre con lo scorrimento normale di Safari. Mentre la penna scrive, però, ogni altro tocco è la mano: in qualunque punto della
// pagina si appoggi non deve far scorrere, interrompere il tratto o premere una risposta.
// Limite di Safari (WebKit 269535, corretto ma non ancora uscito a dicembre 2026): se la mano tocca PRIMA della punta, la penna non arriva proprio alla pagina.
const HAND_MS=350; // per quanto, alzata la penna, un tocco è ancora la mano. Vale solo per i «clic»: lo scorrimento non si blocca mai
const hand={pen:null, at:0, touch:false};
function handSync(){ document.documentElement.classList.toggle("mano", ann.pen && !!document.querySelector("#view .ann-layer")); }
document.addEventListener("pointerdown",e=>{ hand.touch=e.pointerType==="touch"; if(e.pointerType==="pen"){ hand.pen=e.pointerId; hand.at=Date.now(); } },true);
for(const k of ["pointerup","pointercancel"]) document.addEventListener(k,e=>{ if(e.pointerType==="pen"){ hand.pen=null; hand.at=Date.now(); } },true);
const handWriting=()=>!!(ann.drag && ann.drag.type==="pen");
for(const k of ["touchstart","touchmove","touchend"]) document.addEventListener(k,e=>{ if(handWriting() && e.cancelable) e.preventDefault(); },{passive:false,capture:true});
document.addEventListener("click",e=>{ if(hand.touch && e.isTrusted && document.documentElement.classList.contains("mano") && (hand.pen!==null || Date.now()-hand.at<HAND_MS)){ e.preventDefault(); e.stopImmediatePropagation(); } },true);
// segni arrivati da un altro dispositivo mentre la domanda è aperta
function annStale(){ if(ann.drag) return; document.querySelectorAll("#view [data-ann]").forEach(box=>{ if(!box._m || box._m===annOf(+box.dataset.ann)) return; annRefresh(box); const bar=box.parentNode.querySelector(":scope>.ann-bar"); if(bar && bar._draw) bar._draw(); }); }
// mentre si disegna cambia solo il tratto in corso, non tutti gli altri segni
function annDraft(box,h){ let g=box.querySelector(".ann-svg .ann-draft"); if(!g){ annPaint(box,'<g class="ann-draft"></g>'); g=box.querySelector(".ann-svg .ann-draft"); } g.innerHTML=h; }
// dopo ogni ridisegno: si disegnano le forme e si seguono i cambi di misura (rotazione, A+, finestra)
const annRO = ("ResizeObserver" in window) ? new ResizeObserver(es=>es.forEach(e=>{ if(e.target.isConnected && !ann.drag){ annPaint(e.target); annTouch(e.target); } })) : null;
function annMount(){
  if(annRO) annRO.disconnect();
  document.querySelectorAll("#view [data-ann]").forEach(box=>{ const bar=box.parentNode.querySelector(":scope>.ann-bar"); if(bar) annBar(bar,box); annPaint(box); annTouch(box); if(annRO) annRO.observe(box); }); handSync();
}
if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>{ if(!ann.drag) annMount(); });
