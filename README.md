# Card Rewards Optimizer

**A full-stack web app that tells you which of your credit cards to use for any purchase, in dollars back.**

Type "dinner with friends, $120" and it works out the spending category, applies every card's real earning rules, prices the points at what they are worth to you, and ranks your wallet.

**[Live site](https://card-optimizer.vercel.app)** · Next.js 15 · React 19 · TypeScript · Tailwind CSS 4 · Three.js · Node.js · Express · PostgreSQL · Vercel

![Recommendation for a $120 dinner, showing Amex Gold earning $6.72 back](docs/screenshots/ask-result.webp)

## Highlights

- **Built a rewards engine that compares cards by value, not by multiplier.** It handles rotating quarterly categories, choose-your-own categories, spending caps, store-only rates, partner offers, travel portal rates and offer dates.
- **Modeled 25 points programs** (5 bank, 14 airline, 6 hotel) with transfer partners and ratios, so 4x on one card can be compared fairly with 3x on another. Every value can be changed per program or per card.
- **Designed a tiered text classifier** that settles clear purchases with fast local matching, and only calls vector search or a language model when it is unsure. It works fully with no AI keys at all.
- **Built an interactive 3D chart in Three.js** with custom projection and hit testing, drag to reorder, light and dark themes, and a layout for phones. The 3D code is only downloaded when someone opens it.
- **Curated a dataset of 59 cards and 248 reward rules** across Chase, Capital One, American Express, Bank of America and Wells Fargo, last checked in December 2026.
- **Made live data updates safe.** The import tool previews changes by default, writes a backup, and applies everything in one transaction, without breaking the cards people have saved.
- **Set up a one-command local environment** that runs the whole API on an in-memory Postgres, with no accounts or keys. The automated tests run on the same setup.

## Tour

### Ask

Describe a purchase, or tap a shortcut. The background picks up the color of the winning card, and a wrongly guessed category can be changed from a menu.

![Home page with a search box above a fan of the user's cards](docs/screenshots/ask.webp)

### My cards

Add, remove and drag cards into your preferred order.

![Grid of six saved cards with fees and top rates](docs/screenshots/my-cards.webp)

### Which card to use, at a glance

Two views of the same data show the best card for each category. Point at a category to compare every card, or click it to sort by that category.

| 3D | Lights |
| --- | --- |
| ![3D bar chart of cards by category](docs/screenshots/map-3d.webp) | ![Grid of glowing dots of cards by category](docs/screenshots/map-lights.webp) |

### Card details

Each card has its own page with everything it earns, converted to a percentage using your points values.

![Sapphire Reserve details with its point value and earning rates](docs/screenshots/card.webp)

### Discover

Finds the categories where your wallet is weakest and the cards that would improve it. The full catalog can be searched and filtered by bank, fee and category.

| Where you could earn more | All cards |
| --- | --- |
| ![Current and possible rates by category](docs/screenshots/discover.webp) | ![Searchable catalog of 51 cards](docs/screenshots/browse.webp) |

### Points

Choose how you plan to use each kind of points, or type in your own value. Every recommendation follows.

![Editable values for each points program](docs/screenshots/points.webp)

### Phones and light mode

| Ask | 3D | Discover | Points |
| --- | --- | --- | --- |
| ![Recommendation on a phone](docs/screenshots/phone-ask.webp) | ![3D chart on a phone](docs/screenshots/phone-map.webp) | ![Discover on a phone](docs/screenshots/phone-discover.webp) | ![Points on a phone](docs/screenshots/phone-points.webp) |

| Recommendation, light | 3D, light |
| --- | --- |
| ![Recommendation in light mode](docs/screenshots/ask-result-light.webp) | ![3D chart in light mode](docs/screenshots/map-3d-light.webp) |

## Architecture

```mermaid
flowchart LR
  UI["Next.js app<br/>React, Zustand, Three.js"] -->|"REST + JWT"| API["Express API"]
  API --> CAT["Categorizer"]
  API --> ENG["Rewards engine"]
  API --> GAP["Portfolio analyzer"]
  GAP --> ENG
  ENG --> PTS["Points values"]
  API --> DB[("PostgreSQL")]
  CAT -.->|"when unsure"| PC["Pinecone vector search"]
  CAT -.->|"last resort"| OA["OpenAI"]
```

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 15 (App Router), React 19, TypeScript in strict mode, Tailwind CSS 4, Zustand, Motion, Three.js, dnd-kit |
| Backend | Node.js, Express, PostgreSQL through `pg`, express-validator, JWT, bcrypt |
| Optional AI | Pinecone with hosted `llama-text-embed-v2` embeddings, OpenAI `gpt-3.5-turbo` |
| Testing | Node's built-in test runner, Supertest, PGlite (Postgres in memory) |
| Hosting | Vercel for both apps, Neon Postgres, Vercel Blob for card images |

## Engineering details

### Turning a description into a category

[`categoryService.js`](backend/services/categoryService.js) goes from cheapest to most expensive and stops as soon as it is confident:

1. **Cache.** Repeated descriptions are answered from memory.
2. **Keyword and merchant scoring.** Whole-word matches are weighted by context, and competing categories lower the confidence. A score of 0.8 or more is accepted.
3. **Vector search.** Below 0.7, Pinecone finds the closest known descriptions.
4. **Language model.** OpenAI is asked only if vector search is unavailable and confidence is below 0.6.

If an outside service is missing or fails, the keyword result is used, so a recommendation never depends on one.

### Ranking cards by value

[`rewardCalculator.js`](backend/services/rewardCalculator.js) and [`rewardRules.js`](backend/services/rewardRules.js) reduce each card to one comparable number:

```text
percent back = points per dollar × cents per point
```

- A capped rate is blended with the base rate for the part of a purchase above the cap.
- Rotating categories count only once the user has activated them.
- Store-only rates count only when the purchase names that store.
- Portal rates are shown separately and never decide the ranking, because they only apply to travel booked through the bank.
- Bank points default to 1 cent, their value without transferring them. Choosing a transfer partner changes it.
- Some cash back cards earn transferable points only when paired with another card, so their value depends on the rest of the wallet.

The portfolio analyzer uses the same rules, so Discover and Ask agree with each other.

### The 3D chart

[`frontend/src/components/cards/map`](frontend/src/components/cards/map) keeps geometry, projection and hit testing in plain functions, separate from the Three.js scene and the React component. Pointing is tested against each bar at full height, so the selection does not flicker while bars move. Labels are ordinary HTML placed over the canvas, which keeps the text sharp.

### Security and data integrity

- Passwords are hashed with bcrypt and sessions use signed tokens that last 7 days.
- Users are identified from the token, never from the request body.
- SQL is parameterized, purchase input is validated, and cross-origin requests are limited to known sites.
- Changes with several steps, such as reordering a wallet, run in a single database transaction.

## API

| Method | Route | Purpose | Sign-in |
| --- | --- | --- | --- |
| `POST` | `/api/signup` | Create an account | No |
| `POST` | `/api/login` | Get a session token | No |
| `POST` | `/api/recommend-card` | Rank cards for a purchase | Optional |
| `POST` | `/api/point-values` | List points programs and their values | Optional |
| `GET` | `/api/cards` | Search the card catalog | No |
| `POST` | `/api/cards/analyze-portfolio` | Find gaps and cards that fill them | Yes |
| `GET` `POST` | `/api/user-cards` | List or add saved cards | Yes |
| `PUT` | `/api/user-cards/reorder` | Save a new order | Yes |
| `DELETE` | `/api/user-cards/:cardId` | Remove a saved card | Yes |

Visitors who are not signed in get a sample wallet of five cards.

## Run it locally

You need Node.js 20 or newer. No database or API keys are required.

```bash
git clone https://github.com/dswho2/card-rewards-optimizer.git
cd card-rewards-optimizer

# Terminal 1: API with an in-memory database, on http://localhost:4000
cd backend
npm install
npm run dev:local

# Terminal 2: site, on http://localhost:3000
cd frontend
npm install
npm run dev
```

Data in this mode is cleared when the API stops.

<details>
<summary><strong>Use your own Postgres database</strong></summary>

1. Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` and `JWT_SECRET`. The Pinecone and OpenAI keys are optional.
2. Copy `frontend/.env.example` to `frontend/.env.local`.
3. In `backend`, create the tables, load the cards and start the API:

```bash
npm run init-db
npm run import-cards              # preview only
npm run import-cards -- --apply   # save the changes
npm start
```

</details>

### Checks

```bash
cd backend && npm test
cd frontend && npx tsc --noEmit && npm run lint && npm run build
```

The 33 backend tests cover the reward rules, the API and the data import.

## Project structure

```text
backend/
  routes/       API endpoints
  services/     categorizer, rewards engine, points values, portfolio analyzer
  data/         card catalog
  scripts/      schema, data import, local development server
  test/         automated tests
frontend/src/
  app/          pages
  components/   ask, cards, discover, points, shared UI
  lib/          API client and helpers
  store/        saved preferences and session
docs/screenshots/
```

## Current limits

- Spending is not tracked, so each recommendation assumes the full cap is still available.
- Preferences and custom points values are saved in the browser, not the account.
- Default points values are estimates, and card offers change. Check the bank's terms before relying on a rate.
