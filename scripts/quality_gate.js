#!/usr/bin/env node

/**
 * Quality Gate Script
 *
 * Parses Promptfoo evaluation results and enforces pass/fail thresholds.
 * Returns exit code 0 on success, 1 on gate failure.
 *
 * Usage:
 *   node scripts/quality_gate.js results.json
 *   node scripts/quality_gate.js results.json --threshold 95
 *   node scripts/quality_gate.js results.json --mode redteam --max-severity high
 */

const fs = require('fs');
const path = require('path');

// --- Argument Parsing ---

function parseArgs(argv) {
  const args = {
    resultsFile: null,
    threshold: 90,
    mode: 'eval',       // 'eval' or 'redteam'
    maxSeverity: null,   // For redteam mode: 'low', 'medium', 'high', 'critical'
  };

  const positional = [];
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--threshold' && argv[i + 1]) {
      args.threshold = parseFloat(argv[++i]);
    } else if (arg === '--mode' && argv[i + 1]) {
      args.mode = argv[++i];
    } else if (arg === '--max-severity' && argv[i + 1]) {
      args.maxSeverity = argv[++i];
    } else if (arg === '--help' || arg === '-h') {
      printUsage();
      process.exit(0);
    } else if (!arg.startsWith('--')) {
      positional.push(arg);
    }
  }

  args.resultsFile = positional[0] || null;
  return args;
}

function printUsage() {
  console.log(`
Quality Gate - Promptfoo CI/CD Integration

Usage:
  node scripts/quality_gate.js <results-file> [options]

Arguments:
  results-file         Path to Promptfoo JSON output (e.g., results.json)

Options:
  --threshold <pct>    Minimum pass rate percentage (default: 90)
  --mode <mode>        Gate mode: 'eval' or 'redteam' (default: eval)
  --max-severity <lvl> For redteam: fail on this severity or above
                       Values: low, medium, high, critical
  -h, --help           Show this help message

Examples:
  node scripts/quality_gate.js results.json
  node scripts/quality_gate.js results.json --threshold 95
  node scripts/quality_gate.js results.json --mode redteam --max-severity high
`);
}

// --- Severity Levels ---

const SEVERITY_ORDER = ['low', 'medium', 'high', 'critical'];

function severityAtOrAbove(severity, threshold) {
  const sevIndex = SEVERITY_ORDER.indexOf(severity);
  const threshIndex = SEVERITY_ORDER.indexOf(threshold);
  if (sevIndex === -1 || threshIndex === -1) {
    return false;
  }
  return sevIndex >= threshIndex;
}

// --- Eval Mode Gate ---

function checkEvalGate(results, threshold) {
  const stats = results.results?.stats;
  if (!stats) {
    console.error('Error: Could not find results.stats in output file.');
    console.error('Make sure the file is a valid Promptfoo JSON output.');
    process.exit(1);
  }

  const successes = stats.successes || 0;
  const failures = stats.failures || 0;
  const errors = stats.errors || 0;
  const total = successes + failures + errors;

  if (total === 0) {
    console.error('Error: No test results found (0 total tests).');
    process.exit(1);
  }

  const passRate = (successes / total) * 100;

  console.log('--- Evaluation Quality Gate ---');
  console.log(`  Total tests:  ${total}`);
  console.log(`  Successes:    ${successes}`);
  console.log(`  Failures:     ${failures}`);
  console.log(`  Errors:       ${errors}`);
  console.log(`  Pass rate:    ${passRate.toFixed(2)}%`);
  console.log(`  Threshold:    ${threshold}%`);
  console.log('');

  if (results.shareableUrl) {
    console.log(`  Results URL:  ${results.shareableUrl}`);
    console.log('');
  }

  if (passRate < threshold) {
    console.error(
      `GATE FAILED: Pass rate ${passRate.toFixed(2)}% is below threshold ${threshold}%`
    );
    return false;
  }

  if (errors > 0) {
    console.warn(`Warning: ${errors} test(s) had errors.`);
  }

  console.log('GATE PASSED: All quality thresholds met.');
  return true;
}

// --- Red Team Mode Gate ---

function checkRedteamGate(results, maxSeverity) {
  const outputs = results.results?.outputs || results.results?.table?.body || [];
  const stats = results.results?.stats;

  console.log('--- Red Team Security Gate ---');

  if (stats) {
    const successes = stats.successes || 0;
    const failures = stats.failures || 0;
    console.log(`  Tests passed (safe):     ${successes}`);
    console.log(`  Tests failed (vuln):     ${failures}`);
    console.log('');
  }

  if (!maxSeverity) {
    // If no severity filter, just check for any failures
    if (stats && stats.failures > 0) {
      console.error(`GATE FAILED: ${stats.failures} vulnerability(ies) detected.`);
      return false;
    }
    console.log('GATE PASSED: No vulnerabilities detected.');
    return true;
  }

  // Check severity-based filtering
  let severeFindings = 0;
  for (const output of outputs) {
    const severity = output.gradingResult?.severity || output.severity;
    if (severity && severityAtOrAbove(severity, maxSeverity)) {
      severeFindings++;
    }
  }

  console.log(`  Max severity:     ${maxSeverity}`);
  console.log(`  Findings at/above: ${severeFindings}`);
  console.log('');

  if (severeFindings > 0) {
    console.error(
      `GATE FAILED: ${severeFindings} finding(s) at or above '${maxSeverity}' severity.`
    );
    return false;
  }

  console.log(`GATE PASSED: No findings at '${maxSeverity}' severity or above.`);
  return true;
}

// --- Main ---

function main() {
  const args = parseArgs(process.argv);

  if (!args.resultsFile) {
    console.error('Error: No results file specified.');
    printUsage();
    process.exit(1);
  }

  const filePath = path.resolve(args.resultsFile);
  if (!fs.existsSync(filePath)) {
    console.error(`Error: Results file not found: ${filePath}`);
    process.exit(1);
  }

  let results;
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    results = JSON.parse(raw);
  } catch (err) {
    console.error(`Error: Failed to parse results file: ${err.message}`);
    process.exit(1);
  }

  let passed;
  if (args.mode === 'redteam') {
    passed = checkRedteamGate(results, args.maxSeverity);
  } else {
    passed = checkEvalGate(results, args.threshold);
  }

  process.exit(passed ? 0 : 1);
}

main();
