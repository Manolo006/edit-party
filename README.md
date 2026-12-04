# 🎬 EDIT PARTY — Cinema Battle Royale (fino a 30 giocatori)

WebApp multiplayer ispirata a *Krillion Puffer Party* in stile **DaVinci / Cinema Pro**, progettata per far giocare fino a **30 persone contemporaneamente** da smartphone o PC (anche tra Wi-Fi scuola, Wi-Fi casa e dati mobili 4G/5G).

🌐 **Gioca subito online:** [https://editparty.web.app](https://editparty.web.app)

## ✨ Funzionalità principali
- **Fino a 30 giocatori** con codice stanza a 4 lettere, link diretto e **QR Code** integrato.
- **Multiplayer Serverless Real-Time (Firebase Cloud Firestore)**: nessuna attesa o server che va in standby; stanza pronta istantaneamente su qualsiasi rete, inclusa ripresa automatica dell'host se aggiorna la pagina.
- **Formato Torneo Rapido**:
  - **2 Vite (Bobine)** a giocatore.
  - Da 9 a 30 giocatori si creano **Gironi automatici da max 7-8 persone** (`SCENA 01..04`) giocati tutti in parallelo (zero attese!).
  - Passano al **Final Cut** solo **il vincitore di ogni girone + 1 Ripescato Wildcard** (l'eliminato col punteggio qualità/rarità più alto!).
- **Auto-compilazione, Sigle & Auto-correzione**:
  - Scrivi `r6` → diventa **Rainbow Six Siege**, `lol` → **League of Legends**, `psg` → **Paris Saint-Germain**, `au` → **Oro**, ecc.
  - Tollera errori di battitura veloci da tastiera mobile e blocca le risposte già date.
- **Digitazione & Tentativi in Diretta**:
  - Tutti vedono in tempo reale cosa sta scrivendo chi ha in mano la bobina che brucia, inclusi i tentativi errati e le risposte già usate.
- **Qualità Risposte & Vita Extra**:
  - Fasce da `360p Proxy` (+100 pt) fino a **`8K IMAX WOW!`** (+900 pt e **+1 Vita Extra istantanea**!).
  - Ogni `1.000 pt` qualità accumulati ricarica comunque **+1 Vita Extra** (fino a max 3).
- **Categorie Custom della Classe + Tasto CONTESTA!** + supporto opzionale **Gemini AI** (`GEMINI_API_KEY`).

## ☁️ Architettura Firebase & Deploy

Il progetto utilizza il progetto Firebase **`editparty`** con:
- **Firebase Hosting**: pubblica la build statica `dist/` su `https://editparty.web.app`
- **Cloud Firestore (`eur3`)**: sincronizzazione in tempo reale delle stanze (`rooms/{roomCode}`), digitazione live per tavolo (`typing`) e coda azioni (`actions`) con regole definite in `firestore.rules`.

### Build e pubblicazione su Firebase

```bash
npm install
npm run build
firebase deploy --only hosting,firestore:rules --project editparty
```

### Sviluppo locale (opzionale con server Node / Vite)

```bash
npm run dev
```

Per l'ambiente di sviluppo con server WebSocket locale vedi `server/index.js`, altrimenti il client React (`src/firebase/firebaseMultiplayer.js` + `src/shared/gameCore.js`) sincronizza direttamente su Firebase.
