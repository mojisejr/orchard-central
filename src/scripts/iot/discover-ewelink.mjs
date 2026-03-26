import { spawnSync } from 'node:child_process';

const labScript = '/Users/non/dev/opilot/ψ/lab/ewelink-test/discover.mjs';

console.log('🔁 Project wrapper: delegating Step 2 discovery to Lab script');
console.log(`📄 Script: ${labScript}`);

const result = spawnSync('node', [labScript], {
  stdio: 'inherit',
});

if (result.error) {
  console.error('❌ Failed to run lab discovery script:', result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);
