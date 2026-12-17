import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseArgs } from '../runtime/lib/args.mjs';

test('parses boolean flags', () => {
  const { flags, positionals } = parseArgs(['--background', '--wait']);
  assert.equal(flags.background, true);
  assert.equal(flags.wait, true);
  assert.deepEqual(positionals, []);
});

test('parses value flags', () => {
  const { flags, positionals } = parseArgs(['--base', 'main', '--model', 'k2'], {
    valueFlags: ['base', 'model'],
  });
  assert.equal(flags.base, 'main');
  assert.equal(flags.model, 'k2');
  assert.deepEqual(positionals, []);
});

test('unknown flags are boolean and do not swallow positionals', () => {
  const { flags, positionals } = parseArgs(['--background', 'fix', 'the', 'bug'], {
    valueFlags: ['base'],
  });
  assert.equal(flags.background, true);
  assert.deepEqual(positionals, ['fix', 'the', 'bug']);
});

test('mixed flags and positionals', () => {
  const { flags, positionals } = parseArgs(['--resume', '--model', 'k2', 'apply', 'the', 'fix'], {
    valueFlags: ['model'],
  });
  assert.equal(flags.resume, true);
  assert.equal(flags.model, 'k2');
  assert.deepEqual(positionals, ['apply', 'the', 'fix']);
});

test('missing value for a value flag throws', () => {
  assert.throws(() => parseArgs(['--base'], { valueFlags: ['base'] }), /requires a value/);
  assert.throws(() => parseArgs(['--base', '--wait'], { valueFlags: ['base'] }), /requires a value/);
});

test('empty argv', () => {
  const { flags, positionals } = parseArgs([]);
  assert.deepEqual(flags, {});
  assert.deepEqual(positionals, []);
});

test('flagsFirst keeps --tokens in free text as positionals', () => {
  const { flags, positionals } = parseArgs(
    ['--background', 'fix', 'the', '--verbose', 'flag', 'handling'],
    { valueFlags: ['model'], flagsFirst: true },
  );
  assert.deepEqual(flags, { background: true });
  assert.deepEqual(positionals, ['fix', 'the', '--verbose', 'flag', 'handling']);
});

test('flagsFirst still parses leading value flags', () => {
  const { flags, positionals } = parseArgs(['--model', 'k2', 'apply', '--the-fix'], {
    valueFlags: ['model'],
    flagsFirst: true,
  });
  assert.equal(flags.model, 'k2');
  assert.deepEqual(positionals, ['apply', '--the-fix']);
});

test('flagsFirst treats flags after the first positional as text', () => {
  const { flags, positionals } = parseArgs(['check', 'auth', '--', '--background'], { flagsFirst: true });
  assert.deepEqual(flags, {});
  assert.deepEqual(positionals, ['check', 'auth', '--', '--background']);
});

test('mixed parsing ends at a separator even after a positional', () => {
  assert.deepEqual(parseArgs(['before', '--wait', '--', '--model', '--', 'after']), {
    flags: { wait: true },
    positionals: ['before', '--model', '--', 'after'],
  });
});

test('flagsFirst parses leading flag values and preserves every token after the separator', () => {
  const options = { valueFlags: ['base', 'model'], flagsFirst: true };
  assert.deepEqual(parseArgs(['--base', 'main', '--', '', '--', '--background', ' text '], options), {
    flags: { base: 'main' },
    positionals: ['', '--', '--background', ' text '],
  });
  assert.deepEqual(parseArgs(['--wait', '--'], options), { flags: { wait: true }, positionals: [] });
  assert.throws(() => parseArgs(['--base', '--', 'text'], options), /Flag --base requires a value/);
  assert.throws(() => parseArgs(['--model', '--', 'text'], options), /Flag --model requires a value/);
});
