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
