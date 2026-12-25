import { Capacitor } from '@capacitor/core';
import { Database } from './database';
import { Repository } from './repository';

export async function openRepository(): Promise<Repository> {
  const driver = Capacitor.isNativePlatform()
    ? await (await import('./nativeDriver')).openNativeDriver()
    : await (await import('./browserDriver')).openBrowserDriver();
  return new Repository(new Database(driver));
}
