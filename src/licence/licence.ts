import { Capacitor, registerPlugin } from '@capacitor/core';
import { AppError, type StringKey } from '../i18n';
import type { Facts } from './policy';

/** Country code + number, digits only. Same number as connect2soft.com. */
export const SUPPORT_PHONE = '917538865687';
/** The date of the privacy note on the sign-up screen. Change it together with the text. */
export const PRIVACY_VERSION = '2026-12-26';
/** The words of the cloud agree screen (cloudWhat, cloudNot, cloudWhen). Change it together with them. */
export const CLOUD_CONSENT_VERSION = '1';

export interface SignUpForm {
  phone: string; ownerName: string; shopName: string; shopType: string; address: string; town: string; pinCode: string;
  language: string; privacy: string;
}

/** android/app/src/main/java/com/connect2soft/billing/LicencePlugin.java */
interface LicencePlugin {
  begin(options: { hasBills: boolean }): Promise<Facts>;
  facts(): Promise<Facts>;
  billSaved(options: { limited: boolean }): Promise<Facts>;
  backedUp(): Promise<void>;
  signUp(options: { form: SignUpForm }): Promise<Facts>;
  activate(options: { code: string }): Promise<Facts>;
  check(options: { force: boolean }): Promise<Facts>;
  cloudCode(options: { consent: string }): Promise<{ code: string }>;
}
const Licence = registerPlugin<LicencePlugin>('Licence');

export const licenceSupported = () => Capacitor.getPlatform() === 'android';

const ERRORS: Record<string, StringKey> = {
  NO_INTERNET: 'errNeedInternet',
  BAD_CODE: 'errCloudCode',
  TOO_MANY_TRIES: 'errCloudTries',
  BAD_PHONE: 'errPhone',
  NO_PLACE: 'errNoPlace',
  NO_LICENCE: 'errNoLicence',
  OTHER_PHONE: 'errOtherPhone',
  KEY: 'errPhoneKey',
};
const ask = async <T>(action: Promise<T>): Promise<T> => {
  try {
    return await action;
  } catch (e) {
    throw new AppError(ERRORS[(e as { code?: string }).code ?? ''] ?? 'errCloud');
  }
};

export const licence = {
  begin: (hasBills: boolean) => Licence.begin({ hasBills }),
  facts: () => Licence.facts(),
  billSaved: (limited: boolean) => Licence.billSaved({ limited }),
  backedUp: () => Licence.backedUp(),
  signUp: (form: SignUpForm) => ask(Licence.signUp({ form })),
  activate: (code: string) => ask(Licence.activate({ code })),
  check: (force: boolean) => ask(Licence.check({ force })),
  cloudCode: async (lang: string) => (await ask(Licence.cloudCode({ consent: `${CLOUD_CONSENT_VERSION}-${lang}` }))).code,
};

export const supportLink = (text: string) => `https://wa.me/${SUPPORT_PHONE}?text=${encodeURIComponent(text)}`;
