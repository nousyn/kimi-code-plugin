import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const skillNames = ['adversarial-review', 'cancel', 'rescue', 'result', 'review', 'setup', 'status'];

test('both marketplaces install the same self-contained plugin root', () => {
  const portable = readJson('plugin.json');
  const claude = readJson('.claude-plugin/plugin.json');
  const claudeMarket = readJson('.claude-plugin/marketplace.json');
  const codexMarket = readJson('.agents/plugins/marketplace.json');
  assert.equal(portable.name, 'kimi-code');
  assert.equal(claude.name, portable.name);
  assert.equal(claude.version, portable.version);
  assert.equal(path.resolve(root, claudeMarket.plugins[0].source), root);
  assert.equal(codexMarket.plugins[0].source.source, 'local');
  assert.equal(path.resolve(root, codexMarket.plugins[0].source.path), root);
  assert.equal(codexMarket.plugins[0].name, portable.name);
  assert.equal(codexMarket.plugins[0].policy.installation, 'AVAILABLE');
  assert.ok(codexMarket.plugins[0].policy.authentication);
  assert.ok(codexMarket.plugins[0].category);
  assert.equal(claude.agents, undefined);
  assert.equal(fs.existsSync(path.join(root, 'harnesses/claude/agents/kimi-rescue.md')), false);
});

test('the seven shared skills preserve explicit-only invocation on both hosts', () => {
  const explicit = new Set(['review', 'adversarial-review', 'status', 'result', 'cancel']);
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills')).sort(), skillNames);
  for (const name of skillNames) {
    const dir = path.join(root, 'skills', name);
    const skill = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
    const header = skill.match(/^---\n([\s\S]*?)\n---/);
    assert.ok(header, `${name}: YAML frontmatter`);
    assert.match(header[1], new RegExp(`^name: ${name}$`, 'm'));
    assert.match(header[1], /^description: .+/m);
    assert.equal(/^disable-model-invocation: true$/m.test(header[1]), explicit.has(name), name);
    if (name === 'rescue') assert.doesNotMatch(header[1], /^context: fork$/m);
    const policy = fs.readFileSync(path.join(dir, 'agents/openai.yaml'), 'utf8');
    assert.match(policy, new RegExp(`allow_implicit_invocation: ${!explicit.has(name)}`), name);
  }
});

test('skill and harness Markdown references resolve inside the installed plugin', () => {
  function check(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) check(file);
      else if (entry.name.endsWith('.md')) {
        const text = fs.readFileSync(file, 'utf8');
        for (const [, link] of text.matchAll(/\]\(([^)]+)\)/g)) {
          if (/^https?:/.test(link) || link.startsWith('#')) continue;
          const target = path.resolve(path.dirname(file), link.split('#')[0]);
          assert.ok(target.startsWith(root + path.sep), `${file}: ${link} leaves the plugin`);
          assert.ok(fs.existsSync(target), `${file}: missing ${link}`);
        }
      }
    }
  }
  check(path.join(root, 'skills'));
  check(path.join(root, 'harnesses'));
});

