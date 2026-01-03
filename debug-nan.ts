/**
 * Debug script to trace NaN prices in backtest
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

// Entry conditions
longCondition = ta.crossover(fastSMA, slowSMA)
shortCondition = ta.crossunder(fastSMA, slowSMA)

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

async function debugNaN() {
  console.log('=== DEBUGGING NaN PRICES ===\n');
  
  const smaParsed = parsePineScript(smaStrategy);
  console.log('Parsed indicators:', smaParsed.indicators);
  
  const data = generateSampleData(50);
  console.log('\nFirst 5 data points:');
  data.slice(0, 5).forEach((d, i) => {
    console.log(`  [${i}] close: ${d.close.toFixed(2)}`);
  });
  
  const config = {
    initialCapital: 100000,
    positionSize: 10,
    positionSizeType: 'percent' as const,
    commission: 2.5,
    slippage: 0.5,
    pyramiding: 1
  };
  
  // Create engine and manually check indicators
  const engine = new BacktestEngine(data, smaParsed, config, 'ES');
  
  // Access private method via any cast for debugging
  (engine as any).calculateIndicators();
  const indicators = (engine as any).indicators as Map<string, number[]>;
  
  console.log('\nCalculated indicators:');
  for (const [name, values] of indicators) {
    console.log(`  ${name}:`);
    console.log(`    First 5 values: ${values.slice(0, 5).map(v => isNaN(v) ? 'NaN' : v.toFixed(2)).join(', ')}`);
    console.log(`    Values 18-22: ${values.slice(18, 23).map(v => isNaN(v) ? 'NaN' : v.toFixed(2)).join(', ')}`);
  }
  
  // Run backtest
  const result = engine.run();
  console.log('\nBacktest result:');
  console.log('  Total trades:', result.totalTrades);
  console.log('  First trade:', result.trades[0]);
}

debugNaN().catch(console.error);
