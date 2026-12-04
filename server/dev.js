import { spawn } from 'node:child_process';
import { createEditPartyServer } from './index.js';

const PORT = Number(process.env.PORT) || 3000;
const { server, getLanAddress } = createEditPartyServer();

server.listen(PORT, '0.0.0.0', () => {
  const lan = getLanAddress();
  console.log(`\n🎬 EDIT PARTY Backend attivo su http://localhost:${PORT}${lan ? ` (LAN: http://${lan}:${PORT})` : ''}`);

  const vite = spawn('npx', ['vite', '--host'], {
    stdio: 'inherit',
    shell: true,
  });

  vite.on('exit', (code) => {
    process.exit(code ?? 0);
  });
});
