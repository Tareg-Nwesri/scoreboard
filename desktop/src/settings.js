// The app's own small settings file (port, sign-in secret, last version), next to the data.
import fs from 'node:fs';
import path from 'node:path';

export function openSettings(dir) {
  const file = path.join(dir, 'app-settings.json');
  let values = {};
  try {
    values = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    // First run, or a damaged file: start from the defaults.
  }
  return {
    get: (key) => values[key],
    set(changes) {
      values = { ...values, ...changes };
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(values, null, 2));
      fs.renameSync(`${file}.tmp`, file);
    },
  };
}
