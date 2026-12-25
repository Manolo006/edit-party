import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import { HomeScreen } from './components/HomeScreen.jsx';
import { LobbyScreen } from './components/LobbyScreen.jsx';
import { GameArena } from './components/GameArena.jsx';
import { FinalIntroScreen, PodiumScreen } from './components/FinalIntroAndPodium.jsx';
import { FirebaseRoomClient } from './firebase/firebaseMultiplayer.js';
import { soundFX } from './utils/soundFX.js';

import { recordResult, saveLook } from './shared/profile.js';
import { getSessionId } from './firebase/session.js';

function formatSmpte(secondsElapsed, frame) {
  const hrs = String(Math.floor(secondsElapsed / 3600)).padStart(2, '0');
  const mins = String(Math.floor((secondsElapsed % 3600) / 60)).padStart(2, '0');
  const secs = String(secondsElapsed % 60).padStart(2, '0');
  const ff = String(frame % 24).padStart(2, '0');
  return `${hrs}:${mins}:${secs}:${ff}`;
}

export function App() {
  const [practiceName, setPracticeName] = useState('');
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [room, setRoom] = useState(null);
  const [activeLobbies, setActiveLobbies] = useState([]);
  const [idleStatus, setIdleStatus] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [muted, setMuted] = useState(() => soundFX.muted);
  const [timecodeStr, setTimecodeStr] = useState('01:00:00:00');

  const clientRef = useRef(null);
  const [result, setResult] = useState(null);
  const [notice, setNotice] = useState('');
  const lastHost = useRef(null);
  const me = room?.players.find(p => p.id === room.meId);
  const host = room?.players.find(p => p.isHost);
  useEffect(() => {
    if (me && !me.isBot) saveLook(me);
  }, [me?.avatarId, me?.pin]);
  useEffect(() => {
    if (host && lastHost.current && lastHost.current !== host.id) {
      setNotice(room.isHost ? 'Sei il nuovo Regista' : 'Nuovo Regista · ' + host.name);
    }
    lastHost.current = host?.id;
    if (!room) setNotice('');
  }, [host?.id]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(timeout);
  }, [notice]);

  const urlRoomParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('room') || ''
      : '';

  // SMPTE 24fps Cinema Timecode ticker
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      const elapsedMs = Date.now() - start;
      const secs = Math.floor(elapsedMs / 1000) + 3600;
      const frame = Math.floor((elapsedMs % 1000) / (1000 / 24));
      setTimecodeStr(formatSmpte(secs, frame));
    }, 125);
    return () => clearInterval(timer);
  }, []);

  // Initialize Firebase Real-Time Multiplayer Client
  useEffect(() => {
    let disposed = false;
    const practice = Boolean(practiceName);
    setConnected(false);
    setActiveLobbies([]);
    setErrorMsg('');
    if (!practice && import.meta.env.MODE === 'offline') return;
    const init = async () => {
      const sessionId = practice ? 'local' : await getSessionId();
      if (disposed) return;
      const client = new FirebaseRoomClient({
        sessionId, practice,
        onConnectionChange: setConnected,
        onLobbiesUpdate: setActiveLobbies,
        onIdleStatusUpdate: setIdleStatus,
        onRoomUpdate(nextRoom) {
          if (disposed) return;
          if (nextRoom?.phase === 'podium') setResult(recordResult(nextRoom));
          else setResult(null);
          setRoom(nextRoom);
          setBusy(false);
          if (nextRoom?.code) {
            setErrorMsg('');
            if (!practice) sessionStorage.setItem('editparty_active_room', nextRoom.code);
          } else {
            sessionStorage.removeItem('editparty_active_room');
          }
        },
        onError(msg) {
          if (disposed) return;
          setBusy(false);
          setErrorMsg(msg || 'Errore di connessione.');
          sessionStorage.removeItem('editparty_active_room');
        },
      });
      clientRef.current = client;
      if (practice) return client.startPractice(practiceName);
      const savedRoom = sessionStorage.getItem('editparty_active_room');
      const savedName = localStorage.getItem('editparty_name');
      if (savedRoom && savedName) {
        setBusy(true);
        await client.joinRoom({ code: savedRoom, name: savedName });
      }
    };
    init().catch(() => {
      if (!disposed) {
        setBusy(false);
        setErrorMsg('Multiplayer non disponibile. Ricarica la pagina o allenati con i bot.');
      }
    });
    return () => {
      disposed = true;
      clientRef.current?.destroy();
      clientRef.current = null;
    };
  }, [practiceName]);

  const sendAction = useCallback((payload) => {
    clientRef.current?.send(payload).catch(() => setErrorMsg('Azione non inviata. Riprova.'));
  }, []);

  const openRoom = (method, options) => {
    if (busy || !connected || !clientRef.current) return;
    setErrorMsg('');
    setBusy(true);
    clientRef.current[method](options);
  };

  const handleLeaveRoom = async () => {
    setBusy(true);
    await clientRef.current?.leaveRoom();
    sessionStorage.removeItem('editparty_active_room');
    setRoom(null);
    setPracticeName('');
    setBusy(false);
    if (window.location.search.includes('room=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundFX.setMuted(next);
  };

  return (
    <>
      <header className="studio-topbar">
        <div className="brand-mark">
          <span className="rec-dot" />
          <span>
            EDIT <span style={{ color: 'var(--cine-red)' }}>PARTY</span>
          </span>
          {room && (
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.76rem',
                padding: '2px 7px',
                borderRadius: 4,
                background: 'rgba(251, 191, 36, 0.14)',
                color: 'var(--cine-amber)',
                border: '1px solid rgba(251, 191, 36, 0.35)',
              }}
            >
              {room.privateRoom ? '🔒' : room.code}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="smpte-timecode" title="SMPTE 24fps Studio Timecode">
            TC {timecodeStr}
          </span>

          <button
            type="button"
            onClick={toggleMute}
            className="btn-cine btn-cine-sm sound-switch"
            style={{ padding: '5px 9px' }}
            title={muted ? 'Audio disattivato (Modalità Lezione)' : 'Audio Studio attivo'}
          >
            {muted ? (
              <VolumeX size={15} color="var(--text-muted)" />
            ) : (
              <Volume2 size={15} color="var(--cine-cyan)" />
            )}
            <span style={{ fontSize: '0.72rem' }}>{muted ? 'MUTO' : 'AUDIO'}</span>
          </button>

          {room && !practiceName && room.phase !== 'lobby' &&
            <button type="button" className="btn-cine btn-cine-sm" disabled={busy}
              onClick={() => { if (window.confirm('Vuoi uscire dalla stanza?')) handleLeaveRoom(); }}>Esci</button>}
          {practiceName ? (room?.phase !== 'lobby' &&
            <button type="button" className="btn-cine btn-cine-sm" onClick={handleLeaveRoom}>Fine prova</button>
          ) : import.meta.env.MODE !== 'offline' && <span
            title={connected ? 'Firebase Cloud attivo' : 'Riconnessione...'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              color: connected ? 'var(--cine-green)' : 'var(--cine-red)',
            }}
          >
            {connected ? <Wifi size={15} /> : <WifiOff size={15} />}
          </span>}
        </div>
      </header>
      {notice && <div className="connection-note" role="status">{notice}</div>}
      {busy && <div className="connection-note" role="status">Attendi la conferma della sala…</div>}
      {room && (errorMsg || (!connected && !practiceName)) &&
        <div className="connection-note" role="alert">{errorMsg || 'Connessione interrotta. Verifica la rete.'}</div>}

      {!room ? (
        <HomeScreen
          initialRoomCode={urlRoomParam}
          connected={connected && !busy}
          busy={busy}
          activeLobbies={activeLobbies}
          errorMsg={errorMsg}
          onCreateRoom={opts => openRoom('createRoom', opts)}
          onJoinRoom={opts => openRoom('joinRoom', opts)}
          onPractice={setPracticeName}
        />
      ) : room.phase === 'lobby' ? (
        <LobbyScreen
          room={room}
          lanIp={null}
          idleStatus={idleStatus}
          onAlivePing={() => clientRef.current?.recordUserActivity()}
          onSend={sendAction}
          onLeave={handleLeaveRoom}
        />
      ) : room.phase === 'final_intro' ? (
        <FinalIntroScreen room={room} />
      ) : room.phase === 'podium' ? (
        <PodiumScreen result={result} room={room} onSend={sendAction} />
      ) : (
        <GameArena room={room} onSend={sendAction} />
      )}
    </>
  );
}
