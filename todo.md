# Pine Script Strategy Backtester - TODO

## Core Features

### Pine Script Parser & Validator
- [ ] Pine Script lexer for tokenization
- [ ] Syntax validation for strategy code
- [x] Support for built-in functions (strategy.entry, strategy.exit, etc.)
- [ ] Variable and indicator detection
- [ ] Error reporting with line numbers

### Historical Data Integration
- [ ] Polygon.io API integration for futures data
- [ ] Alpha Vantage fallback API
- [x] Support for ES, NQ, CL, GC, MES, MNQ contracts (UI selector)
- [ ] OHLCV data caching in database
- [x] Date range filtering

### Backtesting Engine
- [x] Entry/exit signal detection (simulated)
- [x] Position sizing based on account balance
- [x] Commission simulation
- [x] Slippage simulation
- [x] Market order execution (simulated)
- [ ] Limit order execution
- [ ] Stop order execution
- [x] Trade logging and history

### Performance Metrics
- [x] Total P&L calculation
- [x] ROI percentage
- [x] Win rate calculation
- [x] Profit factor
- [x] Max drawdown ($ and %)
- [x] Sharpe ratio
- [x] Sortino ratio
- [x] Average win vs average loss
- [x] Longest winning streak
- [x] Longest losing streak
- [x] Monthly breakdown table
- [x] Yearly breakdown table

### Visualizations
- [x] Equity curve chart (Recharts)
- [x] Drawdown chart
- [x] Trade distribution histogram
- [x] Monthly returns heatmap

### User Interface
- [x] Monaco Editor with Pine Script syntax highlighting
- [x] Date range selector
- [x] Initial capital input
- [x] Position size input
- [x] Commission settings
- [x] Slippage settings
- [x] Symbol selector for futures contracts

### Export Features
- [x] Export results to CSV
- [x] Export results to PDF
- [x] Add export buttons to backtest results page

### TradeHook Integration
- [ ] "Deploy to TradeHook" button
- [ ] Webhook URL generation
- [ ] TradingView alert format export
- [ ] OAuth integration with TradeHook

### Sample Strategies
- [x] Simple Moving Average Crossover
- [x] RSI Overbought/Oversold
- [x] MACD Signal Line Cross
- [x] Bollinger Band Breakout

## Database Schema
- [x] Users table (from scaffold)
- [x] Strategies table
- [x] Backtests table
- [ ] Trades table
- [ ] Historical data cache table

## Pages
- [x] Home page (landing)
- [x] Backtest page (main functionality)
- [x] Strategies page (strategy library)
- [x] History page (past backtests)

## Bugs & Issues
- [x] Fixed Monaco tokenizer error (simplified to JavaScript language)
- [x] Fixed TradeTable toUpperCase error on undefined direction
- [x] Fix trade direction in backtest engine (now showing LONG/SHORT correctly)
- [x] Add real market data integration (Yahoo Finance via Manus Data API)

## Navigation & UX
- [x] Add back-to-home navigation on all pages
- [x] Add external link to PineMart (pinemart.manus.space)
- [x] Add external link to TradeHook (tradehook.org)

## Testing
- [x] Write vitest tests for backtest engine
- [x] Write vitest tests for Pine Script validation
- [x] Write vitest tests for data symbols API
- [x] Write vitest tests for strategy CRUD
- [x] Write vitest tests for authentication flow (covered by auth.logout.test.ts)

## Save Backtest Results Feature
- [x] Update database schema with backtest results table
- [x] Add server procedure to save backtest results
- [x] Add server procedure to retrieve user's backtest history
- [x] Modify Backtester page to save results after running
- [x] Update History page to display saved results with full details
- [x] Add ability to view detailed results from History page
- [x] Add delete backtest functionality

## Backtest Comparison Feature
- [x] Add selection checkboxes to History table
- [x] Create Compare button that activates when 2+ backtests selected
- [x] Create BacktestComparison component for side-by-side view
- [x] Display comparison metrics table (P&L, ROI, Win Rate, Sharpe, etc.)
- [x] Add comparison bar charts for key metrics (ROI, Win Rate, Sharpe, Max DD)
- [x] Add summary cards for each backtest

