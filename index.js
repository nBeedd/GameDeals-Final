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

