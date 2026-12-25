import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

const handlers: (() => void)[] = [];

/** The most recently opened sheet handles the Android back button first. */
export function pushBackHandler(handler: () => void): () => void {
  handlers.push(handler);
  return () => {
    handlers.splice(handlers.lastIndexOf(handler), 1);
  };
}

/** `goHome` returns false when already on the first screen, in which case the app is minimised. */
export function listenForBack(goHome: () => boolean): () => void {
  if (Capacitor.getPlatform() !== 'android') return () => undefined;
  const listener = App.addListener('backButton', () => {
    const top = handlers[handlers.length - 1];
    if (top) top();
    else if (!goHome()) void App.minimizeApp();
  });
  return () => void listener.then((l) => l.remove());
}
