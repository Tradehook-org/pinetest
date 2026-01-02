# PineTest - Pine Script Strategy Backtester

A comprehensive backtesting platform for TradingView Pine Script and NinjaScript trading strategies.

## Features

- **Pine Script Editor** - Full-featured Monaco editor with syntax highlighting and autocomplete
- **NinjaScript Support** - Backtest NinjaTrader strategies alongside Pine Script
- **Historical Data** - Access OHLCV data for major futures contracts (ES, NQ, CL, GC, etc.)
- **Performance Metrics** - P&L, ROI, Sharpe ratio, max drawdown, win rate analysis
- **Interactive Charts** - Equity curves, drawdowns, trade distributions, monthly returns
- **Strategy Management** - Save, organize, and share your strategies
- **Scheduled Backtests** - Automate recurring backtests with email notifications
- **TradeHook Integration** - Deploy strategies for live trading

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS 4, shadcn/ui
- **Backend**: Express, tRPC, Node.js
- **Database**: MySQL/TiDB (Drizzle ORM)
- **Authentication**: Email/Password with JWT

## Deployment to Railway

### 1. Create Railway Project

1. Go to [Railway](https://railway.app) and create a new project
2. Add a MySQL database service
3. Add a new service from GitHub repository

### 2. Configure Environment Variables

Set the following environment variables in Railway:

```
DATABASE_URL=<your-mysql-connection-string>
JWT_SECRET=<generate-a-strong-random-string>
NODE_ENV=production
```

### 3. Deploy

Railway will automatically:
1. Detect the Node.js project
2. Install dependencies with pnpm
3. Build the application
4. Start the server

### 4. Database Migration

After deployment, run the database migration:

```bash
pnpm db:push
```

## Local Development

1. Clone the repository
2. Copy `.env.example` to `.env` and configure
3. Install dependencies: `pnpm install`
4. Push database schema: `pnpm db:push`
5. Start dev server: `pnpm dev`

## License

MIT
