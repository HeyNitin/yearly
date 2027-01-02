// Makes www/, the web half of the app, from src/ and the extension's jar in
// ../newtab. Run with `npm run build`.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

rmSync(at('www'), { recursive: true, force: true });
mkdirSync(at('www'));

// The jar's drawing and form come from the extension, so they can't drift apart
const page = readFileSync(at('../newtab/index.html'), 'utf8');
const jar = page.match(/^ {4}<div id="jar-screen"[\s\S]*?^ {4}<\/div>$/m)?.[0];
if (!jar?.includes('id="jar-art"') || !jar.includes('jar-backup-note')) {
  throw new Error('The jar screen was not found in newtab/index.html');
}
const shell = readFileSync(at('src/index.html'), 'utf8');
const slot = /<!-- JAR:.*?-->/;
if (!slot.test(shell)) throw new Error('src/index.html has no place for the jar');
writeFileSync(at('www/index.html'), shell.replace(slot, () => jar.trim()));

await build({
  entryPoints: [{ in: at('src/main.js'), out: 'app' }, { in: at('src/app.css'), out: 'app' }],
  outdir: at('www'),
  bundle: true,
  format: 'iife',
  target: 'chrome111',
  define: { APP_VERSION: JSON.stringify(process.env.APP_VERSION || JSON.parse(readFileSync(at('package.json'), 'utf8')).version) },
  minify: true,
  logLevel: 'warning'
});
console.log('Built www/');
