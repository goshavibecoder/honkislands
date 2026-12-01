const music = document.getElementById('holiday-carol');
const button = document.getElementById('music-toggle');
const preference = 'honk-islands-music';
let enabled = true;
let interacted = false;
let pending = false;
let attempt = 0;
try { enabled = localStorage.getItem(preference) !== 'off'; } catch {}
music.volume = 0.72;

function setPlaying(playing) {
  button.setAttribute('aria-pressed', String(playing));
  button.title = playing ? 'Pause Christmas music' : 'Play Christmas music';
}

function pause() {
  attempt++;
  pending = false;
  music.pause();
  setPlaying(false);
}

function play() {
  if (!enabled || !interacted || document.hidden || pending || !music.paused) return;
  const current = ++attempt;
  pending = true;
  music.play().then(() => {
    if (current === attempt) setPlaying(!music.paused);
  }).catch(() => {
    if (current === attempt) setPlaying(false);
  }).finally(() => {
    if (current === attempt) pending = false;
  });
}

function activate(event) {
  if (!event.isTrusted || button.contains(event.target) || event.repeat) return;
  interacted = true;
  play();
}
button.addEventListener('click', () => {
  interacted = true;
  enabled = music.paused && !pending;
  try { localStorage.setItem(preference, enabled ? 'on' : 'off'); } catch {}
  if (enabled) play(); else pause();
});
music.addEventListener('playing', () => setPlaying(!music.paused));
music.addEventListener('pause', () => setPlaying(!music.paused));
music.addEventListener('error', () => setPlaying(false));
document.addEventListener('click', activate, true);
document.addEventListener('keydown', activate, true);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause(); else play();
});
window.addEventListener('pagehide', pause);
window.addEventListener('pageshow', play);
