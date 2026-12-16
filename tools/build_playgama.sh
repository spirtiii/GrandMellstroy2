#!/bin/bash
# Builds dist/playgama (and GrandMellstroy2-playgama-<ver>.zip): the same game with the Playgama Bridge SDK.
set -e; cd "$(dirname "$0")/.."; bash build.sh >/dev/null
D=dist/playgama; rm -rf dist; mkdir -p $D
cp -r game.js three.module.min.js addons tex snd music.mp3 hero.jpg icon-192.png *.woff2 playgama-bridge.js $D/
cat > $D/playgama-bridge-config.json <<'J'
{ "advertisement": { "interstitial": { "placements": [ { "id": "pause" }, { "id": "mission" }, { "id": "death" } ] } } }
J
python3 - "$D" <<'P'
import re,sys
D=sys.argv[1]; s=open('index.html').read()
s=s.replace('<head>','<head>\n<script src="playgama-bridge.js"></script>',1)
s=re.sub(r'<link rel="manifest"[^>]*>\n?','',s); s=re.sub(r'<link rel="modulepreload" href="game\.js[^"]*">\n?','',s)
loader='''<script type="module">
const KEYS = ['gm2save', 'gm2set', 'gm2qual', 'gm2save_bak', 'gm2slot1', 'gm2slot2', 'gm2slot3', 'gm2slot1meta', 'gm2slot2meta', 'gm2slot3meta'];
await bridge.initialize();
bridge.setGameLoadingProgress(3);
let vals = []; try { vals = await bridge.storage.get(KEYS); } catch (e) {}
const mem = new Map(); KEYS.forEach((k, i) => { const v = vals && vals[i]; if (v !== null && v !== undefined && v !== '') mem.set(k, typeof v === 'string' ? v : JSON.stringify(v)); });
const dirty = new Set(); let tm = null;
const flush = () => { if (!dirty.size) return Promise.resolve(); const ks = [...dirty]; dirty.clear(); return bridge.storage.set(ks, ks.map(k => mem.has(k) ? mem.get(k) : '')).catch(() => {}); };
const store = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem(k, v) { v = String(v); if (mem.get(k) === v) return; mem.set(k, v); if (KEYS.includes(k)) { dirty.add(k); if (!tm) tm = setTimeout(() => { tm = null; flush(); }, 30000); } },
  removeItem(k) { mem.delete(k); if (KEYS.includes(k)) dirty.add(k); }, clear() {}, key: () => null, get length() { return mem.size; } };
Object.defineProperty(window, 'localStorage', { value: store, configurable: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
bridge.platform.on(bridge.EVENT_NAME.PAUSE_STATE_CHANGED, p => { if (p) flush(); });
window.PG_RELOAD = async () => { await flush(); location.reload(); };
window.PG_BUILD = true; window.PG_DEVICE = bridge.device.type;
await import('./game.js');
</script>'''
s=re.sub(r'<script type="module" src="game\.js[^"]*"></script>',lambda m: loader,s)
s=s.replace('<kbd>Esc</kbd>','<kbd>P</kbd>')
s=re.sub(r'<title>.*?</title>','<title>Grand of Melstroy 2</title>',s)
open(D+'/index.html','w').write(s)
P
grep -q "serviceWorker" $D/game.js && sed -i "s/navigator.serviceWorker.register/(window.PG_BUILD ? (() => Promise.resolve()) : navigator.serviceWorker.register.bind(navigator.serviceWorker))/" $D/game.js || true
V=$(grep -o "v[0-9.]*</div>" src/p10_world.js | head -1 | tr -d '</div>v'); (cd $D && zip -qr ../GrandMellstroy2-playgama-$V.zip .)
ls -la dist/*.zip
