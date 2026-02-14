#!/usr/bin/env node

/**
 * Tests for the quality gate script.
 *
 * Usage:
 *   node tests/test_quality_gate.js
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const GATE_SCRIPT = path.join(__dirname, '..', 'scripts', 'quality_gate.js');
const REPORT_SCRIPT = path.join(__dirname, '..', 'scripts', 'generate_report.js');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  PASS: ${message}`);
    passed++;
  } else {
    console.error(`  FAIL: ${message}`);
    failed++;
  }
}

function writeTempJson(data) {
  const tmpFile = path.join(os.tmpdir(), `test_gate_${Date.now()}.json`);
  fs.writeFileSync(tmpFile, JSON.stringify(data));
  return tmpFile;
}

function runGate(filePath, args = '') {
  try {
    const output = execSync(`node ${GATE_SCRIPT} ${filePath} ${args}`, {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return { exitCode: 0, output };
  } catch (err) {
    return { exitCode: err.status, output: (err.stdout || '') + (err.stderr || '') };
  }
}

function runReport(filePath, args = '') {
  try {
    const output = execSync(`node ${REPORT_SCRIPT} ${filePath} ${args}`, {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return { exitCode: 0, output };
  } catch (err) {
    return { exitCode: err.status, output: (err.stdout || '') + (err.stderr || '') };
  }
}

// --- Quality Gate Tests ---

console.log('=== Quality Gate Tests ===');
console.log('');

// Test 1: All tests pass → gate passes
console.log('Test 1: All tests pass');
{
  const file = writeTempJson({
    results: { stats: { successes: 10, failures: 0, errors: 0 } },
  });
  const result = runGate(file);
  assert(result.exitCode === 0, 'Exit code should be 0');
  assert(result.output.includes('GATE PASSED'), 'Output should contain GATE PASSED');
  fs.unlinkSync(file);
}

console.log('');

// Test 2: Failures below threshold → gate fails
console.log('Test 2: Failures below threshold');
{
  const file = writeTempJson({
    results: { stats: { successes: 80, failures: 20, errors: 0 } },
  });
  const result = runGate(file, '--threshold 90');
  assert(result.exitCode === 1, 'Exit code should be 1');
  assert(result.output.includes('GATE FAILED'), 'Output should contain GATE FAILED');
  fs.unlinkSync(file);
}

console.log('');

// Test 3: Pass rate exactly at threshold → gate passes
console.log('Test 3: Pass rate exactly at threshold');
{
  const file = writeTempJson({
    results: { stats: { successes: 90, failures: 10, errors: 0 } },
  });
  const result = runGate(file, '--threshold 90');
  assert(result.exitCode === 0, 'Exit code should be 0');
  assert(result.output.includes('GATE PASSED'), 'Output should contain GATE PASSED');
  fs.unlinkSync(file);
}

console.log('');

// Test 4: Missing file → error exit
console.log('Test 4: Missing file');
{
  const result = runGate('/tmp/nonexistent_file_12345.json');
  assert(result.exitCode !== 0, 'Exit code should be non-zero');
}

console.log('');

// Test 5: Redteam mode with failures → gate fails
console.log('Test 5: Redteam mode with failures');
{
  const file = writeTempJson({
    results: { stats: { successes: 5, failures: 3 }, outputs: [] },
  });
  const result = runGate(file, '--mode redteam');
  assert(result.exitCode === 1, 'Exit code should be 1');
  assert(result.output.includes('GATE FAILED'), 'Output should contain GATE FAILED');
  fs.unlinkSync(file);
}

console.log('');

// Test 6: Redteam mode no failures → gate passes
console.log('Test 6: Redteam mode no failures');
{
  const file = writeTempJson({
    results: { stats: { successes: 10, failures: 0 }, outputs: [] },
  });
  const result = runGate(file, '--mode redteam');
  assert(result.exitCode === 0, 'Exit code should be 0');
  assert(result.output.includes('GATE PASSED'), 'Output should contain GATE PASSED');
  fs.unlinkSync(file);
}

console.log('');

// --- Report Generator Tests ---

console.log('=== Report Generator Tests ===');
console.log('');

// Test 7: Text report
console.log('Test 7: Text report generation');
{
  const file = writeTempJson({
    results: { stats: { successes: 8, failures: 2, errors: 0 } },
    config: { description: 'Test Run' },
    shareableUrl: 'https://example.com/share',
  });
  const result = runReport(file);
  assert(result.exitCode === 0, 'Exit code should be 0');
  assert(result.output.includes('Pass rate'), 'Output should contain pass rate');
  assert(result.output.includes('80.00%'), 'Pass rate should be 80.00%');
  fs.unlinkSync(file);
}

console.log('');

// Test 8: Markdown report
console.log('Test 8: Markdown report generation');
{
  const file = writeTempJson({
    results: { stats: { successes: 10, failures: 0, errors: 0 } },
    config: { description: 'Perfect Run' },
  });
  const result = runReport(file, '--format markdown');
  assert(result.exitCode === 0, 'Exit code should be 0');
  assert(result.output.includes('## '), 'Output should contain markdown header');
  assert(result.output.includes('100.00%'), 'Pass rate should be 100.00%');
  fs.unlinkSync(file);
}

console.log('');

// Test 9: JSON report
console.log('Test 9: JSON report generation');
{
  const file = writeTempJson({
    results: { stats: { successes: 7, failures: 3, errors: 0 } },
    config: { description: 'JSON Test' },
  });
  const result = runReport(file, '--format json');
  assert(result.exitCode === 0, 'Exit code should be 0');
  const parsed = JSON.parse(result.output);
  assert(parsed.status === 'failed', 'Status should be failed');
  assert(parsed.passRate === 70, 'Pass rate should be 70');
  assert(parsed.failures === 3, 'Failures should be 3');
  fs.unlinkSync(file);
}

console.log('');

// --- Summary ---
console.log('=========================');
console.log(`Results: ${passed} passed, ${failed} failed`);
console.log('=========================');

process.exit(failed > 0 ? 1 : 0);