function runtimeFixture(t) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'kimi-layout-test-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const installed = path.join(temp, 'installed plugin');
  const project = path.join(temp, 'target project');
  const bin = path.join(temp, 'bin');
  const callsFile = path.join(temp, 'kimi-calls.jsonl');
  fs.mkdirSync(installed);
  fs.mkdirSync(project);
  fs.mkdirSync(bin);
  fs.cpSync(path.join(root, 'runtime'), path.join(installed, 'runtime'), { recursive: true });
  fs.writeFileSync(path.join(bin, 'kimi'), `#!${process.execPath}
const args = process.argv.slice(2);
require('node:fs').appendFileSync(${JSON.stringify(callsFile)}, JSON.stringify(args) + '\\n');
if (args[0] === '--version') console.log('fake-kimi');
else if (args[0] === 'doctor') console.log('ok');
else {
  const invocation = JSON.stringify({ cwd: process.cwd(), args });
  console.log(args[2] === '--output-format' && args[3] === 'stream-json'
    ? JSON.stringify({ type: 'assistant', content: invocation })
    : invocation);
  console.error('To resume this session: kimi -r fixture-session');
}
`, { mode: 0o755 });
  const git = (...args) => {
    const result = spawnSync('git', args, { cwd: project, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  };
  git('init', '-q');
  // An untracked file is sufficient, including when the repository has no HEAD.
  fs.writeFileSync(path.join(project, 'change.txt'), 'review me\n');
  const script = path.join(installed, 'runtime/kimi-companion.mjs');
  const run = (...args) => spawnSync(process.execPath, [script, ...args], {
    cwd: project,
    env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}` },
    encoding: 'utf8',
    timeout: 10000,
  });
  const readJobs = () => JSON.parse(fs.readFileSync(path.join(project, '.kimi-plugin/jobs.json'), 'utf8')).jobs;
  const readCalls = () => fs.readFileSync(callsFile, 'utf8');
  return { git, installed, project, run, readJobs, readCalls };
}

function branchFixture(t) {
  const fixture = runtimeFixture(t);
  const { git, project } = fixture;
  git('add', 'change.txt');
  git('-c', 'user.email=fixture@example.invalid', '-c', 'user.name=Fixture', 'commit', '-qm', 'base');
  git('update-ref', 'refs/heads/main', 'HEAD');
  git('switch', '-qc', 'fixture-review');
  fs.appendFileSync(path.join(project, 'change.txt'), 'committed change\n');
  git('add', 'change.txt');
  git('-c', 'user.email=fixture@example.invalid', '-c', 'user.name=Fixture', 'commit', '-qm', 'change');
  fs.appendFileSync(path.join(project, 'change.txt'), 'working-tree change\n');
  return fixture;
}

function foregroundArgs(result) {
  assert.equal(result.status, 0, result.stderr);
  const { args } = JSON.parse(result.stdout);
  assert.equal(args[0], '-p');
  return args;
}

const body = " \tfirst line with 'single' and \"double\" quotes, \\ and `ticks`\n"
  + '  $() $& $1 {{SCHEMA}} {{FOCUS}} {{DIFF_COMMAND}} {{SCHEMA}} {{FOCUS}} {{DIFF_COMMAND}} \n\n';
const focusOf = (prompt) => prompt.match(/\n## Focus of this pass\n\n([\s\S]*)\n\n## Output format\n/)?.[1];
const schemaOf = (prompt) => prompt.match(/\n## Structured result \(required\)\n[\s\S]*?\n```json\n([\s\S]*?)\n```\n/)?.[1];
const schema = fs.readFileSync(path.join(root, 'runtime/schemas/review-output.schema.json'), 'utf8').trim();

test('relocated runtime finds its resources and keeps jobs in the target worktree', (t) => {
  const { run, readJobs, project, installed } = runtimeFixture(t);
  const review = run('review', '--wait', '--model', 'fixture-model');
  assert.equal(review.status, 0, review.stderr);
  const invocation = JSON.parse(review.stdout);
  assert.equal(fs.realpathSync(invocation.cwd), fs.realpathSync(project));
  assert.deepEqual(invocation.args.slice(2), ['-m', 'fixture-model']);
  assert.equal(invocation.args[0], '-p');
  assert.match(invocation.args[1], /git diff HEAD/);
  assert.equal(schemaOf(invocation.args[1]), schema);
  assert.equal(focusOf(invocation.args[1]), undefined);
  const recorded = readJobs();
  assert.equal(recorded.length, 1);
  const [job] = recorded;
  assert.equal(job.cmd, 'review');
  assert.equal(job.status, 'completed');
  assert.ok(job.outputFile.startsWith(fs.realpathSync(project) + path.sep));
  const result = run('result', job.id);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /fixture-model/);
  assert.equal(fs.existsSync(path.join(installed, '.kimi-plugin')), false);
});

test('adversarial review preserves the entire focus with or without a separator', (t) => {
  const { run } = branchFixture(t);
  for (const separator of [['--'], []]) {
    const [, prompt] = foregroundArgs(run('adversarial-review', '--wait', ...separator, body));
    assert.equal(focusOf(prompt), body);
  }
});

test('a review focus containing template markers does not replace the report schema', (t) => {
  const { run } = branchFixture(t);
  const focus = '检查 {{SCHEMA}} {{FOCUS}} {{DIFF_COMMAND}} {{SCHEMA}} 原文';
  const [, prompt] = foregroundArgs(run('adversarial-review', '--wait', '--base', 'main', '--', focus));
  assert.equal(schemaOf(prompt), schema);
  assert.equal(focusOf(prompt), focus);
  assert.match(prompt, /Run `git diff main\.\.\.HEAD`/);
});

test('rescue preserves the entire task with or without a separator', (t) => {
  const { run, readJobs } = runtimeFixture(t);
  foregroundArgs(run('rescue', '--wait', 'seed a historical session'));
  assert.equal(readJobs()[0].sessionId, 'fixture-session');
  for (const separator of [['--'], []]) {
    const args = foregroundArgs(run('rescue', '--wait', ...separator, body));
    assert.deepEqual(args, ['-p', body]);
  }
});

test('empty focus uses the default and empty rescue tasks never launch Kimi or create jobs', (t) => {
  const { run, readJobs, readCalls } = runtimeFixture(t);
  const emptyBodies = [[], ['--'], ['--', ''], ['--', ' \t\n']];
  for (const args of emptyBodies) {
    const [, prompt] = foregroundArgs(run('adversarial-review', '--wait', ...args));
    assert.equal(focusOf(prompt), '(no specific focus given — challenge everything)');
  }
  const before = readCalls();
  for (const args of emptyBodies) {
    const result = run('rescue', ...args);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /^Usage: rescue /);
  }
  assert.equal(readJobs().length, emptyBodies.length);
  assert.equal(readCalls(), before);
});

test('review commands keep legacy focus, literal flags and the working-tree scope', (t) => {
  const { run, readJobs, readCalls } = branchFixture(t);
  const cases = [
    [['检查重试'], '检查重试'],
    [['检查 ', '--', '--background'], '检查  -- --background'],
    ...['--base beats --scope', '--base', '--model', '--model=other', '--background'].map((text) => [
      ['--', text], text,
    ]),
    [['--', '--', '--background'], '-- --background'],
  ];
  for (const [input, focus] of cases) {
    const [, prompt, ...options] = foregroundArgs(run('adversarial-review', '--wait', ...input));
    assert.match(prompt, /Run `git diff HEAD`/);
    assert.equal(focusOf(prompt), focus);
    assert.equal(schemaOf(prompt), schema);
    assert.deepEqual(options, []);
  }
  const [, prompt, ...options] = foregroundArgs(run('review', '--wait', '--', '--base', 'other', '--background'));
  assert.match(prompt, /Run `git diff HEAD`/);
  assert.equal(focusOf(prompt), undefined);
  assert.equal(schemaOf(prompt), schema);
  assert.deepEqual(options, []);
  const before = readCalls();
  for (const [cmd, flag] of [['adversarial-review', '--base'], ['adversarial-review', '--model'], ['rescue', '--model']]) {
    const result = run(cmd, flag, '--', 'text');
    assert.equal(result.status, 1);
    assert.equal(result.stderr.trim(), `Error: Flag ${flag} requires a value`);
  }
  assert.equal(readCalls(), before);
  assert.equal(readJobs().length, cases.length + 1);
});

test('background review respects only controls before the separator and returns its own job ID', async (t) => {
  const { run, readJobs } = branchFixture(t);
  const focus = '--wait --base other --model ignored';
  const start = run('adversarial-review', '--background', '--base', 'main', '--model', 'selected', '--', focus);
  assert.equal(start.status, 0, start.stderr);
  const id = start.stdout.match(/^Job ID: (task-[a-z0-9]+-[a-z0-9]+)$/m)?.[1];
  assert.ok(id, start.stdout);
  const deadline = Date.now() + 5000;
  let status;
  do {
    status = run('status', '--', id);
    assert.equal(status.status, 0, status.stderr);
    if (readJobs().find((job) => job.id === id)?.status === 'completed') break;
    await delay(25);
  } while (Date.now() < deadline);
  const job = readJobs().find((job) => job.id === id);
  assert.equal(job?.status, 'completed', status.stdout);
  const result = run('result', '--', id);
  assert.equal(result.status, 0, result.stderr);
  const { type, content } = JSON.parse(fs.readFileSync(job.outputFile, 'utf8'));
  assert.equal(type, 'assistant');
  assert.equal(result.stdout.split('\n')[0], content);
  const [promptFlag, prompt, ...options] = JSON.parse(content).args;
  assert.equal(promptFlag, '-p');
  assert.match(prompt, /Run `git diff main\.\.\.HEAD`/);
  assert.equal(focusOf(prompt), focus);
  assert.equal(schemaOf(prompt), schema);
  assert.deepEqual(options, ['--output-format', 'stream-json', '-m', 'selected']);
});

test('rescue only uses session and model flags from the control arguments', (t) => {
  const { run, readJobs } = runtimeFixture(t);
  foregroundArgs(run('rescue', '--wait', 'seed a historical session'));
  assert.equal(readJobs()[0].sessionId, 'fixture-session');
  const literalResume = '--resume --background --model other';
  const literalFresh = '--fresh 检查参数';
  const cases = [
    [['--wait', '--', literalResume], ['-p', literalResume]],
    [['--wait', '修复', '--resume'], ['-p', '修复 --resume']],
    [['--resume', '--model', 'selected', '--', literalFresh], ['-p', literalFresh, '--session', 'fixture-session', '-m', 'selected']],
    [['--resume', '--fresh', '--model', 'selected', '--', literalResume], ['-p', literalResume, '-m', 'selected']],
  ];
  for (const [input, expected] of cases) {
    assert.deepEqual(foregroundArgs(run('rescue', ...input)), expected);
  }
});
