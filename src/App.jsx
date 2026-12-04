import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import { HomeScreen } from './components/HomeScreen.jsx';
import { LobbyScreen } from './components/LobbyScreen.jsx';
import { GameArena } from './components/GameArena.jsx';
import { FinalIntroScreen, PodiumScreen } from './components/FinalIntroAndPodium.jsx';
import { FirebaseRoomClient } from './firebase/firebaseMultiplayer.js';
import { soundFX } from './utils/soundFX.js';

function getOrCreateSessionId() {
  let id = sessionStorage.getItem('editparty_session_v1');
  if (!id) {
    id = `sess_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    sessionStorage.setItem('editparty_session_v1', id);
  }
  return id;
}

function formatSmpte(secondsElapsed, frame) {
  const hrs = String(Math.floor(secondsElapsed / 3600)).padStart(2, '0');
  const mins = String(Math.floor((secondsElapsed % 3600) / 60)).padStart(2, '0');
  const secs = String(secondsElapsed % 60).padStart(2, '0');
  const ff = String(frame % 24).padStart(2, '0');
  return `${hrs}:${mins}:${secs}:${ff}`;
}

export function App() {
  const [sessionId] = useState(getOrCreateSessionId);
  const [connected, setConnected] = useState(true);
  const [room, setRoom] = useState(null);
  const [activeLobbies, setActiveLobbies] = useState([]);
  const [idleStatus, setIdleStatus] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [muted, setMuted] = useState(() => soundFX.muted);
  const [timecodeStr, setTimecodeStr] = useState('01:00:00:00');

  const clientRef = useRef(null);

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
    const client = new FirebaseRoomClient({
      sessionId,
      onConnectionChange: (isOk) => setConnected(isOk),
      onLobbiesUpdate: (lobbies) => setActiveLobbies(lobbies),
      onIdleStatusUpdate: (st) => setIdleStatus(st),
      onRoomUpdate: (nextRoom) => {
        setRoom(nextRoom);
        if (nextRoom?.code) {
          setErrorMsg('');
          sessionStorage.setItem('editparty_active_room', nextRoom.code);
        } else {
          sessionStorage.removeItem('editparty_active_room');
        }
      },
      onError: (msg) => {
        setErrorMsg(msg || 'Errore di connessione.');
        if (msg && msg.includes('non trovata')) {
          sessionStorage.removeItem('editparty_active_room');
        }
      },
    });

    clientRef.current = client;

    // Auto-rejoin active room on page refresh
    const savedRoom = sessionStorage.getItem('editparty_active_room');
    const savedName = localStorage.getItem('editparty_name');
    if (savedRoom && savedName) {
      client.joinRoom({ code: savedRoom, name: savedName });
    }

    return () => {
      client.destroy();
    };
  }, [sessionId]);

  const sendAction = useCallback((payload) => {
    clientRef.current?.send(payload);
  }, []);

  const handleCreateRoom = ({ name, isLobbyOpen = true }) => {
    setErrorMsg('');
    clientRef.current?.createRoom({ name, isLobbyOpen });
  };

  const handleJoinRoom = ({ name, code }) => {
    setErrorMsg('');
    clientRef.current?.joinRoom({ name, code });
  };

  const handleLeaveRoom = () => {
    clientRef.current?.leaveRoom();
    sessionStorage.removeItem('editparty_active_room');
    setRoom(null);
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
              {room.code}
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
            className="btn-cine btn-cine-sm"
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

          <span
            title={connected ? 'Firebase Cloud attivo' : 'Riconnessione...'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              color: connected ? 'var(--cine-green)' : 'var(--cine-red)',
            }}
          >
            {connected ? <Wifi size={15} /> : <WifiOff size={15} />}
          </span>
        </div>
      </header>

      {!room ? (
        <HomeScreen
          initialRoomCode={urlRoomParam}
          connected={connected}
          activeLobbies={activeLobbies}
          errorMsg={errorMsg}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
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
        <PodiumScreen room={room} onSend={sendAction} />
      ) : (
        <GameArena room={room} onSend={sendAction} />
      )}
    </>
  );
}
