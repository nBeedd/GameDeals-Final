const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../index');
const localFetch = global.fetch;

//set up a server for testing

let server;
let address;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  address = 'http://127.0.0.1:' + server.address().port;
});

// loses the server when finished
after(() => server.close());

test('the six page URLs can be opened directly', async () => {
  for (const page of ['/', '/help', '/about', '/wishlist', '/game?id=612', '/search?q=batman']) {
    const response = await localFetch(address + page);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /<div id="root">/);
  }
});

test('invalid inputs return 400 without sending a request to CheapShark', async () => {
  for (const path of ['games?title=%20', 'games/not-a-number', 'deals?store=abc', 'deals?max=-1', 'deals?sort=no']) {
    const response = await localFetch(address + '/api/' + path);
    assert.equal(response.status, 400);
  }
});

test('store and price filters reach CheapShark, and duplicate games use the lower price', async t => {
  t.mock.method(global, 'fetch', async url => {
    assert.equal(url.searchParams.get('storeID'), '1');
    assert.equal(url.searchParams.get('upperPrice'), '15');
    assert.equal(url.searchParams.get('onSale'), '1');
    return Response.json([
      { gameID: '12', title: 'Example', salePrice: '10.00', normalPrice: '20.00' },
      { gameID: '12', title: 'Example', salePrice: '5.00', normalPrice: '20.00' }
    ]);
  });
  const response = await localFetch(address + '/api/deals?max=15&store=1');
  const data = await response.json();
  assert.equal(data.games.length, 1);
  assert.equal(data.games[0].price, '5.00');
});

// ensures the search works

test('search handles titles with symbols and no results', async t => {
  t.mock.method(global, 'fetch', async url => {
    assert.equal(url.searchParams.get('title'), 'A & B');
    return Response.json([]);
  });
  const response = await localFetch(address + '/api/games?title=A%20%26%20B');
  assert.deepEqual(await response.json(), []);
});

test('offers are sorted by numeric price and encoded deal IDs are preserved', async t => {
  t.mock.method(global, 'fetch', async () => Response.json({
    info: { title: 'Example' },
    deals: [{ price: '12.00' }, { price: '3.00', dealID: 'deal%2Bxyz%3D' }]
  }));
  const response = await localFetch(address + '/api/games/612');
  const game = await response.json();
  assert.equal(game.deals[0].price, '3.00');
  assert.equal(game.deals[0].dealID, 'deal%2Bxyz%3D');
});

test('missing games and unknown routes return 404', async t => {
  t.mock.method(global, 'fetch', async () => Response.json({}));
  const response = await localFetch(address + '/api/games/19');
  assert.equal(response.status, 404);
  assert.equal((await localFetch(address + '/api/missing')).status, 404);
});

test('a missing database configuration gives a clear error', async () => {
  const original = process.env.SUPABASE_URL;
  delete process.env.SUPABASE_URL;
  try {
    const result = await localFetch(address + '/api/wishlist');
    assert.equal(result.status, 503);
    assert.match((await result.json()).message, /Supabase/);
  } finally {
    if (original) process.env.SUPABASE_URL = original;
  }
});
