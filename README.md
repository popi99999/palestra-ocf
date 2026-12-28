# Palestra OCF

Allenamento personale per la prova valutativa OCF: 5.000 quesiti ufficiali (banca dati set–dic 2026), con quattro pagine: **Studia in ordine**, **Domande salvate**, **Leggi le domande**, **Statistiche**. Le vecchie pagine (simulazione, categorie, analisi errori…) sono ancora nel codice ma non nel menu.

Ogni domanda si può evidenziare, sottolineare, cerchiare e disegnare: i segni sono ancorati al testo, si salvano in `S.n["d:<numero>"]` e si sincronizzano con i progressi (`parts/segni.js`, `parts/segni.css`, inseriti da `build.py`). Durante un test i segni sulle risposte compaiono solo dopo aver risposto.

- `palestra_template.html` — pagina (HTML/CSS/JS), con il segnaposto `/*__DATA__*/` per i quesiti
- `ocf_5000_quesiti.json` — banca dati estratta dal PDF ufficiale (risposta corretta sempre `A` nei dati, mescolata a video)
- `build.py` — inietta i quesiti e genera `palestra_ocf.html` (e `preview.html` per aprirla in locale)
- `palestra_ocf.html` — pagina pronta, pubblicata come Artifact Claude privato

Web app: https://popi99999.github.io/palestra-ocf/ (installabile: `manifest.webmanifest`, `sw.js`, `icons/`).

Sincronizzazione: i progressi stanno in Supabase (progetto `palestra-ocf`, tabella `progress`), legati all'hash SHA-256 di un codice personale generato sul primo dispositivo. La tabella non è accessibile direttamente: si passa solo dalle funzioni `load_progress(code)` e `save_progress(code, data)`. Su ogni dispositivo si inserisce lo stesso codice da "Sincronizza i dispositivi".

```
python3 build.py
open preview.html
```

## Studia in ordine

M1/M2 usano `ordine_revisionato.py`; M3 segue i gruppi controllati di `ordine_m3.json`. M4 e M5 seguono i PDF approvati in `percorsi_approvati/m4.json` e `percorsi_approvati/m5.json`: rispettivamente 34 blocchi (33 da 15 e l’ultimo da 5) e 27 blocchi (26 da 15 e l’ultimo da 10), con il solo nome dell’argomento sulle schede verde acqua.

I nomi dei blocchi (Contratto 1, 2, 3…) stanno in `gruppi_blocchi.json`: blocchi vicini sullo stesso argomento hanno lo stesso nome. L’ordine e le domande non cambiano.

I percorsi approvati sono caricati da `ordini_approvati.py` prima dei generatori, senza riordino o bilanciamento. La loro impronta controlla che domande e risposte della banca non cambino. Le altre materie passano da `blocchi_bilanciati.py` con blocchi da 14-15. Storico e sincronizzazione continuano a usare gli ID originali delle domande. Criteri e verifiche in [docs/ordine-studio.md](docs/ordine-studio.md).

```
python3 -m unittest discover -s tests -v
python3 build.py
node scripts/check_ordering.cjs
```
