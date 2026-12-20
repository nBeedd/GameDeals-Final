// Integration smoke test for a running local or public GameDeals deployment.
const assert = require('node:assert/strict');
const base = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');

// helper function of API requests

async function test() {
  const headers = { 'Content-Type': 'application/json' };
  async function request(path, method = 'GET', cookie = '', data) {
    const response = await fetch(base + '/api/' + path, {
      method, headers: { ...headers, cookie }, body: JSON.stringify(data),
      signal: AbortSignal.timeout(30000)
    });
    const body = response.status === 204 ? null : await response.json();
    assert.ok(response.ok, path + ' ' + response.status + ' ' + (body?.message || ''));
    return { body, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }

  
// test the feauture
  
  const [stores, games, search, details] = await Promise.all([
    request('stores'), request('deals'), request('games?title=batman'), request('games/612')
  ]);
  assert.ok(stores.body.length && games.body.games.length);
  assert.ok(search.body.some(game => game.id === '612'));
  assert.match(details.body.title, /Batman/i);
  assert.ok(details.body.deals.length);
  console.log('Passed: stores, deals, Batman search, LEGO Batman comparison.');

  // test wishlist functionanlity

  
  const a = await request('wishlist');
  const b = await request('wishlist');
  assert.ok(a.cookie && b.cookie && a.cookie !== b.cookie);
  assert.deepEqual(a.body, []);
  try {
    await request('wishlist', 'POST', a.cookie, { id: '612' });
    await request('wishlist', 'POST', a.cookie, { id: '612' });
    assert.deepEqual((await request('wishlist', 'GET', b.cookie)).body, []);
    await request('wishlist/612', 'DELETE', b.cookie);
    const list = await request('wishlist?refresh=1', 'GET', a.cookie);
    assert.equal(list.body.length, 1);
    assert.equal(list.body[0].id, '612');
    assert.ok(list.body[0].price && list.body[0].savedAt);
    console.log('Passed: saving, duplicate handling, refreshed price and two isolated lists.');
  } finally {
    await request('wishlist/612', 'DELETE', a.cookie);
  }
  assert.deepEqual((await request('wishlist', 'GET', a.cookie)).body, []);
  console.log('Passed: removal. Temporary list is empty.');
}
test().catch(error => { console.error(error.message); process.exitCode = 1; });
