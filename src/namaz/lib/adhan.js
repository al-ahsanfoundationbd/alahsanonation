// Adhan audio in the browser. Browsers only allow sound after the person has
// interacted with the page, so playAdhan() reports whether it actually started
// and the caller shows a "Play adhan" button when it did not.
export const DEFAULT_ADHAN_URL = "/namaz-adhan.mp3";
const SOUND_KEY = "namaz-adhan-sound-v1";

let audio = null;

export const adhanUrl = (platform) => platform?.adhan?.audio_url || DEFAULT_ADHAN_URL;
export const adhanEnabled = (platform) => platform?.adhan?.enabled !== false;

/** The person's own switch for playing the adhan in this browser (default on). */
export const adhanSoundOn = () => { try { return localStorage.getItem(SOUND_KEY) !== "off"; } catch { return true; } };
export const setAdhanSound = (on) => { try { localStorage.setItem(SOUND_KEY, on ? "on" : "off"); } catch { /* ignore */ } };

export async function playAdhan(url = DEFAULT_ADHAN_URL) {
  try {
    if (!audio || audio.dataset.src !== url) {
      audio?.pause();
      audio = new Audio(url);
      audio.dataset.src = url;
      audio.preload = "auto";
    }
    audio.currentTime = 0;
    await audio.play();
    return true;
  } catch {
    return false;
  }
}

export function stopAdhan() {
  if (audio) { audio.pause(); audio.currentTime = 0; }
}

export const adhanPlaying = () => Boolean(audio && !audio.paused);
