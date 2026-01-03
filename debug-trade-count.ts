/**
 * Debug script to analyze why RSI and SMA strategies generate the same trade count
 */

import { parsePineScript } from './server/pineParser';
import { BacktestEngine } from './server/backtestEngine';
import { OHLCV } from './server/dataService';

const smaStrategy = `
//@version=5
strategy("SMA Crossover", overlay=true, default_qty_type=strategy.percent_of_equity, default_qty_value=10)

// Inputs
fastLength = input.int(10, "Fast SMA Length", minval=1)
slowLength = input.int(20, "Slow SMA Length", minval=1)

// Calculate SMAs
fastSMA = ta.sma(close, fastLength)
slowSMA = ta.sma(close, slowLength)

// Plot SMAs
plot(fastSMA, "Fast SMA", color=color.blue)
plot(slowSMA, "Slow SMA", color=color.red)

// Entry conditions
longCondition = ta.crossover(fastSMA, slowSMA)
shortCondition = ta.crossunder(fastSMA, slowSMA)

// Execute trades
if longCondition
    strategy.entry("Long", strategy.long)

if shortCondition
    strategy.entry("Short", strategy.short)
`;

const rsiStrategy = `
//@version=5
strategy("RSI Mean Reversion", overlay=true, default_qty_type=strategy.percent_of_equity, default_qty_value=10)

// Inputs
rsiLength = input.int(14, "RSI Length", minval=2)
oversold = input.int(30, "Oversold Level", minval=1, maxval=49)
overbought = input.int(70, "Overbought Level", minval=51, maxval=99)

// Calculate RSI
rsi = ta.rsi(close, 14)

// Trend filter (200 EMA)
ema200 = ta.ema(close, 200)

// Mean reversion signals
longCondition = ta.crossover(rsi, 30) and close > ema200
shortCondition = ta.crossunder(rsi, 70) and close < ema200

// Execute trades
if longCondition
    strategy.entry("Long", strategy.long)

if shortCondition
    strategy.entry("Short", strategy.short)
`;

// Generate sample data for testing
function generateSampleData(days: number): OHLCV[] {
  const data: OHLCV[] = [];
  let price = 500;
  const startDate = new Date('2025-01-01');
  
  for (let i = 0; i < days; i++) {
    const date = new Date(startDate);
    date.setDate(date.getDate() + i);
    
    // Add some randomness to price movement
    const change = (Math.random() - 0.5) * 10;
    price += change;
    
    const high = price + Math.random() * 5;
    const low = price - Math.random() * 5;
    const open = low + Math.random() * (high - low);
    const close = low + Math.random() * (high - low);
    
    data.push({
      timestamp: date.getTime(),
      open,
      high,
      low,
      close,
      volume: Math.floor(Math.random() * 1000000) + 100000
    });
  }
  
  return data;
}

async function debugStrategies() {
  console.log('=== DEBUGGING TRADE COUNT ISSUE ===\\n');
  
  // Parse both strategies
  console.log('--- SMA Strategy Parse Result ---');
  const smaParsed = parsePineScript(smaStrategy);
  console.log('Valid:', smaParsed.isValid);
  console.log('Errors:', smaParsed.errors);
  console.log('Indicators:', JSON.stringify(smaParsed.indicators, null, 2));
  console.log('Signals:', JSON.stringify(smaParsed.signals, null, 2));
  
  console.log('\\n--- RSI Strategy Parse Result ---');
  const rsiParsed = parsePineScript(rsiStrategy);
  console.log('Valid:', rsiParsed.isValid);
  console.log('Errors:', rsiParsed.errors);
  console.log('Indicators:', JSON.stringify(rsiParsed.indicators, null, 2));
  console.log('Signals:', JSON.stringify(rsiParsed.signals, null, 2));
  
  // Generate sample data
  const data = generateSampleData(250);
  console.log('\\n--- Data ---');
  console.log('Data points:', data.length);
  console.log('First bar:', data[0]);
  console.log('Last bar:', data[data.length - 1]);
  
  // Run backtests
  const config = {
    initialCapital: 100000,
    positionSize: 10,
    positionSizeType: 'percent' as const,
    commission: 2.5,
    slippage: 0.5,
    pyramiding: 1
  };
  
  console.log('\\n--- SMA Backtest ---');
  const smaEngine = new BacktestEngine(data, smaParsed, config, 'ES');
  const smaResult = smaEngine.run();
  console.log('Total trades:', smaResult.totalTrades);
  console.log('Winning trades:', smaResult.winningTrades);
  console.log('Losing trades:', smaResult.losingTrades);
  console.log('First 5 trades:', smaResult.trades.slice(0, 5).map(t => ({
    time: new Date(t.entryTime).toISOString(),
    side: t.side,
    entry: t.entryPrice,
    exit: t.exitPrice,
    pnl: t.pnl
  })));
  
  console.log('\\n--- RSI Backtest ---');
  const rsiEngine = new BacktestEngine(data, rsiParsed, config, 'ES');
  const rsiResult = rsiEngine.run();
  console.log('Total trades:', rsiResult.totalTrades);
  console.log('Winning trades:', rsiResult.winningTrades);
  console.log('Losing trades:', rsiResult.losingTrades);
  console.log('First 5 trades:', rsiResult.trades.slice(0, 5).map(t => ({
    time: new Date(t.entryTime).toISOString(),
    side: t.side,
    entry: t.entryPrice,
    exit: t.exitPrice,
    pnl: t.pnl
  })));
  
  // Compare signal conditions
  console.log('\\n--- Signal Comparison ---');
  console.log('SMA Long Condition:', smaParsed.signals.find(s => s.side === 'long' && s.type === 'entry')?.condition);
  console.log('SMA Short Condition:', smaParsed.signals.find(s => s.side === 'short' && s.type === 'entry')?.condition);
  console.log('RSI Long Condition:', rsiParsed.signals.find(s => s.side === 'long' && s.type === 'entry')?.condition);
  console.log('RSI Short Condition:', rsiParsed.signals.find(s => s.side === 'short' && s.type === 'entry')?.condition);
  
  // Check if conditions are different
  const smaLong = smaParsed.signals.find(s => s.side === 'long' && s.type === 'entry')?.condition;
  const rsiLong = rsiParsed.signals.find(s => s.side === 'long' && s.type === 'entry')?.condition;
  
  console.log('\\n--- Analysis ---');
  console.log('Conditions are different:', smaLong !== rsiLong);
  console.log('Trade counts are different:', smaResult.totalTrades !== rsiResult.totalTrades);
}

debugStrategies().catch(console.error);
