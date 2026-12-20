import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import type { Language } from '@mm/shared';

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

type Namespace = (typeof NAMESPACES)[number];

const modules = import.meta.glob<{ default: Record<string, unknown> }>(
  './locales/*/*.json',
);

const loaded = new Set<string>();

export async function loadNamespacesFor(
  language: string,
  namespaces: readonly string[],
): Promise<void> {
  await Promise.all(
    namespaces.map(async (namespace) => {
      const key = `${language}/${namespace}`;
      if (loaded.has(key)) {
        return;
      }

      const load = modules[`./locales/${language}/${namespace}.json`];
      if (!load) {
        return;
      }

      const bundle = await load();
      i18n.addResourceBundle(language, namespace, bundle.default, true, true);
      loaded.add(key);
    }),
  );
}

export async function loadNamespaces(
  namespaces: readonly Namespace[],
): Promise<void> {
  await Promise.all(
    (['en', 'hu'] as const).map((language) =>
      loadNamespacesFor(language, namespaces),
    ),
  );
}

export async function initI18n(): Promise<void> {
  await i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
      fallbackLng: 'en',
      fallbackNS: 'common',
      supportedLngs: ['en', 'hu'],
      defaultNS: 'common',
      ns: ['common'],
      resources: {},
      interpolation: { escapeValue: false },
      detection: {
        order: ['localStorage', 'navigator'],
        caches: ['localStorage'],
      },
    });

  await loadNamespaces(['common']);

  i18n.on('languageChanged', (next) => {
    document.documentElement.lang = next;
  });

  const language: Language = i18n.language.startsWith('hu') ? 'hu' : 'en';
  await i18n.changeLanguage(language);
  document.documentElement.lang = language;
}

export async function changeLanguage(language: Language): Promise<void> {
  await loadNamespaces(NAMESPACES);
  await i18n.changeLanguage(language);
}
