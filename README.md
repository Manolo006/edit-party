# 🎬 Edit Party

[Gioco online](https://editparty.web.app/) · [Repository](https://github.com/Manolo006/edit-party)

Passa la bobina rispondendo alla categoria prima dello scadere del tempo. Un errore consente di riprovare, una bobina bruciata costa una delle due vite. Il codice in questo ramo include anche un allenamento da soli. La versione pubblicata può essere precedente a questo aggiornamento.

## Una partita di prova

1. Apri **Allenamento con i bot**. Troverai tre avversari. Puoi aggiungerne altri o rimuoverli.
2. Scegli **Azzera**, poi **Cinema & Studio** per provare le otto categorie dedicate a set, riprese, montaggio, suono, effetti e formati. Per una sfida su un solo tema usa **Scegli le singole categorie** dopo aver azzerato la selezione.
3. Prova **Relax** se vuoi leggere con calma o **Sprint** per una partita veloce. Le sigle e le abbreviazioni del dizionario mostrano sempre la risposta completa, anche disattivando gli aiuti per parole incomplete e refusi. Nella categoria Videogiochi famosi scrivi `r6` per vedere Rainbow Six Siege. Usa Tab per completare o Invio per rispondere durante il tuo turno.
4. Avvia la partita. Prima di ogni round hai tre secondi per leggere la domanda, il suggerimento e chi inizia. La domanda rimane visibile durante il turno anche con audio disattivato. Puoi già preparare la tua risposta durante il turno di un altro giocatore. La digitazione del giocatore di turno è visibile agli altri.

Il catalogo comprende 110 categorie con 5.541 risposte di base e 5.949 varianti. Le 3.155 scorciatoie aggiunte in `src/shared/data/shortcuts.js` dipendono dalla categoria. Per esempio `CA` può indicare Cagliari o Canada. Una sigla e il nome completo valgono una sola risposta. Il Regista può alternare i pacchetti e aggiungere categorie personalizzate. Una lista fissa accetta 2–100 voci con massimo 60 caratteri per voce, 3.000 in totale. Un asterisco in fondo indica una risposta 8K. Le categorie libere consentono di contestare le risposte. Per l'allenamento con i bot sono preferibili le liste fisse, dato che i bot usano risposte generiche nelle categorie libere.

| Ritmo | Durata iniziale indicativa |
| --- | --- |
| Classico | 11–20 s |
| Sprint | 7–13 s |
| Relax | 16–30 s |

Il tempo diminuisce durante gli scambi lunghi. Esaurire la lista di risposte dà inizio a un nuovo round senza penalità. La qualità vale 100, 250, 500 o 900 punti. Una risposta 8K o 1.750 punti di progresso possono dare una vita extra, al massimo una per fase.

## Profilo sul dispositivo

- In sala apri **Il tuo avatar**. I 30 look combinano sei personaggi con cinque palette. Un look già scelto è disabilitato. Puoi aggiungere una delle sette spille. Il browser ricorda l’ultimo look assegnato e, se è occupato, il gioco sceglie un’alternativa disponibile.
- Nella home o sul podio apri **Statistiche e obiettivi**. Ogni podio aggiorna partite concluse, vittorie, risposte valide, 8K, punteggio totale, record e sei obiettivi. I risultati di allenamento e multiplayer sono separati.
- La classifica somma i punti dei giocatori umani nelle partite concluse su questo browser da lunedì a mezzanotte, ora locale. Raggruppa gli avversari per soprannome. Le statistiche personali continuano nella settimana successiva.
- Le preferenze e i risultati usano `localStorage`. Chi condivide il browser condivide i progressi. Cambiando dispositivo, profilo, dominio o file offline potresti vedere dati diversi. Cancellando i dati del browser perdi i progressi.

## Multiplayer

Apri un set e condividi codice, link o QR. Una sala pubblica ha un codice di quattro caratteri. Con **Stanza privata** ottieni un invito di dodici caratteri e la sala rimane fuori dall’elenco pubblico. Chiunque abbia l’invito può entrare finché gli ingressi sono aperti. Il Regista può chiuderli anche in una stanza privata.

Fino a otto persone si va direttamente in finale, salvo scelta del Regista. Da 9 a 30 giocatori si attivano fino a quattro gironi. Passano i vincitori e un ripescato per punteggio.

Il browser del Regista esegue il motore della partita. Mantieni la scheda aperta. Ricaricandola nella stessa sessione si recupera l'ultimo stato sincronizzato, compresa la scadenza del turno. Il pulsante **Esci** passa la regia al primo giocatore umano rimasto in ordine di ingresso. Se la scheda si chiude bruscamente, il primo invitato può subentrare dopo 30 secondi dall’ultimo aggiornamento del Regista. Per ogni posizione successiva si aggiungono tre secondi. I bot sono esclusi. Durante il recupero automatico il turno riparte con il tempo pieno e la stessa domanda. L'orologio dei dispositivi va tenuto sincronizzato.

Firebase Authentication usa una sessione anonima per scheda. Firestore conserva i riepiloghi in `roomDirectory` e la partita in `rooms`. Le stanze aperte sono consultabili dagli utenti autenticati con il codice. Solo il Regista aggiorna lo stato condiviso. I partecipanti inviano azioni e digitazione. Evita dati personali nei nomi e nelle liste. L'eventuale chiave Gemini rimane in memoria nel browser del Regista e si perde al refresh o al cambio di Regista. Attivando il giudice, categoria e risposte libere o fuori dizionario vengono inviate a Google.

## Sviluppo e test

Ambiente verificato con Node.js 24 e npm. La web app usa React, Vite e CSS. La logica condivisa è in `src/shared/gameCore.js`, il catalogo in `src/shared/data/`, la connessione in `src/firebase/`. Il server Express/WebSocket in `server/` rimane per compatibilità. Il client web usa Firestore anche se avviato con `npm run dev`.

```sh
npm ci
npm test
npm run build
npm run build:offline
```

La build online finisce in `dist/`. Per usare il gioco senza rete apri `dist-offline/Edit-Party-Allenamento.html` in un browser. Include i bot e i gironi e disattiva Firebase e Gemini. I due output sono separati per evitare di pubblicare accidentalmente l'allenamento.

### Emulatori locali

Servono Firebase CLI e Java compatibile con la CLI. A emulatori spenti esegui il test delle regole in un progetto dimostrativo.

```sh
firebase emulators:exec --project demo-editparty --only auth,firestore "npm run test:firebase"
```

Per la prova interattiva avvia i servizi in un terminale.

```sh
firebase emulators:start --project demo-editparty --only auth,firestore
```

In un secondo terminale PowerShell avvia Vite così.

```powershell
$env:VITE_USE_EMULATORS = "true"
npx vite --host 127.0.0.1
```

Su Linux o macOS usa `VITE_USE_EMULATORS=true npx vite --host 127.0.0.1`. Apri due finestre indipendenti, ad esempio una normale e una in incognito. Senza la variabile il client web usa il progetto Firebase reale.

## Prima pubblicazione di questo aggiornamento

1. Verifica che il provider **Anonimo** sia abilitato in [Firebase Authentication](https://console.firebase.google.com/project/editparty/authentication/providers).
2. Lascia terminare le partite della vecchia versione. Le nuove regole richiedono identità anonime e il nuovo formato delle stanze. Conserva una copia delle regole in uso e verifica se il progetto ospita altre applicazioni.
3. Dopo i test e la build, pubblica regole e sito nello stesso intervento da un account autorizzato con `firebase deploy --only "firestore:rules,hosting" --project editparty`. Verifica creazione, ingresso, risposta e rientro da due dispositivi.
4. Il workflow di `main` esegue test e build, verifica che sia disponibile il segreto Actions `FIREBASE_SERVICE_ACCOUNT_EDITPARTY`, controlla che l’accesso anonimo sia abilitato, quindi pubblica le regole Firestore e Hosting. Il service account deve avere le autorizzazioni per entrambi i servizi nel progetto `editparty`, oltre al permesso di lettura `firebaseauth.configs.get`. Dopo aver configurato il provider Anonimo, le regole e il segreto, puoi avviare il workflow anche manualmente dalla scheda Actions. Tieni le credenziali fuori dal codice.
