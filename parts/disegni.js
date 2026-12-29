
/* ================= EMOJI E SIMBOLI =================
   I disegni stanno in emoji/dN.js (64 per file) e si scaricano solo quando servono; emoji/indice.js ha le parole per cercarli.
   Un segno ricorda «N.nome»: per questo i file già usciti non si cambiano (vedi scripts/genera_disegni.py). */
const ICO_ID=/^\d{1,3}\.[a-z0-9-]{1,70}$/, ICO_KEY="palestra-ocf-disegni", ICO_SIZE=[0,130,210,340,540]; // grandezze pronte, in centesimi di em
const ICO={got:new Map(), ask:new Map(), idx:null, own:true, rec:[], q:"", g:"", list:[], shown:0};
try{ const c=JSON.parse(lsGet(ICO_KEY)||"{}"); ICO.own=c.own!==false; if(Array.isArray(c.rec)) ICO.rec=c.rec.filter(x=>typeof x==="string"&&ICO_ID.test(x)).slice(0,40); }catch(e){}
function icoAdd(k,o){ ICO.got.set(k,o); }
const icoFold=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
function icoIndex(t){ ICO.idx=t.split("\n").map(l=>{ const [n,label,a,b,g,m,c]=l.split("|"); return {n,label,rare:c===""&&!/ studio|^studio/.test(g),w:[icoFold(label).split(" "),a.split(" "),b.split(" ")],g:g.split(" "),m:m===""?null:m+"."+n,c:c===""?null:c+"."+n}; }); }
window.icoAdd=icoAdd; window.icoIndex=icoIndex; // i file dei disegni li chiamano da fuori
function icoLoad(f){ // un file della cartella emoji; se la pagina è aperta come file sul computer, si prende dal sito
  if(ICO.ask.has(f)) return ICO.ask.get(f);
  const go=base=>new Promise((ok,no)=>{ const s=document.createElement("script"); s.src=base+f+".js"; s.onload=()=>{ s.remove(); ok(); }; s.onerror=()=>{ s.remove(); no(new Error(f)); }; document.head.appendChild(s); });
  const p=go("emoji/").catch(e=>location.protocol==="file:"?go("https://popi99999.github.io/palestra-ocf/emoji/"):Promise.reject(e)); ICO.ask.set(f,p); p.catch(()=>setTimeout(()=>ICO.ask.delete(f),5000)); return p; }
let icoT=0; function icoBody(id){ // [lato, disegno], oppure null finché non è arrivato
  const i=id.indexOf("."), k=+id.slice(0,i), o=ICO.got.get(k); if(o) return Object.prototype.hasOwnProperty.call(o,id.slice(i+1))?o[id.slice(i+1)]:null;
  if(!ICO.ask.has("d"+k)) icoLoad("d"+k).then(()=>{ clearTimeout(icoT); icoT=setTimeout(function again(){ if(ann.drag){ icoT=setTimeout(again,300); return; } document.querySelectorAll("#view [data-ann]").forEach(b=>{ if(b._e && b._e.size) annPaint(b); }); },30); }).catch(()=>{});
  return null; }
function icoSvg(id,x,y,w,h,col){ const b=icoBody(id); return b ? `<svg x="${annN(x)}" y="${annN(y)}" width="${annN(w)}" height="${annN(h)}" viewBox="0 0 ${b[0]} ${b[0]}" color="${col}" fill="#000" stroke="none">${b[1]}</svg>`
  : `<rect x="${annN(x)}" y="${annN(y)}" width="${annN(w)}" height="${annN(h)}" rx="6" stroke="${col}" stroke-width="1.5" stroke-dasharray="4 4" opacity=".5"/>`; }
