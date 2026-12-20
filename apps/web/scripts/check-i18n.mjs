import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const localesDir = fileURLToPath(
  new URL('../src/i18n/locales/', import.meta.url),
);
const locales = ['en', 'hu'];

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

const namespaces = readdirSync(join(localesDir, 'en'))
  .filter((file) => file.endsWith('.json'))
  .map((file) => file.replace(/\.json$/, ''))
  .sort();

let failed = false;

for (const namespace of namespaces) {
  const reference = read('en', namespace);
  for (const locale of locales) {
    const keys = read(locale, namespace);
    const missing = [...reference].filter((key) => !keys.has(key));
    const extra = [...keys].filter((key) => !reference.has(key));

    if (missing.length > 0 || extra.length > 0) {
      failed = true;
      console.error(`i18n mismatch: ${locale}/${namespace}`);
      for (const key of missing) {
        console.error(`  missing: ${key}`);
      }
      for (const key of extra) {
        console.error(`  extra:   ${key}`);
      }
    }
  }
}

if (failed) {
  process.exit(1);
}

console.log(
  `i18n keys match across ${locales.join(', ')} (${namespaces.length} namespaces).`,
);
