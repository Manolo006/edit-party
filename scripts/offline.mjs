import { mkdir, writeFile } from 'node:fs/promises';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

// Keep the downloadable practice game separate from dist (Firebase Hosting).
const { output } = await build({
  configFile: false,
  mode: 'offline',
  plugins: [react()],
  build: {
    write: false,
    cssCodeSplit: false,
    rolldownOptions: {
      input: 'src/main.jsx',
      output: { codeSplitting: false },
    },
  },
});
const js = output.find(asset => asset.isEntry).code.replace(/<\/script/gi, '<\\/script');
const css = output.find(asset => asset.fileName.endsWith('.css')).source;
const html = `<!doctype html>
<html lang="it">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">
  <title>Edit Party · Allenamento offline</title>
  <style>${css}</style>
</head>
<body><div id="root"></div><script type="module">${js}</script></body>
</html>`;
await mkdir('dist-offline', { recursive: true });
await writeFile('dist-offline/Edit-Party-Allenamento.html', html);