// --- disegno scelto: cornice, angolo per ingrandire, crocetta per toglierlo
const icoFrame=(x,y,w,h)=>`<g class="ico-frame"><rect x="${x-5}" y="${y-5}" width="${w+10}" height="${h+10}" rx="6" stroke="#1565C0" stroke-width="1.5" stroke-dasharray="5 4"/><g stroke="#1565C0" stroke-width="2" fill="#fff"><circle cx="${x+w+5}" cy="${y+h+5}" r="11"/><path d="M${x+w+1} ${y+h+1}l8 8M${x+w+9} ${y+h+4}v5h-5M${x+w+1} ${y+h+6}v-5h5"/></g><g stroke="#C62828" stroke-width="2" fill="#fff"><circle cx="${x+w+5}" cy="${y-5}" r="11"/><path d="M${x+w+1} ${y-9}l8 8m0-8l-8 8"/></g></g>`;
function icoDown(box,C,x,y){ // cosa fa questo tocco: nuovo disegno, sposta, ingrandisci, togli. null = tocco già usato
  { const e=$("#ann-toast"); if(e) e.classList.remove("on"); }
  const n=+box.dataset.ann, E=box._e||new Map(), S=ann.sel && ann.sel.n===n && E.get(ann.sel.i);
  if(S){ const [a,b,w,h]=S, near=(p,q)=>Math.hypot(x-p,y-q)<20;
    if(near(a+w+5,b-5) && !near(a+w+5,b+h+5)) return {m:"del", i:ann.sel.i, r:S};
    if(near(a+w+5,b+h+5)) return {m:"size", i:ann.sel.i, r:S};
    if(x>=a-6 && x<=a+w+6 && y>=b-6 && y<=b+h+6) return {m:"move", i:ann.sel.i, r:S}; }
  if(!ann.emo){ let hit=null; E.forEach(([a,b,w,h],i)=>{ if(x>=a-4 && x<=a+w+4 && y>=b-4 && y<=b+h+4) hit=i; }); // l'ultimo messo sta sopra
    if(hit!=null){ ann.sel={n,i:hit}; annPaint(box); return {m:"move", i:hit, r:E.get(hit)}; }
    ann.sel=null; ann.tool=ann.back; annPaint(box); return null; } // tocco fuori: finito, torna lo strumento di prima
  ann.sel=null; return {m:"new"}; }
function icoRect(box,D){ // riquadro mentre si trascina
  const dx=D.X-D.x, dy=D.Y-D.y; if(D.m==="new"){ if(!D.moved){ const s=ICO_SIZE[ann.w]*annEm(box,annAt(box,D.C,D.x,D.y).f)/100; return [D.x-s/2,D.y-s/2,s,s]; } const s=Math.max(Math.abs(dx),Math.abs(dy),14); return [dx<0?D.x-s:D.x, dy<0?D.y-s:D.y, s, s]; }
  const [a,b,w,h]=D.r; if(D.m==="move") return [a+dx,b+dy,w,h]; const s=Math.max(14,w+(dx+dy)/2); return [a,b,s,s*h/w]; }
function icoMove(box,D){ if(!D.moved || D.m==="del") return; const n=+box.dataset.ann, m=D.m==="new"?null:annOf(n)[D.i], r=icoRect(box,D); annDraft(box, icoSvg(m?m[8]:ann.emo,...r,m?m[7]:ann.col)+icoFrame(...r)); if(m) box.querySelectorAll(`.ann-svg [data-i="${D.i}"],.ann-svg .ico-frame`).forEach(e=>{ if(!e.closest(".ann-draft")) e.style.display="none"; }); }
function icoMark(box,C,[x,y,w,h],col,id){ const c=annAt(box,C,x+w/2,y+h/2), s=100/annEm(box,c.f), q=v=>Math.round(v*s); return ["E",c.f,c.i,q(x-c.x),q(y-c.y),Math.max(1,q(w)),Math.max(1,q(h)),col,id]; }
function icoEnd(box,D){ const n=+box.dataset.ann, M=annOf(n).slice();
  if(D.m==="new"){ M.push(icoMark(box,D.C,icoRect(box,D),ann.col,ann.emo)); ann.sel={n,i:M.length-1}; ann.emo=null; return M; }
  const m=M[D.i]; if(!m || m[0]!=="E") return null; if(D.m==="del"){ if(D.moved) return null; M.splice(D.i,1); ann.sel=null; return M; }
  if(!D.moved) return null; M[D.i]=icoMark(box,D.C,icoRect(box,D),m[7],m[8]); return M; }
function icoChange(box,what){ // colore o grandezza toccati nella barra con un disegno scelto
  const n=+box.dataset.ann, M=annOf(n).slice(), S=ann.sel, m=S && S.n===n && ann.tool==="E" && M[S.i]; if(!m || m[0]!=="E") return; const k=m.slice();
  if(what==="c") k[7]=ann.col; else { const s=ICO_SIZE[ann.w]; k[3]+=Math.round((m[5]-s)/2); k[4]+=Math.round((m[6]-s)/2); k[5]=k[6]=s; } M[S.i]=k; annSet(n,M); annPaint(box); }
