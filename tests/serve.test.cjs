const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');

const {createServer, resolveRequest} = require('../scripts/serve.cjs');

function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-serve-'));
  fs.mkdirSync(path.join(root, 'sub'));
  fs.writeFileSync(path.join(root, 'index.html'), '<p>home</p>');
  fs.writeFileSync(path.join(root, 'sub', 'index.html'), '<p>sub</p>');
  fs.writeFileSync(path.join(root, 'lib.js'), 'var a = 1;');
  fs.writeFileSync(path.join(path.dirname(root), path.basename(root) + '-secret.txt'), 'secret');
  return root;
}

function request(port, method, url) {
  return new Promise((resolve, reject) => {
    const req = http.request({host: '127.0.0.1', port, method, path: url}, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString()}));
    });
    req.on('error', reject);
    req.end();
  });
}

async function withServer(fn) {
  const root = makeRoot();
  const server = createServer(root);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    await fn(server.address().port, root);
  } finally {
    await new Promise((r) => server.close(r));
    fs.rmSync(root, {recursive: true, force: true});
    fs.rmSync(root + '-secret.txt', {force: true});
  }
}

test('every response is served with Cache-Control: no-store, and files change on the next request', async () => {
  await withServer(async (port, root) => {
    const first = await request(port, 'GET', '/lib.js');
    assert.equal(first.status, 200);
    assert.equal(first.headers['cache-control'], 'no-store');
    assert.match(first.headers['content-type'], /javascript/);
    assert.equal(first.body, 'var a = 1;');
    fs.writeFileSync(path.join(root, 'lib.js'), 'var a = 2;');
    assert.equal((await request(port, 'GET', '/lib.js')).body, 'var a = 2;', 'no stale copy is kept by the server');
    assert.equal((await request(port, 'GET', '/missing.js')).headers['cache-control'], 'no-store', '404s are not cached either');
  });
});

test('a directory serves its index.html, a missing file is a 404, HEAD has no body, other methods are refused', async () => {
  await withServer(async (port) => {
    assert.equal((await request(port, 'GET', '/')).body, '<p>home</p>');
    assert.equal((await request(port, 'GET', '/sub/')).body, '<p>sub</p>');
    assert.equal((await request(port, 'GET', '/nope')).status, 404);
    const head = await request(port, 'HEAD', '/lib.js');
    assert.equal(head.status, 200);
    assert.equal(head.body, '');
    assert.equal(head.headers['content-length'], '10');
    assert.equal((await request(port, 'POST', '/lib.js')).status, 405);
  });
});

test('paths that escape the served directory are rejected, whether plain, encoded or with a null byte', async () => {
  const root = path.resolve(os.tmpdir(), 'ls-serve-root');
  assert.equal(resolveRequest(root, '/../etc/passwd'), path.resolve(root, 'etc', 'passwd'), 'normalisation keeps it inside the root');
  assert.equal(resolveRequest(root, '/%2e%2e/%2e%2e/secret'), path.resolve(root, 'secret'));
  assert.equal(resolveRequest(root, '/a%00b'), null);
  assert.equal(resolveRequest(root, '/%E0%A4%A'), null, 'malformed escapes are rejected');
  await withServer(async (port, realRoot) => {
    const sibling = path.basename(realRoot) + '-secret.txt';
    for (const url of ['/../' + sibling, '/%2e%2e/' + sibling, '/sub/../../' + sibling]) {
      const res = await request(port, 'GET', url);
      assert.notEqual(res.body, 'secret', `${url} must not reach a file outside the root`);
    }
  });
});
