"""Crea la cartella emoji/: disegni da mettere sulle domande, con le parole italiane per cercarli.
Uso: python3 scripts/genera_disegni.py <cartella con le fonti>   (serve solo per aggiungere o cambiare disegni, non a ogni build)
Fonti (npm pack): @iconify-json/fluent-emoji-flat, fluent-emoji-high-contrast, twemoji (solo bandiere), game-icons, emojibase-data, cldr-annotations-full;
da nltk_data: wordnet (WordNet 3.0) e omw-1.4 (ita, iwn).
ATTENZIONE: un segno salvato contiene «<numero del file>.<nome>». I disegni già usciti non devono cambiare file né nome: si aggiungono solo file nuovi."""
import json, re, sys, os, unicodedata, collections
SRC=sys.argv[1]; OUT='emoji'; PER=64
P=lambda *a: os.path.join(SRC,*a)
J=lambda *a: json.load(open(P(*a),encoding='utf-8'))
TAGS={'path','g','circle','ellipse','rect','defs','linearGradient','radialGradient','stop','clipPath','mask','use','line','polygon','polyline','filter','feFlood','feBlend','feGaussianBlur','feColorMatrix','feOffset','feComposite'}
def body(b,name):
    assert set(re.findall(r'<([a-zA-Z]+)',b))<=TAGS and not re.search(r'\bon\w+=|javascript:|href="(?!#)',b), name
    return re.sub(r'(id="|url\(#|href="#)',lambda m:m[0]+re.sub(r'\W','',name)+'_',b) if ' id=' in b else b
fold=lambda s: ''.join(c for c in unicodedata.normalize('NFD',s.lower().replace('’',"'")) if unicodedata.category(c)!='Mn')
STOP=set("a ad al alla allo ai agli alle con col da dal dalla dei del della delle dello degli di e ed o il lo la le i gli un una uno in nel nella nei per su sul sulla che non piu fra tra si l d of the and or to in on with".split())
def words(xs):
    out=[]
    for x in xs:
        for w in re.findall(r'[a-z0-9]+',fold(x)):
            if len(w)>1 and w not in STOP and w not in out: out.append(w)
    return out
# ---- emoji a colori
it=J('emojibase-data','package','it','data.json'); cldr=J('cldr-annotations-full','package','annotations','it','annotations.json')['annotations']['annotations']
key=lambda h: '-'.join(x for x in h.lower().split('-') if x!='fe0f')
flat=J('_iconify-json_fluent-emoji-flat','package','icons.json'); fch={key(k):v for k,v in J('_iconify-json_fluent-emoji-flat','package','chars.json').items()}
hc=J('_iconify-json_fluent-emoji-high-contrast','package','icons.json'); tw=J('_iconify-json_twemoji','package','icons.json'); tch={key(k):v for k,v in J('_iconify-json_twemoji','package','chars.json').items()}
body_of=lambda s,n: s['icons'][s.get('aliases',{}).get(n,{}).get('parent',n)]['body']
EXTRA=json.load(open('scripts/disegni_parole.json',encoding='utf-8')) # parole aggiunte a mano
rows=[]; mono=[]; seen=set(); GR=['faccine','persone','','animali','cibo','edifici','sport','oggetti','simboli','bandiere']
SUB={**J('emojibase-data','package','meta','groups.json')['subgroups']}; subcat=lambda e: next((c for rx,c in ((r'^plant|sky-weather',  'natura'),(r'^transport','mezzi'),(r'^clothing','vestiti'),(r'^(money|writing|book-paper|office|mail)','studio'),(r'^(hand|body)','corpo'),(r'^(music|musical-instrument)','sport'),(r'^(person-fantasy)','fantasia')) if re.search(rx,SUB.get(str(e.get('subgroup')),''))),None)
for e in sorted((e for e in it if e.get('order')),key=lambda e:e['order']):
    k=key(e['hexcode']); s,n=(flat,fch.get(k)) if k in fch else (tw,tch.get(k)) if e.get('group')==9 else (None,None)
    if not n or n in seen: continue
    seen.add(n); a=cldr.get(e['emoji'].replace('\ufe0f',''),{})
    rows.append(('c',subcat(e) or GR[e['group']] if e.get('group') is not None else 'simboli',n,e['label'],words([e['label']]+e.get('tags',[])+a.get('default',[])+EXTRA['esame'].get(n,[])),words([n.replace('-',' ')]),body(body_of(s,n),n),32 if s is flat else 36))
    if n in hc['icons'] and s is flat: mono.append(rows[-1][:6]+(body(body_of(hc,n),n),32))
