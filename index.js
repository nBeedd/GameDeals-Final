const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const { randomUUID } = require('node:crypto');
const dotenv = require('dotenv');
dotenv.config({ quiet: true });

const app = express();
const port = process.env.PORT || 3000;
app.use(express.json({ limit: '4kb' }));
app.use(express.static(__dirname + '/public'));

// Each page can be opened directly or refreshed.
app.get(['/about', '/help', '/search', '/game', '/wishlist'], (req, res) => {
  res.sendFile('public/index.html', { root: __dirname });
});

function validId(value) {
  return ['number', 'string'].includes(typeof value) && /^[1-9]\d{0,8}$/.test(String(value));
}

async function cheapShark(path, params = {}) {
  const url = new URL('https://www.cheapshark.com/api/1.0/' + path);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    headers: { 'User-Agent': 'GameDeals-Practice/1.0 (PC deal finder; Node.js)' },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) {
    const error = new Error('CheapShark returned ' + response.status);
    error.status = response.status === 429 ? 429 : 502;
    throw error;
  }
  return response.json();
}

app.get('/api/stores', async (req, res) => {
  const stores = await cheapShark('stores');
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(stores.map(store => ({
    id: store.storeID,
    name: store.storeName,
    active: Boolean(Number(store.isActive)),
    icon: 'https://www.cheapshark.com' + store.images.logo
  })));
});

// A game can have several stores in the same result. Keep the best offer for each.
app.get('/api/deals', async (req, res) => {
  const { store, max, sort = 'popular', page = '0' } = req.query;
  const sorts = { popular: 'ReviewCount', savings: 'Savings', price: 'Price', rating: 'DealRating' };
  if (!Object.hasOwn(sorts, sort) || !/^\d{1,3}$/.test(page) ||
      (store && !validId(store)) || (max && !['5','10','15','20','30','40'].includes(max))) {
    return res.status(400).json({ message: 'Check your store, price and sort options.' });
  }
  const params = { onSale: 1, pageSize: 60, pageNumber: page, sortBy: sorts[sort] };
  if (sort === 'popular') params.desc = 1;
  if (store) params.storeID = store;
  if (max) params.upperPrice = max;

  const offers = await cheapShark('deals', params);
  const games = new Map();
  for (const deal of offers) {
    const current = games.get(deal.gameID);
    if (!current || Number(deal.salePrice) < Number(current.price)) {
      games.set(deal.gameID, {
        id: deal.gameID, title: deal.title, thumb: deal.thumb, steamAppID: deal.steamAppID,
        storeID: deal.storeID, dealID: deal.dealID, price: deal.salePrice,
        retailPrice: deal.normalPrice, savings: deal.savings
      });
    }
  }
  res.set('Cache-Control', 'public, max-age=120');
  res.json({ games: [...games.values()], hasMore: offers.length === params.pageSize });
});

// A single batch refreshes multiple saved games or search results.
async function currentPrices(ids) {
  if (!ids.length) return [];
  const data = await cheapShark('games', { ids: ids.join(',') });
  const games = [];
  for (const id of ids) {
    const game = data[id];
    if (!game?.info) continue;
    const best = game.deals.sort((a, b) => Number(a.price) - Number(b.price))[0];
    games.push({ id, ...game.info, ...best });
  }
  return games;
}

app.get('/api/games', async (req, res) => {
  const title = req.query.title;
  if (typeof title !== 'string' || !title.trim() || title.length > 100) {
    return res.status(400).json({ message: 'Enter a game title up to 100 characters.' });
  }
  const matches = await cheapShark('games', { title: title.trim(), limit: 20 });
  const games = await currentPrices(matches.map(game => game.gameID));
  res.json(games);
});

