import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { Gamepad2, Heart, Search, X } from 'lucide-react';
import '@fontsource-variable/inter';
import { Browse, GameCards } from './Browse';
import { Game, About, Help } from './Pages';
import { request, Site, Status } from './Shared';

// Get the current page and search query from the URL
const page = window.location.pathname;
const params = new URLSearchParams(window.location.search);
const query = params.get('q')?.trim() || '';
// Set the browser tab title for each page
const titles = {
  '/': 'PC game deals', '/search': 'Search', '/game': 'Compare prices',
  '/wishlist': 'Wishlist', '/about': 'About', '/help': 'Help'
};
document.title = titles[page] + ' | GameDeals';

// Navigation bar and wishlist count
function Header({ count }) {
  return <header>
    <nav className="wrap" aria-label="Main navigation">
      <a href="/" className="logo"><Gamepad2 size={36} strokeWidth={2.3}/><span>Game<b>Deals</b></span></a>
      <div className="links">
        {['/', '/about', '/help'].map(path =>
          <a key={path} href={path} aria-current={page === path ? 'page' : undefined}>
            {path === '/' ? 'Home' : titles[path]}
          </a>
        )}
      </div>
      <a className="wishlist-link" href="/wishlist" aria-current={page === '/wishlist' ? 'page' : undefined}>
        <Heart size={18}/> Wishlist <span>{count}</span>
      </a>
    </nav>
  </header>;
}
// Search bar for finding games
function SearchBanner() {
  const [value, setValue] = useState(query);
  return <section className="hero">
    <div className="wrap">
      <h1>Find the best <span>PC game deals</span></h1>
      <p>Compare prices across stores and save games to your wishlist.</p>
      <form action="/search" role="search" onSubmit={e => {
        if (!value.trim()) e.preventDefault();
      }}>
        <Search size={22}/>
        <input type="search" name="q" aria-label="Game title" placeholder="Search for a game..."
          value={value} onChange={e => setValue(e.target.value)} maxLength="100" required pattern=".*\S.*"/>
        <button className="primary">Search</button>
      </form>
    </div>
  </section>;
}
// Show saved games or an empty wishlist message
function Wishlist({ games, loading, error }) {
  return <section className="wrap section wishlist">
    <h1><Heart/> My wishlist</h1>
    <p>Saved for this browser. Prices refresh each time you open this page.</p>
    {loading || error ? <Status error={error}/> :
      games.length ? <GameCards games={games}/> :
        <div className="empty">
          <Heart size={38}/><h2>Your wishlist is empty</h2>
          <p>Tap the heart on a game to save it here.</p>
          <a className="primary" href="/">Browse deals</a>
        </div>}
  </section>;
}
// Main app component
function App() {
  const [stores, setStores] = useState([]);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
// Load store names and saved games when the page opens
  useEffect(() => {
    if (!['/about', '/help'].includes(page)) {
      request('/api/stores').then(setStores).catch(() => setNotice('Could not load store names.'));
    }
// Only refresh prices when opening the wishlist
    const refresh = page === '/wishlist' ? '?refresh=1' : '';
    request('/api/wishlist' + refresh)
      .then(setSaved)
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

// Hide notifications after a few seconds
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3200);
    return () => clearTimeout(timer);
  }, [notice]);

	// Add or remove a game when the heart is clicked
  async function toggleSave(game) {
  // Prevent multiple saves while a request is running
    if (error) return setNotice(error);
    if (saving || loading) return;
    setSaving(game.id);
    try {
      if (saved.some(item => item.id === game.id)) {
        await request('/api/wishlist/' + game.id, { method: 'DELETE' });
        setSaved(saved.filter(item => item.id !== game.id));
        setNotice('Removed from your wishlist.');
      } else {
        const item = await request('/api/wishlist', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: game.id })
        });
        setSaved([item, ...saved]);
        setNotice('Saved to your wishlist.');
      }
    } catch (err) {
      setNotice(err.message);
    } finally {
      setSaving('');
    }
  }

 // Share store and wishlist data across components
  return <Site.Provider value={{ stores, saved, toggleSave, saving, loading }}>
    <Header count={saved.length}/>
    <main>
      {(page === '/' || page === '/search') && <>
        <SearchBanner/>
        <Browse query={query}/>
      </>}
      {page === '/game' && <Game id={params.get('id')}/>}
      {page === '/wishlist' && <Wishlist games={saved} loading={loading} error={error}/>}
      {page === '/about' && <About/>}
      {page === '/help' && <Help/>}
    </main>
    <footer><div className="wrap">
      <span>GameDeals</span>
      <span>Prices in USD · Data from <a href="https://www.cheapshark.com/" target="_blank" rel="noreferrer">CheapShark</a></span>
    </div></footer>
    {notice && <div className="notice" role="status">{notice}
      <button aria-label="Dismiss" onClick={() => setNotice('')}><X size={18}/></button>
    </div>}
  </Site.Provider>;
}

createRoot(document.getElementById('root')).render(<App/>);
