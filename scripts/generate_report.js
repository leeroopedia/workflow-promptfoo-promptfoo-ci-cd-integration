#!/usr/bin/env node

/**
 * Report Generator
 *
 * Reads Promptfoo JSON output and generates a formatted summary suitable for
 * PR comments, Slack notifications, or terminal output.
 *
 * Usage:
 *   node scripts/generate_report.js results.json
 *   node scripts/generate_report.js results.json --format markdown
 *   node scripts/generate_report.js results.json --format json
 */

const fs = require('fs');
const path = require('path');

// --- Argument Parsing ---

function parseArgs(argv) {
  const args = {
    resultsFile: null,
    format: 'text',  // 'text', 'markdown', 'json'
  };

  const positional = [];
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--format' && argv[i + 1]) {
      args.format = argv[++i];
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
Report Generator - Promptfoo CI/CD Integration

Usage:
  node scripts/generate_report.js <results-file> [options]

Arguments:
  results-file         Path to Promptfoo JSON output (e.g., results.json)

Options:
  --format <fmt>       Output format: text, markdown, json (default: text)
  -h, --help           Show this help message

Examples:
  node scripts/generate_report.js results.json
  node scripts/generate_report.js results.json --format markdown > comment.md
  node scripts/generate_report.js results.json --format json
`);
}

// --- Report Generation ---

function extractMetrics(results) {
  const stats = results.results?.stats || {};
  const successes = stats.successes || 0;
  const failures = stats.failures || 0;
  const errors = stats.errors || 0;
  const total = successes + failures + errors;
  const passRate = total > 0 ? ((successes / total) * 100).toFixed(2) : '0.00';

  return {
    total,
    successes,
    failures,
    errors,
    passRate,
    shareableUrl: results.shareableUrl || null,
    evalId: results.evalId || null,
    description: results.config?.description || 'Promptfoo Evaluation',
  };
}

function generateTextReport(metrics) {
  const lines = [
    `=== ${metrics.description} ===`,
    '',
    `Total tests:  ${metrics.total}`,
    `Passed:       ${metrics.successes}`,
    `Failed:       ${metrics.failures}`,
    `Errors:       ${metrics.errors}`,
    `Pass rate:    ${metrics.passRate}%`,
  ];

  if (metrics.shareableUrl) {
    lines.push('', `Results: ${metrics.shareableUrl}`);
  }

  return lines.join('\n');
}

function generateMarkdownReport(metrics) {
  const status = metrics.failures > 0 || metrics.errors > 0 ? 'Failed' : 'Passed';
  const icon = status === 'Passed' ? ':white_check_mark:' : ':x:';

  const lines = [
    `## ${icon} Promptfoo Eval Results`,
    '',
    `**${metrics.description}**`,
    '',
    '| Metric | Value |',
    '|--------|-------|',
    `| Total tests | ${metrics.total} |`,
    `| Passed | ${metrics.successes} |`,
    `| Failed | ${metrics.failures} |`,
    `| Errors | ${metrics.errors} |`,
    `| Pass rate | ${metrics.passRate}% |`,
    `| Status | **${status}** |`,
  ];

  if (metrics.shareableUrl) {
    lines.push('', `[View detailed results](${metrics.shareableUrl})`);
  }

  return lines.join('\n');
}

function generateJsonReport(metrics) {
  return JSON.stringify(
    {
      status: metrics.failures > 0 || metrics.errors > 0 ? 'failed' : 'passed',
      total: metrics.total,
      successes: metrics.successes,
      failures: metrics.failures,
      errors: metrics.errors,
      passRate: parseFloat(metrics.passRate),
      shareableUrl: metrics.shareableUrl,
      evalId: metrics.evalId,
    },
    null,
    2
  );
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

  const metrics = extractMetrics(results);

  let output;
  switch (args.format) {
    case 'markdown':
    case 'md':
      output = generateMarkdownReport(metrics);
      break;
    case 'json':
      output = generateJsonReport(metrics);
      break;
    default:
      output = generateTextReport(metrics);
  }

  console.log(output);
}

main();
