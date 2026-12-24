import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as vega from '../index.js';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const loader = vega.loader();

const host = '127.0.0.1';
const dir = '/datalib/';
const uri = 'data/flare.json';
const file = './test/' + uri;
const text = readFileSync(file, 'utf8');

let base, url, rel, userAgent;
const server = createServer((req, res) => {
  if (req.url === dir + uri) {
    userAgent = req.headers['user-agent'];
    res.setHeader('Content-Type', 'application/json');
    res.end(text);
  } else {
    res.writeHead(404);
    res.end();
  }
});

before(async () => {
  await once(server.listen(0, host), 'listening');
  const port = server.address().port;
  base = `http://${host}:${port}${dir}`;
  url = base + uri;
  rel = `//${host}:${port}${dir}${uri}`;
});

after(async () => {
  if (server.listening) {
    const closed = once(server, 'close');
    server.close();
    await closed;
  }
});

async function testSanitize(uri, options, result) {
  const sanitized = loader.sanitize(uri, options);
  if (result == null) {
    await assert.rejects(sanitized);
  } else {
    assert.strictEqual((await sanitized).href, result);
  }
}

test('loader should sanitize url', () => {
  return Promise.all([
    testSanitize('a.txt', {mode: 'file'}, 'a.txt'),
    testSanitize('a.txt', {mode: 'http', baseURL: 'hostname'}, 'hostname/a.txt'),
    testSanitize('a.txt', {mode: 'http', baseURL: 'hostname/'}, 'hostname/a.txt'),
    testSanitize('//h.com/a.txt', {}, 'http://h.com/a.txt'),
    testSanitize('//h.com/a.txt', {defaultProtocol: 'https'}, 'https://h.com/a.txt'),
    testSanitize(undefined, {}, null),
    testSanitize(null, {}, null),
    testSanitize('javascript:alert("hello")', {}, null)
  ]);
});

test('loader should resolve error for missing url', () => {
  return assert.rejects(loader.load(undefined));
});

test('loader should resolve error for empty url string', () => {
  return assert.rejects(loader.load(''));
});

test('loader should load from file path', async () => {
  const data = await loader.load(file, {file: true});
  assert.strictEqual(data + '', text);
});

test('loader should infer file load in node', async () => {
  const data = await loader.load(file);
  assert.strictEqual(data + '', text);
});

test('loader should load from file url', async () => {
  const data = await loader.load('file://' + file);
  assert.strictEqual(data + '', text);
});

test('loader should load from http url', async () => {
  const data = await loader.load(url);
  assert.strictEqual(data, text);
});

test('loader should load from http with headers', async () => {
  const data = await loader.load(url, {http: {headers: {'User-Agent': 'vega'}}});
  assert.strictEqual(data, text);
  assert.strictEqual(userAgent, 'vega');
});

test('loader should pass the response type to http', async () => {
  const fetch = globalThis.fetch;
  const bytes = new Uint8Array([1, 2, 3]);
  globalThis.fetch = async () => new Response(bytes);
  try {
    const data = await loader.load(url, {context: 'dataflow', response: 'arrayBuffer'});
    assert.ok(data instanceof ArrayBuffer);
    assert.deepStrictEqual(new Uint8Array(data), bytes);
  } finally {
    globalThis.fetch = fetch;
  }
});

test('loader should resolve error with invalid url', () => {
  return assert.rejects(loader.load(url + '.invalid'), {message: '404Not Found'});
});

test('loader should load from http base url + uri', async () => {
  const data = await loader.load(uri, {mode: 'http', baseURL: base});
  assert.strictEqual(data + '', text);
});

test('loader should load from relative protocol http url', async () => {
  const data = await loader.load(rel, {defaultProtocol: 'http'});
  assert.strictEqual(data + '', text);
});

test('loader should resolve error on failed request', () => {
  // Sending HTTPS to the HTTP fixture server causes a transport error.
  return assert.rejects(loader.load('https:' + rel), TypeError);
});

test('loader should load from relative protocol file url', async () => {
  const data = await loader.load('//' + file, {defaultProtocol: 'file'});
  assert.strictEqual(data + '', text);
});

test('loader should resolve error for invalid protocol', () => {
  return assert.rejects(loader.load('htsp://globalhost/invalid.dne'));
});
