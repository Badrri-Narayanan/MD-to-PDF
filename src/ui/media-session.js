import { encodeWav } from '../lib/wav.js';

/**
 * Lock-screen and media-key controls while reading aloud. Speech synthesis alone doesn't make
 * a page the active media session, so a silent audio loop plays alongside it.
 */
export function initMediaSession({ reader, getTitle, getSection }) {
  const session = navigator.mediaSession;
  if (!session || !reader) return;
  const silence = new Audio(URL.createObjectURL(new Blob([encodeWav(new Float32Array(8000), 8000)], { type: 'audio/wav' })));
  silence.loop = true;

  const handlers = {
    play: () => reader.toggle(),
    pause: () => reader.toggle(),
    stop: () => reader.stop(),
    previoustrack: () => reader.skip(-1),
    nexttrack: () => reader.skip(1),
  };
  for (const [action, handler] of Object.entries(handlers)) {
    try {
      session.setActionHandler(action, handler);
    } catch {
      // Not every browser supports every action
    }
  }

  return {
    update({ state }) {
      session.playbackState = state === 'playing' ? 'playing' : state === 'paused' ? 'paused' : 'none';
      if (state === 'idle') {
        silence.pause();
        return;
      }
      if (state === 'playing' && silence.paused) silence.play().catch(() => {});
      if (state === 'paused') silence.pause();
      const title = getTitle();
      const section = getSection();
      if (session.metadata?.title !== title || session.metadata?.album !== section) {
        session.metadata = new MediaMetadata({ title, artist: 'Read aloud', album: section || '' });
      }
    },
  };
}