// --- pannello: cerca e scegli
const ICO_G=[["rec","Recenti"],["studio","Studio e soldi"],["faccine","Faccine"],["persone","Persone"],["corpo","Corpo"],["simboli","Simboli"],["oggetti","Oggetti"],["animali","Animali"],["natura","Natura"],["cibo","Cibo"],["edifici","Luoghi"],["mezzi","Mezzi"],["vestiti","Vestiti"],["sport","Sport e giochi"],["azioni","Azioni"],["fantasia","Fantasia"],["armi","Armi"],["bandiere","Bandiere"]];
const ICO_STOP=new Set("un uno una il lo la le i gli di del della dei delle dello con per da a e o in su che al alla".split(" "));
function icoFind(q){ // prima chi ha tutte le parole, poi chi ne ha qualcuna; singolare e plurale sono la stessa cosa
  const W=icoFold(q).split(" ").filter((w,i,a)=>w && (a.length===1 || !ICO_STOP.has(w))), out=[]; if(!W.length) return [];
  const T=W.map(w=>[w, w.length>3&&/[aeiou]$/.test(w)?w.slice(0,-1):w]);
  ICO.idx.forEach((r,i)=>{ let tot=0, n=0; for(const [w,st] of T){ let b=0; r.w.forEach((L,k)=>{ const x=[5,4,1.5][k]; for(const v of L) if(v.startsWith(st)){ const d=v.length-st.length, z=v===w?x:d<=(st.length>4?2:1)?x*.8:st.length>2?x*.4:0; if(z>b) b=z; } }); if(b){ tot+=b; n++; } }
    if(n) out.push([n*100+tot+(r.w[0].length===1?.5:0)+(r.rare?0:.3),i]); });
  const max=out.reduce((a,x)=>Math.max(a,x[0]),0); return out.filter(x=>x[0]>=(max%100>3?Math.floor(max/100)*100+1:0)||x[0]>100&&W.length>1).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).map(x=>ICO.idx[x[1]]); }
