import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

export const NAMESPACES = [
  'common',
  'landing',
  'home',
  'transactions',
  'import',
  'plan',
  'goals',
  'settings',
  'auth',
  'onboarding',
] as const;

const modules = import.meta.glob<{ default: Record<string, unknown> }>(
  './locales/en/*.json',
);

const loaded = new Set<string>();

export async function loadNamespaces(
  namespaces: readonly string[],
): Promise<void> {
  await Promise.all(
    namespaces.map(async (namespace) => {
      if (loaded.has(namespace)) {
        return;
      }

      const load = modules[`./locales/en/${namespace}.json`];
      if (!load) {
        throw new Error(`Missing English i18n namespace: ${namespace}`);
      }

      const bundle = await load();
      i18n.addResourceBundle('en', namespace, bundle.default, true, true);
      loaded.add(namespace);
    }),
  );
}

export async function initI18n(): Promise<void> {
  await i18n.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    supportedLngs: ['en'],
    defaultNS: 'common',
    ns: ['common'],
    resources: {},
    interpolation: { escapeValue: false },
  });

  await loadNamespaces(['common']);
  document.documentElement.lang = 'en';
}
