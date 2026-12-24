// The lift on the big screen, the button in your hand. A screen shows a code; a phone that opens it becomes the lift's door button and nothing else.
// The two find each other through the free public PeerJS broker (only the code goes there), and after that talk directly. Loaded only when somebody asks for it.
import { Peer } from 'peerjs';
import qrcode from 'qrcode-generator';
const PREFIX = 'oiwaitleh-lift-', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', q = new URLSearchParams(location.search), broker = q.get('broker');
const options = () => (broker ? { host: broker.split(':')[0], port: +broker.split(':')[1], path: '/', secure: false, config: { iceServers: [] } } : {});      // tests bring their own broker
const el = (tag, css, parent, text) => { const n = document.createElement(tag); n.style.cssText = css; if (text !== undefined) n.textContent = text; if (parent) parent.append(n); return n; };
const FONT = 'font-family:Overpass,system-ui,sans-serif;color:#f1ede1;';

// ---- the big screen --------------------------------------------------------------------------------------------------------
export function host({ press, release, lost, state, joined, closed }) {
  let peer = null, pad = null, heard = 0, sent = '', timer = 0, over = false;
  const box = el('div', `${FONT}position:fixed;inset:0;z-index:50;background:rgba(6,8,8,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:14px;padding:24px`, document.body);
  const head = el('p', 'font-size:clamp(20px,3vh,34px);margin:0', box, 'One moment.'), pic = el('div', 'width:min(38vh,60vw);height:min(38vh,60vw);background:#f1ede1;padding:min(3vh,5vw);box-sizing:border-box;display:none', box), code = el('p', 'font-size:clamp(30px,6vh,64px);letter-spacing:.22em;margin:0;padding-left:.22em', box), note = el('p', 'font-size:clamp(15px,2.2vh,22px);margin:0;opacity:.8;max-width:34em', box);
  const back = el('button', `${FONT}font-size:18px;background:none;border:0;border-bottom:1px solid;padding:12px 4px;margin-top:10px`, box, 'Play without a phone'); back.type = 'button'; back.onclick = () => stop();
  const gone = () => { if (!pad) return; pad = null; lost(); if (!over) { box.style.display = 'flex'; head.textContent = 'The phone has gone. Scan again.'; } };
  function open(tries = 0) {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => LETTERS[n % 24]).join(''); peer = new Peer(PREFIX + id, options());
    peer.on('open', () => {
      const url = new URL(location.href); url.search = ''; url.hash = ''; url.searchParams.set('pad', id); if (broker) url.searchParams.set('broker', broker);
      const c = qrcode(0, 'M'); c.addData(url.href); c.make(); pic.innerHTML = c.createSvgTag({ scalable: true, margin: 0 }); pic.style.display = 'block'; head.textContent = 'Point your phone’s camera here.'; code.textContent = id; note.textContent = 'Your phone becomes the lift button. Turn the sound up on this screen, and the lights off.'; box.dataset.code = id;
    });
    peer.on('connection', (c) => {
      c.on('open', () => { if (pad && pad !== c) { const old = pad; pad = null; old.close(); lost(); } pad = c; heard = performance.now(); sent = ''; box.style.display = 'none'; joined(); });
      c.on('data', (m) => { if (c !== pad) return; heard = performance.now(); if (m === 'd') press(); else if (m === 'u') release(); else if (m === 'c') lost(); });
      c.on('close', () => c === pad && gone());
    });
    peer.on('disconnected', () => { if (!over && peer) try { peer.reconnect(); } catch { /* it will say so itself */ } });
    peer.on('error', (e) => { if (e.type === 'unavailable-id' && tries < 5) { peer.destroy(); return open(tries + 1); } if (!pad && e.type !== 'peer-unavailable') { head.textContent = 'This screen cannot reach the internet service that finds your phone.'; note.textContent = 'You can still mirror your phone to the TV instead.'; } });
  }
  timer = setInterval(() => {
    if (!pad) return; if (performance.now() - heard > 4000) { const p = pad; gone(); p.close(); return; }
    const s = state(); if (s !== sent) { sent = s; pad.send(s); }
  }, 40);
  function stop() { over = true; clearInterval(timer); if (pad) pad.close(); pad = null; if (peer) peer.destroy(); box.remove(); closed(); }
  open(); return { stop, buzz: (n) => pad && pad.send('b' + n), get on() { return !!pad; } };
}

// ---- the phone --------------------------------------------------------------------------------------------------------------
export function pad(id) {
  document.title = 'The button'; document.getElementById('view')?.remove(); document.body.style.cssText += ';background:#0b0d0c;overflow:hidden';
  const box = el('div', `${FONT}position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none`, document.body);
  const b = el('button', 'width:min(70vw,52vh);height:min(70vw,52vh);border-radius:50%;background:radial-gradient(circle at 40% 32%,#55595a,#262a2b 62%,#151818);border:14px solid #3a2a1c;color:#d8d3c5;font-size:min(20vw,15vh);touch-action:none;padding:0;transition:transform .06s,box-shadow .12s', box); b.type = 'button'; b.setAttribute('aria-label', 'Hold the doors'); b.innerHTML = '<svg viewBox="-50 -30 100 60" width="62%" aria-hidden="true"><path d="M-8 -26V26M8 -26V26" stroke="currentColor" stroke-width="4"/><path d="M-20 -20L-42 0L-20 20zM20 -20L42 0L20 20z" fill="currentColor"/></svg>';
  const say = el('p', 'font-size:19px;margin:0;min-height:1.4em;text-align:center;padding:0 24px', box, 'Finding the lift.'); say.setAttribute('role', 'status');
  let link = null, down = false, lit = false, red = false, tries = 0, awake = null; const send = (m) => { if (link && link.open) link.send(m); };
  const paint = () => { const c = red ? '#e0221a' : '#f2c27a', on = lit || red; b.style.borderColor = on ? c : '#3a2a1c'; b.style.boxShadow = on ? `0 0 ${down ? 70 : 40}px ${c}66` : 'none'; b.style.transform = down ? 'scale(.965)' : ''; };
  const set = (on) => { if (on === down) return; down = on; send(on ? 'd' : 'u'); paint(); };
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* older engines */ } set(true); navigator.wakeLock?.request('screen').then((w) => { awake = w; }, () => {}); }); b.addEventListener('pointerup', () => set(false));
  for (const t of ['pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { if (down) { down = false; send('c'); paint(); } }); for (const t of ['contextmenu', 'touchmove', 'gesturestart', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('visibilitychange', () => { if (document.hidden && down) { down = false; send('c'); paint(); } });
  const peer = new Peer(options());
  function join() {
    link = peer.connect(PREFIX + id.toUpperCase().replace(/[^A-Z]/g, ''), { reliable: true }); const mine = link;
    mine.on('open', () => { tries = 0; say.textContent = 'Look at the big screen.'; });
    mine.on('data', (m) => { if (typeof m !== 'string') return; if (m[0] === 'b') { try { navigator.vibrate?.(+m.slice(1) || 30); } catch { /* not here */ } return; } lit = m.includes('l'); red = m.includes('r'); paint(); });
    mine.on('close', () => { lit = red = false; paint(); again(); });
  }
  function again() { if (++tries > 6) { say.textContent = 'Lost the lift. Scan the code again.'; return; } say.textContent = 'Finding the lift.'; setTimeout(join, 700 * tries); }
  peer.on('open', join); peer.on('error', (e) => { if (e.type === 'peer-unavailable') again(); else say.textContent = 'No connection. Check the Wi-Fi and scan again.'; });
  setInterval(() => send('.'), 1000); paint();
}
