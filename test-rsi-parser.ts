/**
 * Test script to verify RSI parsing and condition evaluation
 */

import { parsePineScript } from './server/pineParser';

const rsiStrategy = `//@version=5
strategy("RSI Mean Reversion", overlay=true, default_qty_type=strategy.percent_of_equity, default_qty_value=10)

// Inputs
rsiLength = input.int(14, "RSI Length", minval=2)
oversold = input.int(30, "Oversold Level", minval=1, maxval=49)
overbought = input.int(70, "Overbought Level", minval=51, maxval=99)
stopLoss = input.float(3.0, "Stop Loss %", minval=0.1, step=0.1)
takeProfit = input.float(6.0, "Take Profit %", minval=0.1, step=0.1)

// Calculate RSI
rsi = ta.rsi(close, 14)

// Trend filter (200 EMA)
ema200 = ta.ema(close, 200)

// Mean reversion signals
longCondition = ta.crossover(rsi, 30) and close > ema200
shortCondition = ta.crossunder(rsi, 70) and close < ema200

// Execute trades with risk management
if longCondition
    strategy.entry("Long", strategy.long)
    strategy.exit("Long Exit", "Long", stop=close * (1 - stopLoss/100), limit=close * (1 + takeProfit/100))

if shortCondition
    strategy.entry("Short", strategy.short)
    strategy.exit("Short Exit", "Short", stop=close * (1 + stopLoss/100), limit=close * (1 - takeProfit/100))

// Plots
plot(rsi, "RSI", color=color.purple)
hline(oversold, "Oversold", color=color.green)
hline(overbought, "Overbought", color=color.red)`;

console.log('=== Parsing RSI Strategy ===');
const result = parsePineScript(rsiStrategy);

console.log('\\n=== Parse Result ===');
console.log('Valid:', result.isValid);
console.log('Errors:', result.errors);
console.log('Warnings:', result.warnings);

console.log('\\n=== Indicators ===');
result.indicators.forEach(ind => {
  console.log(`- ${ind.name}:`, ind.params);
});

console.log('\\n=== Signals ===');
result.signals.forEach(sig => {
  console.log(`- ${sig.type} ${sig.side}:`, sig.condition);
});

console.log('\\n=== Strategy Settings ===');
console.log(result.strategySettings);
