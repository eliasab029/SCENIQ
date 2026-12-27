import { Linking, Platform } from 'react-native';

import { spotifySearchUrl } from './types';

/** Spotify's own app link for a search – opens the app directly, without a browser window. */
export function spotifyAppSearchUrl(song: { title: string; artist: string }): string {
  return `spotify:search:${encodeURIComponent(`${song.title} ${song.artist}`)}`;
}

function isMobileBrowser(): boolean {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; touch support gives it away.
  return /iPhone|iPad|iPod|Android/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * Opens the song search in Spotify.
 *
 * On phones we hand over straight to the Spotify app (spotify: link). The usual https link would
 * open a browser window on top of the installed web app first (on iPhone a white page that
 * stays open when you come back). If the app doesn't open within ~2.5 s (not installed),
 * we fall back to the Spotify website.
 */
export function openSpotify(song: { title: string; artist: string }) {
  const webUrl = spotifySearchUrl(song);
  const appUrl = spotifyAppSearchUrl(song);

  if (Platform.OS !== 'web') {
    Linking.openURL(appUrl).catch(() => Linking.openURL(webUrl).catch(() => {}));
    return;
  }
  if (!isMobileBrowser()) {
    window.open(webUrl, '_blank', 'noopener');
    return;
  }

  let left = false;
  const markLeft = () => {
    // hidden = Spotify opened; blur = iOS asks "Open in Spotify?" – either way, don't fall back.
    if (document.visibilityState === 'hidden' || !document.hasFocus()) left = true;
  };
  const cleanup = () => {
    document.removeEventListener('visibilitychange', markLeft);
    window.removeEventListener('pagehide', markLeft);
    window.removeEventListener('blur', markLeft);
  };
  document.addEventListener('visibilitychange', markLeft);
  window.addEventListener('pagehide', markLeft);
  window.addEventListener('blur', markLeft);

  window.location.href = appUrl;

  setTimeout(() => {
    cleanup();
    if (!left && document.visibilityState === 'visible') window.open(webUrl, '_blank', 'noopener');
  }, 2500);
}
