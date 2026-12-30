import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const localesDir = fileURLToPath(
  new URL('../src/i18n/locales/', import.meta.url),
);
const locales = ['en'];

function flatten(value, prefix = '', keys = new Set()) {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === 'object' && !Array.isArray(child)) {
      flatten(child, path, keys);
    } else {
      keys.add(path);
    }
  }
  return keys;
}

function read(locale, namespace) {
  const file = join(localesDir, locale, `${namespace}.json`);
  return flatten(JSON.parse(readFileSync(file, 'utf8')));
}

const presentLocales = readdirSync(localesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
const unexpectedLocales = presentLocales.filter(
  (locale) => !locales.includes(locale),
);

if (unexpectedLocales.length > 0) {
  console.error(
    `i18n English-only failed: unexpected locale directories: ${unexpectedLocales.join(', ')}`,
  );
  process.exit(1);
}

const namespaces = readdirSync(join(localesDir, 'en'))
  .filter((file) => file.endsWith('.json'))
  .map((file) => file.replace(/\.json$/, ''))
  .sort();

for (const namespace of namespaces) {
  read('en', namespace);
}

console.log(
  `i18n English-only check passed (${namespaces.length} namespaces, no extra locale directories).`,
);