print('a colori',len(rows),'le stesse a tinta unita',len(mono))
# ---- icone a un colore: nomi inglesi, tradotti con WordNet e i dizionari italiani collegati
IT=collections.defaultdict(list)
for f in ('ita','iwn'):
    for l in open(P('wn','omw-1.4',f,'wn-data-ita.tab'),encoding='utf-8'):
        c=l.rstrip('\n').split('\t')
        if len(c)==3 and c[1]=='ita:lemma' and c[2] not in IT[c[0]] and c[2]!='GAP!': IT[c[0]].append(c[2].replace('_',' '))
IDX={}; HYP={}; LEX={}
for pos,fn in (('n','noun'),('v','verb'),('a','adj')):
    d={}
    for l in open(P('wn','wordnet','index.'+fn),encoding='utf-8'):
        if l[0]==' ': continue
        c=l.split(); d[c[0]]=c[-int(c[2]):]
    IDX[pos]=d
for l in open(P('wn','wordnet','data.noun'),encoding='utf-8'):
    if l[0]!=' ': HYP[l[:8]]=re.findall(r'@i? (\d{8}) n',l); LEX[l[:8]]=int(l[9:11])
def forms(w):
    yield w
    for a,b in (('ies','y'),('ves','f'),('es','e'),('es',''),('s',''),('ing',''),('ing','e'),('ed',''),('ed','e')):
        if w.endswith(a) and len(w)-len(a)>2: yield w[:-len(a)]+b
# categoria di un'icona: si guarda che cosa è (in WordNet) l'ultima parola del nome, poi le altre
first=lambda w: IDX['n'].get(w,[None])[0]
TOP={first(w):c for w,c in dict(weapon='armi',weaponry='armi',armor='armi',ammunition='armi',projectile='armi',explosive_device='armi',clothing='vestiti',garment='vestiti',footwear='vestiti',headdress='vestiti',jewelry='vestiti',structure='edifici',building='edifici',room='edifici',vehicle='mezzi',food='cibo',beverage='cibo',tableware='cibo',cooking_utensil='cibo',musical_instrument='sport',game='sport',plaything='sport',sports_equipment='sport',money='studio',document='studio',imaginary_being='fantasia',spiritual_being='fantasia',animal='animali',plant='natura',geological_formation='natura',celestial_body='natura',body_part='corpo',person='persone').items()}
TOP[IDX['n']['drink'][1]]='cibo'
LX={4:'azioni',5:'animali',8:'corpo',13:'cibo',15:'edifici',17:'natura',18:'persone',19:'natura',20:'natura',21:'studio',27:'natura',6:'oggetti',25:'simboli',10:'simboli'}
def cat(ps):
    n='-'.join(ps)
    for rx,c in CATS:
        if re.search(rx,n): return c
    for w in ['_'.join(ps)]+ps[::-1]:
        for f in forms(w):
            if f in IDX['n']:
                o=IDX['n'][f][0]; lx=LEX[o]; x=o
                for _ in range(14):
                    if x in TOP: return TOP[x]
                    if not HYP.get(x): break
                    x=HYP[x][0]
                if lx in LX: return LX[lx]
                break
    return 'simboli'