## Real Market Data Integration
- [x] Create market data service using Yahoo Finance API (via Manus Data API)
- [x] Map futures symbols (ES, NQ, CL, GC) to ETF proxies (SPY, QQQ, USO, GLD)
- [x] Implement OHLCV data fetching for backtesting
- [x] Add data caching to reduce API calls
- [x] Update backtest engine to use real market data
- [x] Handle API errors gracefully with fallback to sample data

## Strategy Optimization Feature
- [x] Add parameter sweep UI (min, max, step for SMA lengths)
- [x] Implement optimization engine to test multiple parameter combinations
- [x] Display optimization results with best parameters
- [x] Show performance comparison across parameter values
- [x] Apply best parameters button to update strategy code

## Data Source Indicator
- [x] Display data source (Yahoo Finance API / Cache / Sample) in results panel
- [x] Show data quality indicator (number of bars, date range coverage)

## Limit & Stop Order Execution
- [x] Add order types enum (market, limit, stop, stop_limit)
- [x] Implement limit order logic in backtest engine
- [x] Implement stop order logic in backtest engine
- [x] Implement stop-limit order logic
- [x] Update Pine Script parser to detect strategy.entry with limit/stop parameters
- [x] Update Pine Script parser to detect strategy.exit with limit/stop parameters
- [x] Add pending orders tracking in backtest state
- [x] Handle order expiration (GTC, GTD, DAY)
- [x] Update trade table to show order type

## Strategy Sharing Feature
- [x] Add isPublic and shareId fields to strategies table
- [x] Create share/unshare API endpoints
- [x] Generate unique shareable links for strategies
- [x] Create public strategy view page (no auth required)
- [x] Add "Share Strategy" button to Strategies page
- [x] Add "Clone Strategy" button for shared strategies
- [x] Show share statistics (views, clones)
- [x] Add copy-to-clipboard for share links
- [x] Create Discover page to browse public strategies

## Walk-Forward Optimization Feature
- [x] Create walk-forward optimization engine
- [x] Split data into in-sample (training) and out-of-sample (testing) periods
- [x] Run optimization on in-sample data to find best parameters
- [x] Validate parameters on out-of-sample data
- [x] Support multiple walk-forward windows (rolling optimization)
- [x] Calculate walk-forward efficiency ratio
- [x] Create walk-forward optimization UI component
- [x] Display in-sample vs out-of-sample performance comparison
- [x] Show parameter stability across windows
- [x] Calculate robustness score and overfitting risk assessment

## Monte Carlo Simulation Feature
- [x] Create Monte Carlo simulation engine
- [x] Implement trade sequence randomization (shuffle trade order)
- [x] Implement trade sampling with replacement (bootstrap)
- [x] Run N simulations (default 1000) to generate distribution
- [x] Calculate confidence intervals (95%, 99%) for key metrics
- [x] Calculate probability of ruin (equity dropping below threshold)
- [x] Calculate statistical significance (p-value, z-score)
- [x] Create Monte Carlo simulation UI component
- [x] Display distribution histograms for ROI
- [x] Display percentile table and return distribution
- [x] Display probability metrics (profit probability, ruin probability)
- [x] Display risk metrics (VaR 95%, VaR 99%, CVaR)
- [x] Write vitest tests for Monte Carlo simulation (9 tests passing)

## Risk Disclosure Footer
- [x] Create shared RiskDisclosureFooter component with TradeHook legal text
- [x] Add footer to Home page
- [x] Add footer to Backtester page
- [x] Add footer to Strategies page
- [x] Add footer to History page
- [x] Add footer to Discover page
- [x] Add footer to PublicStrategy page

## User Profile Page
- [x] Create Profile page component
- [x] Display user info (name, avatar, member since)
- [x] Show user statistics (total strategies, total backtests, shared strategies)
- [x] Add saved strategies section with quick actions
- [x] Add backtest history section with recent results
- [x] Add personal settings section (display preferences, default backtest settings)
- [x] Add route /profile and navigation link
- [x] Include RiskDisclosureFooter on profile page

## TradeHook Template Generator
- [x] Create TradeHookDeployment component
- [x] Generate webhook URL template for TradeHook
- [x] Generate TradingView alert message JSON template
- [x] Generate Pine Script code with alert() calls
- [x] Add copy-to-clipboard for all templates
- [x] Add setup guide/instructions
- [x] Add "Deploy to TradeHook" button on Backtester page
- [x] Link to TradeHook.org for account setup