const icoPick=r=>ICO.own?r.m||r.c:r.c||r.m;
function icoSave(){ lsSet(ICO_KEY,JSON.stringify({own:ICO.own,rec:ICO.rec})); }
function icoClose(){ const p=$("#ico"); if(p) p.remove(); if(ann.tool==="E" && !ann.emo && !document.querySelector(".ann-svg g[data-i]>svg")) ann.tool=ann.back; document.querySelectorAll("#view .ann-bar").forEach(b=>b._draw&&b._draw()); document.querySelectorAll("#view [data-ann]").forEach(annTouch); }
function icoFit(){ const p=$("#ico"); if(!p) return; const v=window.visualViewport, H=v?v.height:innerHeight, T=v?v.offsetTop:0; p.style.top=(T+8)+"px"; p.style.maxHeight=(H-16)+"px"; } // con la tastiera aperta resta tutto visibile
if(window.visualViewport) for(const k of ["resize","scroll"]) visualViewport.addEventListener(k,icoFit);
function icoOpen(){
  const old=$("#ico"); if(old) old.remove(); const p=document.createElement("div"); p.id="ico"; p.setAttribute("role","dialog"); p.setAttribute("aria-label","Emoji e simboli");
  p.innerHTML=`<div class="ico-top"><input type="search" id="ico-q" placeholder="Cerca: casa, contratto, soldi…" aria-label="Cerca un simbolo" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><button type="button" class="ico-x" aria-label="Chiudi">✕</button></div>
    <div class="ico-seg" role="group" aria-label="Colore"><button type="button" data-own="1"><i class="ann-dot" style="--c:${ann.col}"></i>Con il mio colore</button><button type="button" data-own="0">Già colorate</button></div>
    <div class="ico-g" role="group" aria-label="Gruppi"></div><div class="ico-list" aria-live="polite"><p class="ico-none">Carico i simboli…</p></div>`;
  document.body.appendChild(p); icoFit(); ICO.q=""; if(!ICO.g || (ICO.g==="rec" && !ICO.rec.length)) ICO.g="studio"; if(ICO.rec.length) ICO.g="rec";
  const list=p.querySelector(".ico-list"), q=p.querySelector("#ico-q");
  const see=("IntersectionObserver" in window) ? new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ see.unobserve(e.target); fill(e.target); } }),{root:list,rootMargin:"200px"}) : null;
  const fill=b=>{ const id=b.dataset.ico, f="d"+id.slice(0,id.indexOf(".")), put=()=>{ const x=icoBody(id); if(x) b.innerHTML=`<svg viewBox="0 0 ${x[0]} ${x[0]}" fill="#000" aria-hidden="true">${x[1]}</svg>`; }; if(ICO.got.has(+f.slice(1))) put(); else icoLoad(f).then(put).catch(()=>{ b.textContent="·"; }); };
  const more=()=>{ const h=ICO.list.slice(ICO.shown,ICO.shown+160).map(r=>`<button type="button" class="ico-b" data-ico="${r.id}" aria-label="${esc(r.label)}" title="${esc(r.label)}"></button>`).join(""); ICO.shown+=160; if(!h) return; const n=list.children.length; list.insertAdjacentHTML("beforeend",h); [...list.children].slice(n).forEach(b=>see?see.observe(b):fill(b)); };
  const draw=()=>{ if(!ICO.idx || !p.isConnected) return; p.style.setProperty("--ico",ann.col);
    p.querySelectorAll("[data-own]").forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.own==="1")===ICO.own)));
    const G=ICO_G.filter(([k])=>k==="rec"?ICO.rec.length:ICO.own?k!=="bandiere":!["azioni"].includes(k)); if(!G.some(x=>x[0]===ICO.g)) ICO.g="studio";
    p.querySelector(".ico-g").innerHTML=G.map(([k,l])=>`<button type="button" data-g="${k}" aria-pressed="${!ICO.q&&ICO.g===k}">${l}</button>`).join("");
    let R; if(ICO.q) R=icoFind(ICO.q); else if(ICO.g==="rec"){ const by=new Map(); ICO.idx.forEach(r=>{ if(r.m) by.set(r.m,r); if(r.c) by.set(r.c,r); }); R=null; ICO.list=ICO.rec.filter(id=>by.has(id)).map(id=>({id,label:by.get(id).label})); } else R=ICO.idx.filter(r=>r.g.includes(ICO.g) && (ICO.own?r.m:r.c)).sort((a,b)=>(a.g[0]!==ICO.g)-(b.g[0]!==ICO.g));
    if(R) ICO.list=R.map(r=>({id:icoPick(r),label:r.label})); ICO.shown=0; if(see) see.disconnect(); list.innerHTML=""; list.scrollTop=0; more(); if(!ICO.list.length) list.innerHTML=`<p class="ico-none">Non trovo niente per «${esc(ICO.q)}». Prova con una parola più semplice.</p>`; };
  list.onscroll=()=>{ if(list.scrollTop+list.clientHeight>list.scrollHeight-300 && ICO.shown<ICO.list.length) more(); };
  let t=0; q.oninput=()=>{ clearTimeout(t); t=setTimeout(()=>{ ICO.q=q.value.trim(); draw(); },120); }; q.onkeydown=e=>{ if(e.key==="Enter") q.blur(); e.stopPropagation(); };
  p.onkeydown=e=>{ e.stopPropagation(); if(e.key==="Escape") icoClose(); };
  p.onclick=e=>{ const b=e.target.closest("button"); if(!b) return; if(b.classList.contains("ico-x")) return icoClose();
    if(b.dataset.own){ ICO.own=b.dataset.own==="1"; icoSave(); return draw(); } if(b.dataset.g){ ICO.g=b.dataset.g; ICO.q=q.value=""; return draw(); }
    if(b.dataset.ico){ ann.emo=b.dataset.ico; ann.tool="E"; ICO.rec=[ann.emo,...ICO.rec.filter(x=>x!==ann.emo)].slice(0,40); icoSave(); icoClose(); annMsg(null,"Tocca dove lo vuoi, o trascina per farlo grande quanto vuoi."); } };
  if(ICO.idx) draw(); else icoLoad("indice").then(draw).catch(()=>{ list.innerHTML='<p class="ico-none">Non riesco a caricare i simboli: controlla la connessione e riprova.</p>'; });
}
