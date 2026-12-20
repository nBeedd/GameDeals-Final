# GameDeals

**Live Website:** [https://bestgamedeals.vercel.app](https://bestgamedeals.vercel.app)

## Project Overview

GameDeals is a website that helps users find PC games at discounted prices. Users can search for games, compare prices across different stores, and save games to their wishlist.

The goal of this project is to make it easier for users to find the best deals without having to visit multiple websites.

## Features

- Search for PC games
- Compare prices across different stores
- Filter games by store, price, and discount
- Add and remove games from a wishlist
- View game prices through a bar chart
- View current and original game prices

## Target Browsers

Our website is designed to work on:

- Google Chrome
- Safari
- Firefox
- Microsoft Edge
- Mobile browsers

## Technologies Used

- HTML and CSS
- JavaScript
- React
- Node.js
- Express
- Chart.js
- Lucide React
- Supabase
- CheapShark API
- Vercel

## Developer Manual

### Running the Project Locally

1. Install Node.js 22 or newer.
2. Clone the GitHub repository.
3. Open the project folder in your terminal.
4. Install the required packages:

```bash
npm ci
```

5. Create a `.env` file using `.env.example` and enter your Supabase URL and publishable key.

```env
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_key
```

6. Start the application:

```bash
npm start
```

7. Open `http://localhost:3000` in your browser.

## How the Application Works

React is used to display the website. Express handles requests between the frontend, CheapShark API, and Supabase.

CheapShark provides game prices and store information. Supabase stores the games users add to their wishlist. Chart.js is used to display price comparisons, and Lucide React is used for icons.

## API Endpoints

| Method | Endpoint                  | Description                      |
| ------ | ------------------------- | -------------------------------- |
| GET    | `/api/stores`             | Gets store information           |
| GET    | `/api/deals`              | Gets current game deals          |
| GET    | `/api/games?title=batman` | Searches for games by name       |
| GET    | `/api/games/612`          | Gets prices for a specific game  |
| GET    | `/api/wishlist`           | Gets saved games                 |
| POST   | `/api/wishlist`           | Adds a game to the wishlist      |
| DELETE | `/api/wishlist/612`       | Removes a game from the wishlist |

## Testing

To run the automated tests:

```bash
npm test
```

ndTo test the live API and database connections while the server is running:

```bash
node test/live.js
```

## Deployment

The website is hosted on Vercel and uses Supabase as its database. Updates pushed to the connected production branch are automatically deployed through Vercel.

## Current Limitations

- Game prices are displayed in US dollars.
- Prices may change over time.
- Wishlists are saved based on browser cookies.
- Search results are limited to 20 games.
- Some games may not have cover images.

## Future Improvements

- User accounts
- Price drop notifications
- Wishlists across multiple devices
- More search and filter options

## Additional Documentation

- [Setup and Testing Guide](docs/README.md)
- [Database Setup](docs/wishlist.sql)

## Credits

- [CheapShark API](https://apidocs.cheapshark.com/)
- [Supabase](https://supabase.com/)
- [Week 13 Express Starter by Anmol Dash](https://github.com/anmoldash98/inst377-week13-sampleapp-fa26)