app.get('/api/games/:id', async (req, res) => {
  const { id } = req.params;
  if (!validId(id)) return res.status(400).json({ message: 'Invalid game ID.' });
  const game = await cheapShark('games', { id });
  if (!game?.info) return res.status(404).json({ message: 'Game not found.' });
  game.deals.sort((a, b) => Number(a.price) - Number(b.price));
  res.json({ id, ...game.info, lowest: game.cheapestPriceEver, deals: game.deals });
});

// The browser holds only a random cookie. Supabase holds the actual wishlist.
// Use a publishable key so the database also enforces the row access policy.
app.use('/api/wishlist', (req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  const { SUPABASE_URL, SUPABASE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(503).json({ message: 'Wishlist setup is incomplete. Check the Supabase settings.' });
  }

  const cookie = req.headers.cookie?.match(/(?:^|;\s*)gd_list=([a-f0-9-]{36})(?:;|$)/);
  const visitor = cookie ? cookie[1] : randomUUID();
  if (!cookie) {
    res.cookie('gd_list', visitor, {
      httpOnly: true, secure: Boolean(process.env.VERCEL) || req.secure,
      sameSite: 'lax', maxAge: 365 * 24 * 60 * 60 * 1000
    });
  }
  req.visitor = visitor;
  req.db = createClient(SUPABASE_URL, SUPABASE_KEY, {
    global: { headers: { 'x-wishlist-id': visitor } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  next();
});

app.get('/api/wishlist', async (req, res) => {
  const { data, error } = await req.db.from('gamedeals_wishlist')
    .select('game_id, title, price_at_save, saved_at')
    .eq('visitor_id', req.visitor).order('saved_at', { ascending: false });
  if (error) throw error;
  const items = data.map(row => ({
    id: String(row.game_id), title: row.title, savedPrice: row.price_at_save, savedAt: row.saved_at
  }));
  if (req.query.refresh !== '1' || !items.length) return res.json(items);

  const refreshed = [];
  for (let i = 0; i < items.length; i += 20) {
    const ids = items.slice(i, i + 20).map(item => item.id);
    refreshed.push(...await currentPrices(ids));
  }
  const prices = new Map(refreshed.map(game => [game.id, game]));
  res.json(items.map(item => ({ ...item, ...prices.get(item.id) })));
});

app.post('/api/wishlist', async (req, res) => {
  const id = req.body?.id;
  if (!validId(id)) return res.status(400).json({ message: 'Choose a valid game.' });
  // Look up the title and price instead of trusting values submitted by a browser.
  const game = await cheapShark('games', { id });
  if (!game?.info) return res.status(404).json({ message: 'Game not found.' });
  const prices = game.deals.map(deal => Number(deal.price));
  const { error } = await req.db.from('gamedeals_wishlist').insert({
    visitor_id: req.visitor, game_id: Number(id), title: game.info.title,
    price_at_save: prices.length ? Math.min(...prices) : null
  });
  if (error && error.code !== '23505') throw error;
  res.status(error ? 200 : 201).json({ id: String(id), title: game.info.title });
});

app.delete('/api/wishlist/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ message: 'Invalid game ID.' });
  const { error } = await req.db.from('gamedeals_wishlist').delete()
    .eq('visitor_id', req.visitor).eq('game_id', req.params.id);
  if (error) throw error;
  res.status(204).end();
});

app.use('/api', (req, res) => res.status(404).json({ message: 'Unknown API route.' }));
app.use((error, req, res, next) => {
  if (error.status === 400 || error.status === 413) {
    return res.status(error.status).json({ message: 'Please send a small, valid JSON request.' });
  }
  console.error('Request failed:', req.path, error.code || error.name);
  if (error.status === 429) {
    return res.status(429).json({ message: 'CheapShark is busy. Please try again in a few minutes.' });
  }
  const reason = req.path.startsWith('/api/wishlist') ? 'your wishlist' : 'game prices';
  res.status(502).json({ message: 'Could not load ' + reason + '. Please try again.' });
});

if (require.main === module) {
  app.listen(port, () => console.log('GameDeals is running on port ' + port));
}
module.exports = app;
