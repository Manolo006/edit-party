# 🎬 EDIT PARTY — Cinema Battle Royale (fino a 30 giocatori)

**Live WebApp:** [https://editparty.web.app](https://editparty.web.app)

Party game multiplayer a eliminazione ispirato a *Krillion Puffer Party* in stile **DaVinci / Cinema Pro**, progettato per giocare da **2 fino a 30 persone contemporaneamente** da smartphone o PC (su qualsiasi combinazione di Wi-Fi scuola, Wi-Fi casa e dati mobili 4G/5G, zero installazioni).

## ✨ Caratteristiche
- **Link pulito e immediato:** [https://editparty.web.app](https://editparty.web.app) con codice stanza a 4 lettere e **QR Code** generato sul dispositivo.
- **Lobby auto-adattiva (2–30 giocatori):**
  - Da **2 a 8 giocatori**: tavolo unico diretto (*Final Cut*).
  - Da **9 a 30 giocatori**: divisione automatica in **2, 3 o 4 Gironi** bilanciati in parallelo (`SCENA 01..04`). Passano al *Final Cut* il vincitore di ogni girone + **1 Ripescato Wildcard** col punteggio qualità più alto.
- **Arena Circolare & Fumetti Live sopra gli Avatar:**
  - Avatar illustrati a tema troupe cinematografica, puntatore luminoso rotante e fumetti in diretta sopra la testa di ogni giocatore con digitazione live, errori, risposte già date e qualità ottenuta.
- **Reset Random a ogni passaggio:**
  - Ogni volta che la bobina passa al giocatore successivo si resetta con una durata casuale comoda (`11–20s`, stringendosi gradualmente nei palleggi lunghi senza mai scendere sotto `7,5–13,5s`).
- **Auto-compilazione, Sigle & Auto-correzione:**
  - Sigle espanse al volo (`r6` → *Rainbow Six Siege*, `lol` → *League of Legends*, `psg` → *Paris Saint-Germain*, `au` → *Oro*, ecc.) e tolleranza agli errori di battitura.
- **Qualità Risposte & Vita Extra:**
  - Fasce da `360p` (+100 pt) fino a **`8K WOW!`** (+900 pt e **+1 Vita Extra**), più barra qualità da `1.750 pt` (max 1 vita extra per fase).
- **Categorie Custom della Classe + Tasto CONTESTA!** + giudice opzionale **Gemini AI**.

## 🛠️ Sviluppo e Deploy

```bash
npm install
npm run build
firebase deploy --only hosting
```

Per avviare in locale:
```bash
npm run dev
```

## 🏗️ Architettura
- **Frontend:** React + Vite + CSS custom DaVinci Studio (`src/components/`, `src/styles/`).
- **Real-Time Cloud Sync:** Firebase Cloud Firestore (`eur3`) + Firebase Hosting (`https://editparty.web.app`) con rullino stato stanza e stream di digitazione dedicato (`src/firebase/firebaseMultiplayer.js`, `src/shared/gameCore.js`).
