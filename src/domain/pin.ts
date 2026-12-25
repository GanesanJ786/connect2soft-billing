import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

export const MAX_TRIES = 5;
export const LOCK_SECONDS = 60;

export const isValidPin = (pin: string): boolean => /^\d{4,6}$/.test(pin);

export const newSalt = (): string => bytesToHex(crypto.getRandomValues(new Uint8Array(16)));

/**
 * Keeps staff out of owner screens. A short PIN cannot resist someone who copies
 * the database off a rooted phone, so it is never put in a backup file.
 * Plain JS because crypto.subtle is missing on non-HTTPS pages.
 */
export const hashSecret = (secret: string, salt: string): string =>
  bytesToHex(pbkdf2(sha256, secret, salt, { c: 10_000, dkLen: 32 }));