CATS=[(r'^(card|chess|dice|tarot|domino)\b|-meeple|meeple-|dice$|perspective-dice|inverted-dice|d4|d10|d12|poker|joystick|gamepad|goal|soccer|tennis|baseball|basketball|football','sport'),(r'dragon|ghost|zombie|vampire|skeleton|werewolf|unicorn|spell|wizard|witch|magic|golem|goblin|ogre|orc-|troll|demon|devil|elf|dwarf|fairy|mermaid|minotaur|cyclops|hydra|kraken|rune|potion','fantasia'),(r'skull|brain|heart|eye|hand|teeth|tooth|bone|lung|stomach|liver','corpo'),(r'coin|money|cash|banknote|ledger|calculator|abacus|book|pencil|scroll|contract|document|notebook','studio'),(r'sword|gun|rifle|pistol|axe|dagger|shield|bomb|grenade|missile|arrow|spear|bow$|cannon|bullet|blade|mace','armi')]
def tr(w):
    if w in EXTRA['parole']: return [EXTRA['parole'][w]],[]
    for pos,k in (('n',2),('v',1),('a',1)):
        for f in forms(w):
            if f in IDX[pos]:
                S=[]; W=[]
                for o in IDX[pos][f][:k]:
                    S+=IT[o+'-'+pos][:4]
                    if pos=='n':
                        for h in HYP.get(o,[])[:1]:
                            W+=IT[h+'-n'][:3]
                            for h2 in HYP.get(h,[])[:1]: W+=IT[h2+'-n'][:2]
                if S: return S,W
    return [],[]
gi=J('_iconify-json_game-icons','package','icons.json'); miss=collections.Counter(); g=[]
for n in sorted(gi['icons']):
    if gi['icons'][n].get('hidden') or re.match(r'abstract-\d',n) or n in EXTRA['escludi']: continue
    ps=[p for p in re.sub(r'\b\d+\b|(?<=[a-z])\d+$','',n).split('-') if len(p)>1]; S,W=tr('_'.join(ps)) if len(ps)>1 else ([],[]); lab=[]
    for p in ps:
        s,w=tr(p); S=S+s; W=W+w
        if s: lab.append(s[0])
        else: miss[p]+=1
    s=words(EXTRA['esame'].get(n,[])+S)[:26]
    g.append(('g',cat(ps),n,(' '.join(reversed(lab)) or ' '.join(ps)).split(',')[0],s,[w for w in words([' '.join(ps)]+W) if w not in s][:14],body(gi['icons'][n]['body'],n),512))
g=[('g','simboli',n,l,words([l]+w+EXTRA['esame'].get(n,[])),[],body(b,n),32) for n,l,w,b in EXTRA['nostri']]+g
print(collections.Counter(x[1] for x in g),collections.Counter(x[1] for x in rows))
print('un colore',len(g),'| parole senza traduzione',len(miss),miss.most_common(150))
print('nomi inesistenti in «esame»:',sorted(set(EXTRA['esame'])-{r[2] for r in rows+g}))
# ---- file: 64 disegni l'uno. Prima le emoji a tinta unita, poi le stesse a colori, poi le icone
os.makedirs(OUT,exist_ok=True); lines=[]; k=0; where={}
for kind,R in (('m',mono),('c',rows),('g',g)):
    for i in range(0,len(R),PER):
        part=R[i:i+PER]
        open(f'{OUT}/d{k}.js','w',encoding='utf-8').write(f"icoAdd({k},{json.dumps({r[2]:[r[7],r[6]] for r in part},ensure_ascii=False,separators=(',',':'))});\n")
        for r in part: where[kind,r[2]]=k
        k+=1
for R in (rows,g): # nome | etichetta | parole | parole meno precise | gruppo | file a tinta unita | file a colori
    for r in R:
        lab=words([r[3]]); a,b=(where.get(('m',r[2]),''),where['c',r[2]]) if r[0]=='c' else (where['g',r[2]],'')
        gr=r[1]+(' studio' if r[2] in EXTRA['esame'] and r[1]!='studio' else ''); lines.append('|'.join([r[2],r[3].replace('|',' '),' '.join(w for w in r[4] if w not in lab),' '.join(w for w in r[5] if w not in lab),gr,str(a),str(b)]))
open(f'{OUT}/indice.js','w',encoding='utf-8').write('icoIndex('+json.dumps('\n'.join(lines),ensure_ascii=False)+');\n')
print('file',k,'disegni',len(lines))
