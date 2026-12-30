import tape from 'tape';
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

function testSanitize(t, uri, options, result) {
  if (result != null) {
    return loader.sanitize(uri, options)
      .then(opt => { t.equal(opt.href, result); })
      .catch(e => { t.fail(e); });
  } else {
    return loader.sanitize(uri, options)
      .then(() => { t.fail(); })
      .catch(() => { t.pass('fails appropriately'); });
  }
}

tape('loader should sanitize url', t => {
  Promise.all([
      testSanitize(t, 'a.txt', {mode: 'file'}, 'a.txt'),
      testSanitize(t, 'a.txt', {mode: 'http', baseURL: 'hostname'}, 'hostname/a.txt'),
      testSanitize(t, 'a.txt', {mode: 'http', baseURL: 'hostname/'}, 'hostname/a.txt'),
      testSanitize(t, '//h.com/a.txt', {}, 'http://h.com/a.txt'),
      testSanitize(t, '//h.com/a.txt', {defaultProtocol: 'https'}, 'https://h.com/a.txt'),
      testSanitize(t, undefined, {}, null),
      testSanitize(t, null, {}, null),
      testSanitize(t, 'javascript:alert("hello")', {}, null),
      testSanitize(t, 'file://foo:bar', {mode: 'file'}, './foo:bar'),
      testSanitize(t, 'file://f	oo:bar', {context: 'href'}, './f	oo:bar'),
      testSanitize(t, 'file://f\roo:bar', {mode: 'file'}, './f\roo:bar'),
      testSanitize(t, 'file://f\noo:bar', {mode: 'file'}, './f\noo:bar'),
      testSanitize(t, 'file://', {mode: 'file'}, ''),
      testSanitize(t, 'file://tel:5551234', {context: 'href'}, 'tel:5551234'),
      testSanitize(t, '//foo:bar', {defaultProtocol: 'file'}, './foo:bar'),
      testSanitize(t, 'file://q:note', {mode: 'file'}, './q:note'),
      testSanitize(t, 'file:///abs/path/a.txt', {}, '/abs/path/a.txt'),
      testSanitize(t, 'file://a.txt', {}, 'a.txt'),
      testSanitize(t, 'file://my data file.json', {}, 'my data file.json'),
      testSanitize(t, 'file://C:/win/a.txt', {}, 'C:/win/a.txt'),
      testSanitize(t, 'file://c:/win/a.txt', {}, 'c:/win/a.txt'),
      testSanitize(t, 'file://C:\\win\\a.txt', {}, 'C:\\win\\a.txt'),
      testSanitize(t, '//server/share/a.txt', {defaultProtocol: 'file'}, 'server/share/a.txt'),
      testSanitize(t, 'file://localhost/abs/a.txt', {}, 'localhost/abs/a.txt')
    ])
    .then(() => { t.end(); })
    .catch(() => { t.end(); });
});

tape('loader should resolve error for missing url', t => {
  loader.load(undefined)
    .then(() => { t.fail(); t.end(); })
    .catch(() => { t.pass('fails appropriately'); t.end(); });
});

tape('loader should resolve error for empty url string', t => {
  loader.load('')
    .then(() => { t.fail(); t.end(); })
    .catch(() => { t.pass('fails appropriately'); t.end(); });
});

tape('loader should load from file path', t => {
  loader.load(file, {file: true})
    .then(data => {
      t.equal(data+'', text);
      t.end();
    })
    .catch(e => { t.fail(e); t.end(); });
});

tape('loader should infer file load in node', t => {
  loader.load(file)
    .then(data => {
      t.equal(data+'', text);
      t.end();
    })
    .catch(e => { t.fail(e); t.end(); });
});

tape('loader should load from file url', t => {
  loader.load('file://' + file)
    .then(data => {
      t.equal(data+'', text);
      t.end();
    })
    .catch(e => { t.fail(e); t.end(); });
});

tape('start the HTTP fixture server', async t => {
  try {
    await once(server.listen(0, host), 'listening');
    const port = server.address().port;
    base = `http://${host}:${port}${dir}`;
    url = base + uri;
    rel = `//${host}:${port}${dir}${uri}`;
  } catch (e) {
    t.fail(e);
  } finally {
    t.end();
  }
});

tape('loader should load from http url', t => {
  loader.load(url)
    .then(data => {
      t.equal(data, text);
      t.end();
    })
    .catch(e => { t.fail(e); t.end(); });
});

tape('loader should load from http with headers', t => {
  loader.load(url, {http: {headers: {'User-Agent': 'vega'}}})
    .then(data => {
      t.equal(data, text);
      t.equal(userAgent, 'vega');
      t.end();
    })
    .catch(e => { t.fail(e); t.end(); });
});

tape('loader should pass the response type to http', async t => {
  const fetch = globalThis.fetch;
  const bytes = new Uint8Array([1, 2, 3]);
  globalThis.fetch = async () => new Response(bytes);
  try {
    const data = await loader.load(url, {context: 'dataflow', response: 'arrayBuffer'});
    t.ok(data instanceof ArrayBuffer);
    t.deepEqual(new Uint8Array(data), bytes);
  } catch (e) {
    t.fail(e);
  } finally {
    globalThis.fetch = fetch;
    t.end();
  }
});

tape('loader should resolve error with invalid url', t => {
  loader.load(url + '.invalid')
    .then(() => { t.fail('expected a 404 rejection'); t.end(); })
    .catch(e => { t.equal(e.message, '404Not Found'); t.end(); });
});

tape('loader should load from http base url + uri', t => {
  loader.load(uri, {mode: 'http', baseURL: base})
    .then(data => {
      t.equal(data+'', text);
      t.end();
    })
    .catch(e => { t.fail(e); t.end(); });
});

tape('loader should load from relative protocol http url', t => {
  loader.load(rel, {defaultProtocol: 'http'})
    .then(data => {
      t.equal(data+'', text);
      t.end();
    })
    .catch(e => { t.fail(e); t.end(); });
});

tape('loader should resolve error on failed request', t => {
  // Sending HTTPS to the HTTP fixture server causes a transport error.
  loader.load('https:' + rel)
    .then(() => { t.fail(); t.end(); })
    .catch(e => { t.ok(e instanceof TypeError, 'fetch rejects the request'); t.end(); });
});

tape('stop the HTTP fixture server', t => {
  server.close(e => {
    t.error(e);
    t.end();
  });
});

tape('loader should load from relative protocol file url', t => {
  loader.load('//'+file, {defaultProtocol: 'file'})
    .then(data => {
      t.equal(data+'', text);
      t.end();
    })
    .catch(e => { t.fail(e); t.end(); });
});

tape('loader should resolve error for invalid protocol', t => {
  loader.load('htsp://globalhost/invalid.dne')
    .then(() => { t.fail(); t.end(); })
    .catch(() => { t.pass('fails appropriately'); t.end(); });
});