## NinjaScript Strategy Tester Feature
- [x] Update database schema to add scriptType column to strategies table
- [x] Create NinjaScript parser (server/backtesting/ninjascript-parser.ts)
- [x] Parse class inheritance (Strategy/Indicator)
- [x] Parse OnStateChange() state machine blocks
- [x] Parse OnBarUpdate() entry/exit logic
- [x] Extract NinjaScriptProperty attributes and defaults
- [x] Create NinjaScript validator
- [x] Validate proper class inheritance
- [x] Validate required OnStateChange method
- [x] Warn on missing CurrentBar guard
- [x] Validate Series<T> initialization timing
- [x] Update backtest engine for NinjaScript execution
- [x] Add scriptType parameter to engine
- [x] Map NinjaScript order methods (EnterLong, ExitLong, etc.)
- [x] Support SetStopLoss and SetProfitTarget
- [x] Handle Calculate.OnBarClose mode
- [x] Add Monaco editor language toggle (Pine Script / NinjaScript)
- [x] Implement C# syntax highlighting for NinjaScript mode
- [x] Add NinjaScript code snippets and autocomplete
- [x] Create sample NinjaScript strategies
- [x] SMA Crossover (NinjaScript)
- [x] RSI Mean Reversion (NinjaScript)
- [x] MACD Momentum (NinjaScript)
- [x] Bollinger Band Breakout (NinjaScript)
- [x] Update UI for script type selection
- [x] Add script type selector in Backtester page
- [x] Update strategy save/load with scriptType field
- [x] Show appropriate samples based on script type
- [x] Write vitest tests for NinjaScript parser
- [x] Write vitest tests for NinjaScript validation
- [x] Write vitest tests for NinjaScript backtest execution

## Enhanced Advanced Backtesting Tools

### Parameter Optimizer Enhancements
- [ ] Add optimization method selector (Grid Search, Random Search, Genetic Algorithm)
- [ ] Implement Genetic Algorithm optimizer with crossover and mutation
- [ ] Add Random Search with configurable iterations
- [ ] Add multi-objective optimization (optimize for multiple metrics)
- [ ] Add parameter correlation analysis
- [ ] Display optimization progress with estimated time remaining
- [ ] Add 3D surface plot for two-parameter optimization
- [ ] Export optimization results to CSV

### Walk-Forward Analysis Enhancements
- [ ] Add analysis mode selector (Rolling, Anchored, Expanding Window)
- [ ] Implement Anchored Walk-Forward (fixed start, expanding in-sample)
- [ ] Implement Expanding Window mode
- [ ] Add custom window size configuration (days, weeks, months)
- [ ] Add out-of-sample performance degradation analysis
- [ ] Calculate parameter stability score across windows
- [ ] Add regime detection for different market conditions
- [ ] Display walk-forward equity curve overlay

### Monte Carlo Simulation Enhancements
- [ ] Add simulation method selector (Trade Shuffle, Bootstrap, Block Bootstrap)
- [ ] Implement Block Bootstrap for preserving trade clustering
- [ ] Add Parametric Monte Carlo using return distribution fitting
- [ ] Add drawdown duration analysis
- [ ] Calculate expected shortfall (CVaR) at multiple confidence levels
- [ ] Add Kelly Criterion optimal position sizing calculation
- [ ] Add risk of ruin calculator with custom thresholds
- [ ] Display confidence bands on equity curve

### New Tool: Sensitivity Analysis
- [ ] Create Sensitivity Analysis component
- [ ] Analyze impact of individual parameters on performance
- [ ] Create tornado chart for parameter sensitivity
- [ ] Calculate parameter elasticity (% change in metric per % change in param)
- [ ] Identify most influential parameters
- [ ] Add breakeven analysis for key parameters

### New Tool: Stress Testing
- [ ] Create Stress Testing component
- [ ] Simulate flash crash scenarios (-10%, -20%, -30% drops)
- [ ] Simulate high volatility regimes (2x, 3x normal volatility)
- [ ] Simulate gap scenarios (overnight gaps)
- [ ] Simulate liquidity crisis (increased slippage)
- [ ] Simulate correlation breakdown scenarios
- [ ] Display stress test results with survival probability

### UI Improvements
- [ ] Create unified Advanced Tools panel with tabs
- [ ] Add tool comparison view
- [ ] Add export all analysis results button
- [ ] Add preset configurations for common analysis scenarios


