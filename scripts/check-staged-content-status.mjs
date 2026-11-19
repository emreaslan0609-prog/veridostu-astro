import { execFileSync } from 'node:child_process';
import YAML from 'yaml';

const staged = execFileSync(
  'git',
  [
    'diff',
    '--cached',
    '--name-only',
    '--diff-filter=ACMR',
    '-z',
    '--',
    'src/content/scenarios/*/_shared.yml',
    'src/content/tools/*/_shared.yml',
  ],
  { encoding: 'utf8' },
)
  .split('\0')
  .filter(Boolean);

const candidates = staged.filter((path) => {
  const source = execFileSync('git', ['show', `:${path}`], { encoding: 'utf8' });
  return YAML.parse(source)?.workflow?.status === 'candidate';
});

if (candidates.length) {
  process.stderr.write('Candidate content cannot be committed. Approve and publish these records first:\n');
  for (const path of candidates) process.stderr.write(`  - ${path}\n`);
  process.exitCode = 1;
}
