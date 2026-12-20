import { useContext, useEffect, useState } from 'react';
import { ArrowDownUp, ChevronDown, Flame, Search, Store, Tag, Percent } from 'lucide-react';
import { Site, request, SaveButton, Prices, Cover, StoreName, Status, money } from './Shared';

// Display each game as a card
export function GameCards({ games }) {
  return <div className="grid">
    {games.map(game =>
      <article className="card" key={game.id}>
        <a className="game-link" href={'/game?id=' + game.id} aria-label={'Compare prices for ' + game.title}>
          <Cover game={game}/>
          <div className="card-body">
            <h3 title={game.title}>{game.title}</h3>
            {game.storeID && <StoreName id={game.storeID}/>}
            <Prices deal={game}/>
            {game.savedPrice != null && <small>When saved: {money(game.savedPrice)}</small>}
            <span className="compare">Compare prices</span>
          </div>
        </a>
        <SaveButton game={game}/>
      </article>
    )}
  </div>;
}

// Dropdown menu used for the different filters
function Filter({ icon: Icon, name, value, set, children }) {
  return <label className="filter">
    <Icon size={16}/>
    <select aria-label={name} value={value} onChange={e => set(e.target.value)}>
      {children}
    </select>
    <ChevronDown size={15}/>
  </label>;
}

  // Display deals and search results
export function Browse({ query }) {
  const { stores } = useContext(Site);
  const [store, setStore] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [discount, setDiscount] = useState('');
  const [sort, setSort] = useState('popular');
  const [games, setGames] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  // Build the API URL based on the selected filters
  const filters = new URLSearchParams({ store, max: maxPrice, sort, page });
  const url = query ? '/api/games?title=' + encodeURIComponent(query) : '/api/deals?' + filters;

  // Get games when the search or filters change
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    if (page === 0) setGames([]);
    setError('');
    // Wait before sending another request
    const timer = setTimeout(() => request(url, { signal: controller.signal })
      .then(data => {
        const next = query ? data : data.games;
        setGames(previous => {
          if (!page) return next;
    // Avoid showing duplicate games when loading more deals
          const seen = new Set(previous.map(game => game.id));
          return [...previous, ...next.filter(game => !seen.has(game.id))];
        });
        setHasMore(Boolean(data.hasMore));
      })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); }), store || maxPrice ? 250 : 0);
    // Cancel the previous request if the filters change
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, page, query, retry, store, maxPrice]);

    // Filter the loaded games by price and discount
  const matches = games.filter(game =>
    (!discount || Math.round(Number(game.savings)) >= Number(discount)) &&
    (!maxPrice || (game.price != null && Number(game.price) <= Number(maxPrice)))
  );
    // Sort games by price or savings
  if (sort === 'price') matches.sort((a, b) => a.price - b.price);
  if (sort === 'savings') matches.sort((a, b) => b.savings - a.savings);

    // Reset filters to their default values
  function reset() {
    setPage(0);
    setStore('');
    setDiscount('');
    setMaxPrice('');
    setSort('popular');
  }

  return <section className="wrap section browse" aria-busy={loading}>
    <div className="toolbar">
      <h2>{query ? <><Search/> Results for “{query}”</> : <><Flame className="flame" fill="currentColor"/> Top deals</>}</h2>
      <div className="filters">
        {!query && <Filter name="Store" icon={Store} value={store} set={value => { setStore(value); setPage(0); }}>
          <option value="">All stores</option>
          {stores.filter(s => s.active).map(s => <option value={s.id} key={s.id}>{s.name}</option>)}
        </Filter>}
        <Filter name="Max price" icon={Tag} value={maxPrice} set={value => { setMaxPrice(value); setPage(0); }}>
          <option value="">Any price</option>
          {[5,10,15,20,30,40].map(n => <option key={n} value={n}>${n} or less</option>)}
        </Filter>
        <Filter name="Minimum discount" icon={Percent} value={discount} set={setDiscount}>
          <option value="">Any discount</option>
          {[25,50,75,90].map(n => <option key={n} value={n}>{n}% or more</option>)}
        </Filter>
        <Filter name="Sort by" icon={ArrowDownUp} value={sort} set={value => { setSort(value); setPage(0); }}>
          <option value="popular">{query ? 'Best match' : 'Popular'}</option>
          <option value="price">Lowest price</option>
          <option value="savings">Biggest savings</option>
          {!query && <option value="rating">Deal rating</option>}
        </Filter>
      </div>
    </div>
    {(query || store || maxPrice || discount || sort !== 'popular') &&
      <div className="results-info">
        {query && <a href="/">All deals</a>}
        {(store || maxPrice || discount || sort !== 'popular') && <button onClick={reset}>Reset filters</button>}
      </div>}
    {loading && !page ? <div className="grid" role="status" aria-label="Loading deals">
      {[1,2,3,4].map(n => <div key={n} className="skeleton"/>)}
    </div> : <>
      <GameCards games={matches}/>
      {!matches.length && !error && !loading &&
        <div className="empty"><Search size={32}/><h2>No matching games</h2>
          <p>{games.length ? 'Try a different price or discount, or load more deals.' : 'Check the title or try another store.'}</p>
          {query && <a href="/" className="primary">Browse all deals</a>}
        </div>}
    </>}
    {error && <Status error={error} retry={() => setRetry(retry + 1)}/>}
    {hasMore && !error && (!loading || page > 0) &&
      <button className="more" disabled={loading} onClick={() => setPage(page + 1)}>
        {loading ? 'Loading...' : 'Load more deals'}
      </button>}
  </section>;
}
