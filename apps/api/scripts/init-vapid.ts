import { readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';

import webPush from 'web-push';

const path = '.env';
const contents = readFileSync(path, 'utf8');
const names = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'] as const;
const lines = contents.split(/\r?\n/);
const values = names.map((name) => {
  const matches = lines.filter((line) => new RegExp(`^\\s*${name}\\s*=`).test(line));
  if (matches.length > 1) throw new Error(`Duplicate ${name} in .env`);

  return (
    matches[0]
      ?.replace(/^[^=]*=/, '')
      .trim()
      .replace(/^(['"])\1$/, '') ?? ''
  );
});

if (values.every(Boolean)) {
  console.log('VAPID keys already exist; keeping them unchanged.');
} else if (values.some(Boolean)) {
  throw new Error('Only one VAPID key is configured; restore the matching pair before continuing.');
} else {
  const keys = webPush.generateVAPIDKeys();
  const replacements: Record<string, string> = {
    VAPID_PUBLIC_KEY: keys.publicKey,
    VAPID_PRIVATE_KEY: keys.privateKey,
  };
  const updated = lines.filter(
    (line) => !names.some((name) => new RegExp(`^\\s*${name}\\s*=`).test(line)),
  );
  while (updated.at(-1) === '') updated.pop();
  updated.push(...names.map((name) => `${name}=${replacements[name]}`), '');
  const temporary = `.env.vapid-${process.pid}.tmp`;
  writeFileSync(temporary, updated.join('\n'), { mode: 0o600, flag: 'wx' });
  try {
    renameSync(temporary, path);
  } catch (error) {
    unlinkSync(temporary);
    throw error;
  }
  console.log('Generated VAPID keys in .env. Set VAPID_SUBJECT to a contact mailto: or HTTPS URL.');
}
