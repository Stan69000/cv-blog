// Enregistre /cv/ en PDF d'une page A4, avec le Chrome déjà présent sur la
// machine (Mac ou runner GitHub) : aucune dépendance à installer.
//   node scripts/cv-pdf.mjs                       après `astro build`, écrit dans dist/
//   node scripts/cv-pdf.mjs <adresse> <fichier>   depuis un serveur déjà lancé
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const [adresse, sortie = join(dist, 'cv/cv-stan-bouchet.pdf')] = process.argv.slice(2);

const chrome = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((chemin) => chemin && existsSync(chemin));

// Sans Chrome, la copie versionnée dans public/ reste servie : le site n'est
// jamais sans PDF, mais il peut dater.
if (!chrome) {
  console.warn('CV : Chrome introuvable, le PDF versionné est conservé.');
  process.exit(0);
}

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
const serveur = createServer(async (req, res) => {
  const chemin = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  try {
    const fichier = join(dist, chemin.endsWith('/') ? `${chemin}index.html` : chemin);
    const contenu = await readFile(fichier);
    res.writeHead(200, { 'Content-Type': TYPES[extname(fichier)] ?? 'application/octet-stream' }).end(contenu);
  } catch {
    res.writeHead(404).end();
  }
});
if (!adresse) await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
const url = adresse ?? `http://127.0.0.1:${serveur.address().port}/cv/`;

const profil = await mkdtemp(join(tmpdir(), 'cv-pdf-'));
const navigateur = spawn(chrome, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profil}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

try {
  const ws = await new Promise((ok, ko) => {
    let journal = '';
    setTimeout(() => ko(new Error('Chrome ne répond pas')), 30_000).unref();
    navigateur.on('exit', () => ko(new Error(`Chrome s'est arrêté\n${journal}`)));
    navigateur.stderr.on('data', (d) => {
      journal += d;
      const trouve = journal.match(/ws:\/\/\S+/);
      if (trouve) ok(trouve[0]);
    });
  });
  const socket = new WebSocket(ws);
  await new Promise((ok, ko) => { socket.onopen = ok; socket.onerror = ko; });
  let id = 0;
  const attente = new Map();
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    const a = attente.get(m.id);
    if (!a) return;
    attente.delete(m.id);
    if (m.error) a.ko(new Error(m.error.message));
    else a.ok(m.result);
  };
  const appel = (method, params = {}, sessionId) =>
    new Promise((ok, ko) => {
      attente.set(++id, { ok, ko });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });

  const { targetId } = await appel('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await appel('Target.attachToTarget', { targetId, flatten: true });
  await appel('Emulation.setEmulatedMedia', { media: 'print', features: [{ name: 'prefers-color-scheme', value: 'light' }] }, sessionId);
  await appel('Page.navigate', { url }, sessionId);
  const pret = `new Promise((ok) => {
    const fini = () => document.fonts.ready.then(() => ok(Boolean(document.querySelector('.cv'))));
    document.readyState === 'complete' ? fini() : addEventListener('load', fini);
  })`;
  let charge = false;
  for (let i = 0; i < 50 && !charge; i++) {
    const r = await appel('Runtime.evaluate', { expression: pret, awaitPromise: true, returnByValue: true }, sessionId).catch(() => null);
    charge = r?.result?.value === true;
    if (!charge) await new Promise((ok) => setTimeout(ok, 200));
  }
  if (!charge) throw new Error(`page CV illisible : ${url}`);

  // Le contenu vient de l'admin : s'il s'allonge, on réduit un peu plutôt que
  // de faire échouer la mise en ligne.
  let pdf;
  let pages = 0;
  let echelle = 1;
  for (; echelle >= 0.8; echelle = Math.round((echelle - 0.04) * 100) / 100) {
    const { data } = await appel('Page.printToPDF', {
      printBackground: true, preferCSSPageSize: true, scale: echelle, generateTaggedPDF: true,
    }, sessionId);
    pdf = Buffer.from(data, 'base64');
    pages = (pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length;
    if (pages === 1) break;
  }
  await mkdir(dirname(sortie), { recursive: true });
  await writeFile(sortie, pdf);
  if (pages === 1) console.log(`CV : PDF d'une page, échelle ${echelle}, ${Math.round(pdf.length / 1024)} Ko`);
  else console.warn(`CV : ${pages} pages même réduit, texte à raccourcir.`);
} finally {
  navigateur.removeAllListeners('exit');
  const arret = new Promise((ok) => navigateur.once('exit', ok));
  navigateur.kill();
  await arret;
  serveur.close();
  await rm(profil, { recursive: true, force: true, maxRetries: 5 });
}
process.exit(0);