## NinjaTrader Ecosystem Compliance
- [x] Copy NinjaTrader logos to public assets folder
- [x] Update RiskDisclosureFooter with NinjaTrader-specific disclaimers
- [x] Add NinjaTrader Ecosystem logo to NinjaScript editor section
- [x] Create dedicated NinjaTrader partner/integration page (/ninjatrader)
- [x] Add NinjaTrader Partner section to landing page footer
- [x] Include affiliate link (https://ninjatraderus.pxf.io/MA4jPM) in CTAs
- [x] Add route for NinjaTrader page in App.tsx

## TradingView Partnership Section
- [x] Search for TradingView branding assets and guidelines
- [x] Download TradingView logos to public assets folder
- [x] Create dedicated TradingView partner page (/tradingview)
- [x] Add TradingView badge to Pine Script editor section
- [x] Add TradingView Partner section to landing page
- [x] Include affiliate link (https://www.tradingview.com/?aff_id=160052&aff_sub=MTMGBS&source=Tradehook) in CTAs
- [x] Add route for TradingView page in App.tsx
- [x] Add TradingView disclaimer to RiskDisclosureFooter if needed

## Getting Started Guide - NinjaTrader Export
- [x] Create Getting Started guide page (/getting-started)
- [x] Add step-by-step tutorial for exporting strategies to NinjaTrader
- [x] Include code conversion examples (Pine Script to NinjaScript)
- [x] Add NinjaTrader setup instructions
- [x] Include webhook/TradeHook integration guide
- [x] Add screenshots and visual aids
- [x] Add route for Getting Started page in App.tsx

## SEO Fixes
- [x] Add meta description tag (50-160 characters)
- [x] Add meta keywords tag
- [x] Update index.html with proper SEO meta tags

## Schema.org Structured Data
- [ ] Add JSON-LD SoftwareApplication schema to index.html
- [ ] Include application name, description, and category
- [ ] Add offers (free pricing) and operating system info
- [ ] Include aggregate rating placeholder
- [ ] Add Organization schema for TradeHook

## Sitemap and Canonical URLs
- [x] Create sitemap.xml with all pages
- [x] Add canonical URL to index.html
- [x] Create useCanonical hook for dynamic canonical URLs
- [x] Add canonical tags to all page components (Home, Backtester, Strategies, History, TradingView, NinjaTrader, GettingStarted, Profile, Discover)
- [x] Add robots.txt with sitemap reference

## Schema.org JSON-LD Structured Data
- [x] Add SoftwareApplication schema to index.html
- [x] Include application name, description, category
- [x] Add offers (free pricing) and operating system
- [x] Add Organization schema for TradeHook
- [x] Add WebSite schema with search action

## Google Search Console Setup Guide
- [x] Create setup instructions document (docs/google-search-console-setup.md)
- [x] Include sitemap submission steps
- [x] Add verification methods

## Open Graph Images
- [x] Generate OG preview image for the site (og-image.png)
- [x] Add og:image meta tags to index.html
- [x] Add Twitter card image tags

## Blog/Resources Section
- [x] Create Resources page component (/resources)
- [x] Add educational articles about Pine Script basics
- [x] Add backtesting best practices guide
- [x] Add strategy optimization tutorial (curve fitting article)
- [x] Add route and navigation link
- [x] Include SEO meta tags for resources page

## Hreflang Tags for International SEO
- [x] Add hreflang tags to index.html
- [x] Support English (en) as primary language
- [x] Add x-default hreflang tag


## Language Filter Toggle
- [x] Create LanguageFilter component with Pine Script / NinjaScript / All options
- [x] Add useLanguageFilter hook with localStorage persistence
- [x] Add language filter to Strategies page
- [x] Add language filter to History page
- [x] Show script type icon (Pine Script / NinjaScript) on strategy cards
- [x] Show counts for each language type

## Sorting Functionality
- [x] Add sorting options to Strategies page (Most Recent / Most Popular)
- [x] Create SortSelector component
- [x] Implement sorting logic in Strategies page
- [x] Persist sort preference in localStorage
- [x] Add sorting to Discover page (Most Recent / Most Popular / Name)
- [x] Add sorting to History page (Date / ROI / P&L / Symbol)
- [x] Add search/filter by name to Strategies page
- [x] Add search/filter by name to Discover page
- [x] Add search/filter by name to History page
## Pagination
- [x] Create reusable Pagination component
- [x] Add pagination to Strategies page
- [x] Add pagination to Discover page
- [x] Add pagination to History page

## Advanced Filters (History Page)
- [x] Add date range filter (start/end date pickers)
- [x] Add ROI threshold filter (min/max ROI)
- [x] Add P&L threshold filter (min/max P&L)
- [x] Add win rate filter (min win rate)
- [x] Create collapsible advanced filters panel

## Bulk Actions
- [x] Create BulkActions component with delete/export functionality
- [x] Add multi-select checkboxes to Strategies page
- [x] Add bulk delete for strategies
- [x] Add bulk export for strategies (JSON/CSV)
- [x] Add bulk delete for backtests on History page
- [x] Add bulk export for backtests (JSON/CSV)

## Select All & Keyboard Shortcuts
- [x] Add Select All checkbox to Strategies page
- [x] Add Select All checkbox to History page
- [x] Add Ctrl+A keyboard shortcut for select all
- [x] Add Delete key shortcut for bulk delete
- [x] Add Escape key to clear selection

## Filter Presets (History Page)
- [x] Create FilterPresets component
- [x] Add "Profitable trades only" preset (ROI > 0)
- [x] Add "Last 30 days" preset
- [x] Add "Last 7 days" preset
- [x] Add "High performers" preset (ROI > 10%, Win Rate > 50%)
- [x] Add "Big winners" preset (ROI > 25%)
- [x] Add "Losses only" preset (ROI < 0)
- [x] Add save custom preset functionality
- [x] Persist presets in localStorage

## Confirmation Dialog for Bulk Delete
- [x] Create DeleteConfirmationDialog component
- [x] Add confirmation dialog to Strategies page bulk delete
- [x] Add confirmation dialog to History page bulk delete
- [x] Show count of items to be deleted in dialog

## Undo Functionality
- [x] Create useUndoDelete hook for managing undo state
- [x] Store deleted items temporarily before permanent deletion
- [x] Show undo toast notification after deletion
- [x] Implement restore functionality within time window (10 seconds)
- [x] Add undo to Strategies page
- [x] Add undo to History page (with message that backtests cannot be restored)

## Export Format Options
- [x] Install xlsx library for Excel export
- [x] Add Excel (.xlsx) export option to BulkActions
- [x] Add PDF export option to BulkActions
- [x] Update export dropdown with format selection

## Drag-and-Drop Reordering
- [x] Install @dnd-kit library
- [x] Add sortOrder field to strategies table
- [x] Create DraggableStrategyCard component
- [x] Add drag-and-drop container to Strategies page
- [x] Implement reorder mutation to update sortOrder
- [x] Persist order in database

## Strategy Tags
- [x] Add tags field to strategies table (JSON array)
- [x] Create TagInput component for adding/removing tags
- [x] Add tags display to strategy cards
- [x] Add tag filter to Strategies page
- [x] Add tag management in strategy edit modal
- [x] Add popular tags quick-select

## Scheduled Backtests
- [x] Create scheduledBacktests table in database
- [x] Add schedule creation UI on Scheduled Backtests page
- [x] Support cron-style scheduling (daily, weekly, monthly)
- [x] Create scheduled backtest list view
- [x] Add enable/disable toggle for schedules
- [x] Show last run and next run times
- [x] Add delete schedule functionality
- [x] Add route /scheduled to App.tsx

## Email Notifications for Scheduled Backtests
- [x] Add notifyOnComplete field to scheduledBacktests table
- [x] Add notifyEmail field to scheduledBacktests table
- [x] Create email notification service using built-in notification API
- [x] Add notification toggle to schedule creation form
- [x] Add email input field to schedule form
- [x] Generate performance summary for email content
- [x] Send notification when scheduled backtest completes
- [x] Include ROI, P&L, Win Rate, Sharpe Ratio in email
- [x] Add notification badge to schedule list view

## Railway Migration
- [ ] Prepare codebase for Railway deployment
- [ ] Create GitHub repository for PineTest
- [ ] Push code to GitHub
- [ ] Create Railway project
- [ ] Set up Railway database (MySQL/PostgreSQL)
- [ ] Configure environment variables in Railway
- [ ] Deploy application to Railway
- [ ] Test deployment and verify functionality
- [ ] Set up custom domain (optional)
