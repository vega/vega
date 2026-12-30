import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {parse} from 'yaml';

const workflow = name => parse(readFileSync(new URL(`../.github/workflows/${name}.yml`, import.meta.url), 'utf8'));
const deploy = workflow('docs-preview-deploy');
const editor = workflow('editor-preview-deploy');
const AsyncFunction = Object.getPrototypeOf(async function() {}).constructor;

function script(step) {
  return new AsyncFunction('github', 'core', 'context', step.with.script);
}

const select = script(deploy.jobs.deploy.steps.find(step => step.id === 'pr'));
const pr = {
  number: 4629,
  state: 'open',
  base: {ref: 'main'},
  head: {repo: {id: 99}, ref: 'docs/heading-links-2760', sha: 'current'},
  labels: [{name: 'docs-preview'}]
};
const run = {
  head_repository: {id: 99, owner: {login: 'contributor'}},
  head_branch: pr.head.ref,
  head_sha: pr.head.sha,
  pull_requests: []
};

async function selection(prs, source = run) {
  const outputs = {};
  const github = {
    rest: {pulls: {list: 'pulls.list'}},
    paginate: async (method, options) => {
      assert.equal(method, 'pulls.list');
      assert.equal(options.head, `${source.head_repository.owner.login}:${source.head_branch}`);
      return prs;
    }
  };
  await select(github, {setOutput: (key, value) => { outputs[key] = value; }}, {
    repo: {owner: 'vega', repo: 'vega'}, payload: {workflow_run: source}
  });
  return outputs;
}

test('publishes the matching fork or same-repository PR without workflow_run PR metadata', async () => {
  assert.deepEqual(await selection([pr]), {number: 4629, publish: 'true'});
  const sameRepo = {...pr, head: {...pr.head, repo: {id: 1}}};
  const sameRun = {...run, head_repository: {id: 1, owner: {login: 'vega'}}};
  assert.deepEqual(await selection([sameRepo], sameRun), {number: 4629, publish: 'true'});
});

test('ignores closed, unlabelled, retargeted, stale, and unrelated PRs', async () => {
  for (const candidate of [
    {...pr, state: 'closed'},
    {...pr, labels: [{name: 'preview'}]},
    {...pr, base: {ref: 'other'}},
    {...pr, head: {...pr.head, sha: 'newer'}},
    {...pr, head: {...pr.head, ref: 'other'}},
    {...pr, head: {...pr.head, repo: {id: 100}}},
    {...pr, head: {...pr.head, repo: null}}
  ]) {
    assert.deepEqual(await selection([candidate]), {});
  }
  assert.deepEqual(await selection([]), {});
});

test('rejects incomplete or executable artifacts before publishing', t => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'vega-docs-preview-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  const root = path.join(cwd, 'preview-dist');
  mkdirSync(path.join(root, 'vega'), {recursive: true});
  writeFileSync(path.join(root, 'index.html'), 'editor');
  const validate = () => spawnSync('bash', ['-e'], {
    cwd, input: deploy.jobs.deploy.steps.find(step => step.name === 'Check static output').run,
    encoding: 'utf8'
  });
  assert.notEqual(validate().status, 0);
  writeFileSync(path.join(root, 'vega/index.html'), 'docs');
  assert.equal(validate().status, 0);
  for (const name of ['_worker.js', '_routes.json']) {
    writeFileSync(path.join(root, name), 'executable fixture');
    assert.notEqual(validate().status, 0);
    rmSync(path.join(root, name));
  }
  mkdirSync(path.join(root, 'functions'));
  assert.notEqual(validate().status, 0);
  rmSync(path.join(root, 'functions'), {recursive: true});
  symlinkSync('index.html', path.join(root, 'linked-page'));
  assert.notEqual(validate().status, 0);
});

test('editor and docs publishers serialize uploads and the editor defers to docs-preview', async () => {
  assert.deepEqual(editor.jobs.deploy.concurrency, deploy.jobs.deploy.concurrency);
  const check = script(editor.jobs.deploy.steps.find(step => step.id === 'pr'));
  async function selection(labels) {
    const outputs = {};
    await check({rest: {pulls: {list: async () => ({data: [{...pr, labels}]})}}}, {
      notice: () => {}, info: () => {}, setOutput: (key, value) => { outputs[key] = value; }
    }, {repo: {owner: 'vega', repo: 'vega'}, payload: {workflow_run: run}});
    return outputs;
  }
  assert.deepEqual(await selection([{name: 'preview'}]), {number: 4629});
  assert.deepEqual(await selection([{name: 'preview'}, {name: 'docs-preview'}]), {});
});
