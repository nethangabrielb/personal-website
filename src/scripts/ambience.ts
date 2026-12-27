import { compose } from "@/scripts/ambience-score";

const preference = "ambience";
let stop: (() => void) | undefined;
let wanted = false;
try { wanted = localStorage.getItem(preference) === "on"; } catch { /* Off unless asked. */ }

const toggles = () => document.querySelectorAll<HTMLButtonElement>("[data-ambience]");

function sync() {
  toggles().forEach((button) => {
    button.hidden = !window.AudioContext;
    button.setAttribute("aria-pressed", String(Boolean(stop)));
  });
}

function play() {
  try {
    const audio = new AudioContext();
    const volume = audio.createGain();
    volume.gain.setValueAtTime(0, audio.currentTime);
    volume.gain.linearRampToValueAtTime(1, audio.currentTime + 3);
    volume.connect(audio.destination);
    const write = compose(audio, volume);
    write(audio.currentTime + 4);
    // The clock stands still while suspended, so the music waits with the tab.
    const writer = window.setInterval(() => write(audio.currentTime + 4), 1000);
    const follow = () => void (document.hidden ? audio.suspend() : audio.resume()).catch(() => {});
    document.addEventListener("visibilitychange", follow);
    void audio.resume().catch(() => {});

    stop = () => {
      stop = undefined;
      window.clearInterval(writer);
      document.removeEventListener("visibilitychange", follow);
      volume.gain.cancelScheduledValues(audio.currentTime);
      volume.gain.setTargetAtTime(0, audio.currentTime, .25);
      window.setTimeout(() => void audio.close().catch(() => {}), 1500);
    };
  } catch {
    // Music is decorative. Leave the switch off if the browser refuses.
    stop = undefined;
  }
}

function onToggle(event: Event) {
  return event.target instanceof Element && event.target.closest("[data-ambience]");
}

// This module outlives page transitions, so the music continues between pages.
document.addEventListener("click", (event) => {
  if (onToggle(event)) {
    if (stop) stop(); else play();
    wanted = Boolean(stop);
    try { localStorage.setItem(preference, wanted ? "on" : "off"); } catch { /* Storage is optional. */ }
  } else if (wanted && !stop) {
    // After a reload, browsers allow sound only once the visitor interacts.
    play();
  } else return;
  sync();
});
document.addEventListener("keydown", (event) => {
  if (!wanted || stop || onToggle(event)) return;
  play();
  sync();
});
document.addEventListener("astro:page-load", sync);
