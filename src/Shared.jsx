import { createContext, useContext, useState } from 'react';
import { Gamepad2, Heart, Store } from 'lucide-react';

// Share data between components
export const Site = createContext(null);

// Handle API requests and errors
export async function request(url, options = {}) {
  const response = await fetch(url, options);
  // No data is returned after a successful delete
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.message || 'Could not load data. Please try again.');
  return data;
}

// Format prices and show Free for $0 games
export function money(amount) {
  return Number(amount) === 0 ? 'Free' : '$' + Number(amount).toFixed(2);
}

// Display loading and error messages
export function Status({ error, retry }) {
  if (!error) return <p className="status" role="status">Loading...</p>;
  return <div role="alert" className="empty">
    <p>{error}</p>
    <button className="primary" onClick={retry || (() => window.location.reload())}>Try again</button>
  </div>;
}

// Use the Steam image first, then try the thumbnail
export function Cover({ game }) {
  const [attempt, setAttempt] = useState(0);
  const images = [];
  if (game.steamAppID) {
    images.push('https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/' + game.steamAppID + '/header.jpg');
  }
  if (game.thumb) images.push(game.thumb);
  return <div className="art">
    {images[attempt] ? <img alt="" src={images[attempt]} loading="lazy" onError={() => setAttempt(attempt + 1)}/>
      : <Gamepad2 size={50}/>}
  </div>;
}

// Add or remove games from the wishlist
export function SaveButton({ game, label = false }) {
  const { saved, saving, loading, toggleSave } = useContext(Site);
  const selected = saved.some(item => item.id === game.id);
  const action = selected ? 'Remove from wishlist' : 'Add to wishlist';
  return <button className={'save' + (selected ? ' saved' : '') + (label ? ' with-label' : '')}
    disabled={loading || Boolean(saving)} onClick={() => toggleSave(game)}
    aria-label={action + ' for ' + game.title} aria-pressed={selected} title={action}>
    <Heart size={19} fill={selected ? 'currentColor' : 'none'}/>
    {label && (saving === game.id ? 'Updating...' : action)}
  </button>;
}

// Display the store name and logo
export function StoreName({ id }) {
  const { stores } = useContext(Site);
  const store = stores.find(item => item.id === id);
  const [failed, setFailed] = useState(false);
  return <span className="store-name">
    {!failed && store?.icon ? <img src={store.icon} alt="" onError={() => setFailed(true)}/> : <Store size={16}/>}
    {store?.name || 'Store ' + id}
  </span>;
}

// Show the current price and discount
export function Prices({ deal }) {
  if (deal.price == null) return <small>Price unavailable</small>;
  const discount = Math.round(Number(deal.savings));
  return <span className="prices">
    <strong>{money(deal.price)}</strong>
    {discount > 0 && <><s>{money(deal.retailPrice)}</s><span className="discount">-{discount}%</span></>}
  </span>;
}

// CheapShark already encodes the deal ID.
export function DealLink({ deal }) {
  return <a className="primary deal-link" target="_blank" rel="noopener noreferrer"
    href={'https://www.cheapshark.com/redirect?dealID=' + deal.dealID}>View deal</a>;
}
