import { useContext, useEffect, useRef, useState } from 'react';
import { Chart, BarController, BarElement, LinearScale, CategoryScale, Tooltip } from 'chart.js';
import { Search, Heart, ChartColumn, CircleHelp, ChevronDown } from 'lucide-react';
import { Site, request, Status, Prices, StoreName, Cover, DealLink, SaveButton, money } from './Shared';

// Register the chart tools we need
Chart.register(BarController, BarElement, LinearScale, CategoryScale, Tooltip);

// Create a bar chart comparing store prices
function PriceChart({ deals }) {
  const canvas = useRef(null);
  const { stores } = useContext(Site);
  useEffect(() => {
  	// Match each store ID with its name
    const labels = deals.map(deal => stores.find(s => s.id === deal.storeID)?.name || 'Store ' + deal.storeID);
    const chart = new Chart(canvas.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Price in USD',
          data: deals.map(deal => Number(deal.price)),
     // Highlight the cheapest price in green
          backgroundColor: deals.map(deal => deal.price === deals[0].price ? '#147c57' : '#4778ed'),
          borderRadius: 4,
          maxBarThickness: 24
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, indexAxis: 'y', animation: false,
        scales: {
          x: { beginAtZero: true, ticks: { callback: amount => '$' + amount } },
          y: { grid: { display: false }, ticks: { autoSkip: false } }
        },
        plugins: { tooltip: { callbacks: { label: item => money(item.raw) } } }
      }
    });
  // Remove the old chart before creating another one
    return () => chart.destroy();
  }, [deals, stores]);
  return <div className="chart" style={{ height: Math.max(165, deals.length * 40 + 55) }}>
    <canvas ref={canvas} role="img" aria-label="Current store prices in dollars. The same prices are listed above."/>
  </div>;
}

// Display details for the selected game
export function Game({ id }) {
  const [game, setGame] = useState(null);
  const [error, setError] = useState('');
	// Check that the game ID is valid
  useEffect(() => {
    if (!id || !/^\d+$/.test(id)) return setError('Choose a game from the deals page.');
    request('/api/games/' + id).then(data => {
      setGame(data);
      document.title = data.title + ' | GameDeals';
    }).catch(err => setError(err.message));
  }, [id]);

  if (!game) return <div className="wrap section"><a href="/">All deals</a>
    <Status error={error}/></div>;
  // The first deal has the lowest price
  const best = game.deals[0];
  return <div className="wrap section detail">
    <a href="/" className="back">All deals</a>
    <div className="summary">
      <Cover game={game}/>
      <div>
        <h1>{game.title}</h1>
        {best ? <div className="best"><Prices deal={best}/><StoreName id={best.storeID}/></div>
          : <p>No store has a current offer for this game.</p>}
        {game.lowest?.price != null && <p>Lowest recorded price: <b>{money(game.lowest.price)}</b>
          {game.lowest.date > 0 && ' on ' + new Date(game.lowest.date * 1000).toLocaleDateString('en-US',
            { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</p>}
        <SaveButton game={game} label/>
      </div>
    </div>
    {best && <section>
      <h2>Compare store prices</h2>
      <div className="offers">
        {game.deals.map(deal =>
          <div className="offer" key={deal.dealID}>
            <StoreName id={deal.storeID}/>
            <Prices deal={deal}/>
            <DealLink deal={deal}/>
          </div>)}
      </div>
      <p className="note">Prices can change. Check the edition, region and final price at the store before buying.</p>
      {game.deals.length > 1 && <section className="chart-panel">
        <h2><ChartColumn/> Prices by store</h2>
        <PriceChart deals={game.deals}/>
      </section>}
    </section>}
  </div>;
}

// Shared banner for the About and Help pages
function PageTitle({ title, children }) {
  return <div className="hero short">
    <div className="wrap"><h1>{title} <span>GameDeals</span></h1><p>{children}</p></div>
  </div>;
}
// About page
export function About() {
  return <>
    <PageTitle title="About">One place to check PC game prices across stores.</PageTitle>
    <section className="wrap section info">
      <h2>Why we built this</h2>
      <p>We created GameDeals because checking different websites for
       the cheapest game prices can take a lot of time. Our goal was
       to make it easier to compare prices and find deals in one place.</p>
      <h2>How it works</h2>
      <div className="steps">
        <article><Search/><h3>Search</h3><p>Look up a title or browse popular PC games on sale.</p></article>
        <article><ChartColumn/><h3>Compare</h3><p>See what each store charges and how that compares to the lowest price on record.</p></article>
        <article><Heart/><h3>Save</h3><p>Keep the games you want on your wishlist. Check back later to see if prices dropped.</p></article>
      </div>
      <h2>Where prices come from</h2>
      <p><a href="https://www.cheapshark.com/" target="_blank" rel="noreferrer">CheapShark</a> tracks prices from PC game stores.
        We show those prices in US dollars. When you choose a deal, CheapShark sends you to the store to finish your purchase.</p>
      <a className="primary" href="/">Browse deals</a>
    </section>
  </>;
}
// FAQ section
const questions = [
  ['How do I find a game?', 'Type a name like Bully (best ps2 game OAT), in the search bar and press Search. For a more broad list, try just one or two words from the title.'],
  ['How do I filter deals?', 'On Home, pick a store, price limit or minimum discount. The discount filter applies to the deals loaded so far. Use Load more deals to see more, or Reset filters to start over.'],
  ['How do I compare prices?', 'Select a game to see the store list, starting with the lowest price. The crossed-out price is the regular price at that store. The green label shows the percent off.'],
  ['How do I save or remove a game?', 'Select the heart to save a game, then open Wishlist in the top menu. Select the filled heart to remove the game.'],
  ['Do I need an account?', 'No. Your wishlist uses browser cookies. If you switch browsers or clear your cookies, you will lose access to your saved list.'],
  ['Where do the deals come from?', 'CheapShark tracks prices in US dollars. We check for new prices when you open your wishlist. Store prices can change before CheapShark updates.'],
  ['How do I buy a game?', 'Choose View deal next to a store on the comparison page. It opens a new tab through CheapShark. Check the region, edition and price before paying.']
];

	// Help page with dropdown questions
export function Help() {
  return <>
    <PageTitle title="How to use">Find a deal, compare stores and keep a wishlist.</PageTitle>
    <section className="wrap section info">
      <h2><CircleHelp/> Common questions</h2>
      {questions.map(([question, answer], i) => <details key={question} open={i === 0}>
        <summary>{question}<ChevronDown size={18}/></summary>
        <p>{answer}</p>
      </details>)}
      <a href="/" className="primary">Browse deals</a>
    </section>
  </>;
}
