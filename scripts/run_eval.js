#!/usr/bin/env node

/**
 * Evaluation Runner
 *
 * Convenience wrapper that runs a Promptfoo evaluation and then applies the
 * quality gate in a single step. Useful for local development and simple CI
 * setups that don't need separate pipeline stages.
 *
 * Usage:
 *   node scripts/run_eval.js
 *   node scripts/run_eval.js --config config/promptfooconfig.yaml
 *   node scripts/run_eval.js --config config/promptfooconfig.yaml --threshold 95
 */

const { execSync } = require('child_process');
const path = require('path');

// --- Argument Parsing ---

function parseArgs(argv) {
  const args = {
    config: 'config/promptfooconfig.yaml',
    output: 'results.json',
    threshold: 90,
    noCache: true,
    share: false,
    maxConcurrency: null,
  };

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if ((arg === '--config' || arg === '-c') && argv[i + 1]) {
      args.config = argv[++i];
    } else if ((arg === '--output' || arg === '-o') && argv[i + 1]) {
      args.output = argv[++i];
    } else if (arg === '--threshold' && argv[i + 1]) {
      args.threshold = parseFloat(argv[++i]);
    } else if (arg === '--cache') {
      args.noCache = false;
    } else if (arg === '--share') {
      args.share = true;
    } else if ((arg === '--max-concurrency' || arg === '-j') && argv[i + 1]) {
      args.maxConcurrency = parseInt(argv[++i], 10);
    } else if (arg === '--help' || arg === '-h') {
      printUsage();
      process.exit(0);
    }
  }

  return args;
}

function printUsage() {
  console.log(`
Evaluation Runner - Promptfoo CI/CD Integration

Runs a Promptfoo evaluation and applies the quality gate in one step.

Usage:
  node scripts/run_eval.js [options]

Options:
  -c, --config <path>         Config file (default: config/promptfooconfig.yaml)
  -o, --output <path>         Output file (default: results.json)
  --threshold <pct>           Pass rate threshold (default: 90)
  --cache                     Enable cache (default: disabled for CI)
  --share                     Generate shareable URL
  -j, --max-concurrency <n>   Max concurrent API calls
  -h, --help                  Show this help message

Examples:
  node scripts/run_eval.js
  node scripts/run_eval.js --config config/examples/minimal.yaml --threshold 100
  node scripts/run_eval.js --share --max-concurrency 2
`);
}

// --- Main ---

function main() {
  const args = parseArgs(process.argv);

  // Build the eval command
  const parts = [
    'npx', 'promptfoo@latest', 'eval',
    '-c', args.config,
    '-o', args.output,
  ];

  if (args.noCache) {
    parts.push('--no-cache');
  }
  if (args.share) {
    parts.push('--share');
  }
  if (args.maxConcurrency) {
    parts.push('-j', String(args.maxConcurrency));
  }

  const evalCmd = parts.join(' ');
  console.log(`Running: ${evalCmd}`);
  console.log('');

  try {
    execSync(evalCmd, { stdio: 'inherit' });
  } catch (err) {
    console.error('Evaluation command failed.');
    process.exit(1);
  }

  // Run quality gate
  const gateCmd = `node ${path.join(__dirname, 'quality_gate.js')} ${args.output} --threshold ${args.threshold}`;
  console.log('');
  console.log(`Running quality gate: ${gateCmd}`);
  console.log('');

  try {
    execSync(gateCmd, { stdio: 'inherit' });
  } catch (err) {
    process.exit(1);
  }
}

main();
