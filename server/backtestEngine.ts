/**
 * Backtesting Engine
 * Executes Pine Script strategy logic against historical data
 */

import { OHLCV } from './dataService';
import { ParseResult, ParsedIndicator, ParsedSignal } from './pineParser';

export interface BacktestConfig {
  initialCapital: number;
  positionSize: number; // Percentage of capital or fixed contracts
  positionSizeType: 'percent' | 'fixed';
  commission: number; // Per contract/share
  slippage: number; // Points/ticks
  pyramiding: number; // Max positions in same direction
}

export interface TradeRecord {
  id: string;
  entryTime: number;
  exitTime?: number;
  symbol: string;
  side: 'long' | 'short';
  entryPrice: number;
  exitPrice?: number;
  quantity: number;
  pnl?: number;
  pnlPercent?: number;
  commission: number;
  slippage: number;
  orderType: 'market' | 'limit' | 'stop';
  status: 'open' | 'closed';
  entryReason?: string;
  exitReason?: string;
}

export interface EquityPoint {
  timestamp: number;
  equity: number;
  drawdown: number;
  drawdownPercent: number;
}

export interface BacktestResult {
  trades: TradeRecord[];
  equityCurve: EquityPoint[];
  finalEquity: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  totalPnl: number;
  totalCommission: number;
  totalSlippage: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  startDate: number;
  endDate: number;
}

// Technical indicator calculations
class IndicatorCalculator {
  static sma(data: number[], period: number): number[] {
    const result: number[] = [];
    for (let i = 0; i < data.length; i++) {
      if (i < period - 1) {
        result.push(NaN);
      } else {
        const sum = data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
        result.push(sum / period);
      }
    }
    return result;
  }

  static ema(data: number[], period: number): number[] {
    const result: number[] = [];
    const multiplier = 2 / (period + 1);
    
    for (let i = 0; i < data.length; i++) {
      if (i < period - 1) {
        result.push(NaN);
      } else if (i === period - 1) {
        const sum = data.slice(0, period).reduce((a, b) => a + b, 0);
        result.push(sum / period);
      } else {
        result.push((data[i] - result[i - 1]) * multiplier + result[i - 1]);
      }
    }
    return result;
  }

  static rsi(data: number[], period: number): number[] {
    const result: number[] = [];
    const gains: number[] = [];
    const losses: number[] = [];

    for (let i = 0; i < data.length; i++) {
      if (i === 0) {
        gains.push(0);
        losses.push(0);
        result.push(NaN);
        continue;
      }

      const change = data[i] - data[i - 1];
      gains.push(change > 0 ? change : 0);
      losses.push(change < 0 ? -change : 0);

      if (i < period) {
        result.push(NaN);
        continue;
      }

      let avgGain: number;
      let avgLoss: number;

      if (i === period) {
        avgGain = gains.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
        avgLoss = losses.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
      } else {
        const prevAvgGain = result[i - 1] === 100 ? 0 : (100 - result[i - 1]) > 0 ? 
          (result[i - 1] / (100 - result[i - 1])) * (losses.slice(i - period, i).reduce((a, b) => a + b, 0) / period) : 0;
        avgGain = (gains.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0)) / period;
        avgLoss = (losses.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0)) / period;
      }

      if (avgLoss === 0) {
        result.push(100);
      } else {
        const rs = avgGain / avgLoss;
        result.push(100 - (100 / (1 + rs)));
      }
    }
    return result;
  }

  static macd(data: number[], fastPeriod: number, slowPeriod: number, signalPeriod: number): { macd: number[]; signal: number[]; histogram: number[] } {
    const fastEma = this.ema(data, fastPeriod);
    const slowEma = this.ema(data, slowPeriod);
    
    const macdLine: number[] = [];
    for (let i = 0; i < data.length; i++) {
      if (isNaN(fastEma[i]) || isNaN(slowEma[i])) {
        macdLine.push(NaN);
      } else {
        macdLine.push(fastEma[i] - slowEma[i]);
      }
    }

    const signalLine = this.ema(macdLine.filter(v => !isNaN(v)), signalPeriod);
    const paddedSignal: number[] = [];
    let signalIdx = 0;
    for (let i = 0; i < data.length; i++) {
      if (isNaN(macdLine[i])) {
        paddedSignal.push(NaN);
      } else {
        paddedSignal.push(signalLine[signalIdx++] || NaN);
      }
    }

    const histogram: number[] = [];
    for (let i = 0; i < data.length; i++) {
      if (isNaN(macdLine[i]) || isNaN(paddedSignal[i])) {
        histogram.push(NaN);
      } else {
        histogram.push(macdLine[i] - paddedSignal[i]);
      }
    }

    return { macd: macdLine, signal: paddedSignal, histogram };
  }

  static bollingerBands(data: number[], period: number, mult: number): { middle: number[]; upper: number[]; lower: number[] } {
    const middle = this.sma(data, period);
    const upper: number[] = [];
    const lower: number[] = [];

    for (let i = 0; i < data.length; i++) {
      if (i < period - 1) {
        upper.push(NaN);
        lower.push(NaN);
      } else {
        const slice = data.slice(i - period + 1, i + 1);
        const mean = middle[i];
        const variance = slice.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / period;
        const stdDev = Math.sqrt(variance);
        upper.push(mean + mult * stdDev);
        lower.push(mean - mult * stdDev);
      }
    }

    return { middle, upper, lower };
  }

  static atr(high: number[], low: number[], close: number[], period: number): number[] {
    const tr: number[] = [];
    
    for (let i = 0; i < high.length; i++) {
      if (i === 0) {
        tr.push(high[i] - low[i]);
      } else {
        const hl = high[i] - low[i];
        const hc = Math.abs(high[i] - close[i - 1]);
        const lc = Math.abs(low[i] - close[i - 1]);
        tr.push(Math.max(hl, hc, lc));
      }
    }

    return this.sma(tr, period);
  }

  static crossover(series1: number[], series2: number[], index: number): boolean {
    if (index < 1) return false;
    return series1[index] > series2[index] && series1[index - 1] <= series2[index - 1];
  }

  static crossunder(series1: number[], series2: number[], index: number): boolean {
    if (index < 1) return false;
    return series1[index] < series2[index] && series1[index - 1] >= series2[index - 1];
  }
}

export class BacktestEngine {
  private config: BacktestConfig;
  private data: OHLCV[];
  private parseResult: ParseResult;
  private symbol: string;

  private equity: number;
  private position: number; // Positive for long, negative for short
  private positionPrice: number;
  private trades: TradeRecord[];
  private equityCurve: EquityPoint[];
  private peakEquity: number;
  private maxDrawdown: number;
  private maxDrawdownPercent: number;

  // Calculated indicators
  private indicators: Map<string, number[]>;

  constructor(
    data: OHLCV[],
    parseResult: ParseResult,
    symbol: string,
    config: BacktestConfig
  ) {
    this.data = data;
    this.parseResult = parseResult;
    this.symbol = symbol;
    this.config = config;

    this.equity = config.initialCapital;
    this.position = 0;
    this.positionPrice = 0;
    this.trades = [];
    this.equityCurve = [];
    this.peakEquity = config.initialCapital;
    this.maxDrawdown = 0;
    this.maxDrawdownPercent = 0;
    this.indicators = new Map();
  }

  run(): BacktestResult {
    // Pre-calculate all indicators
    this.calculateIndicators();

    // Process each bar
    for (let i = 0; i < this.data.length; i++) {
      this.processBar(i);
    }

    // Close any remaining positions at the last bar
    if (this.position !== 0) {
      const lastBar = this.data[this.data.length - 1];
      this.closePosition(this.data.length - 1, lastBar.close, 'End of backtest');
    }

    return this.generateResult();
  }

  private calculateIndicators(): void {
    const closes = this.data.map(d => d.close);
    const highs = this.data.map(d => d.high);
    const lows = this.data.map(d => d.low);

    for (const indicator of this.parseResult.indicators) {
      switch (indicator.name) {
        case 'sma': {
          const source = indicator.params.source === 'close' ? closes : closes;
          const result = IndicatorCalculator.sma(source, indicator.params.length);
          this.indicators.set(indicator.params.varName, result);
          break;
        }
        case 'ema': {
          const source = indicator.params.source === 'close' ? closes : closes;
          const result = IndicatorCalculator.ema(source, indicator.params.length);
          this.indicators.set(indicator.params.varName, result);
          break;
        }
        case 'rsi': {
          const source = indicator.params.source === 'close' ? closes : closes;
          const result = IndicatorCalculator.rsi(source, indicator.params.length);
          this.indicators.set(indicator.params.varName, result);
          break;
        }
        case 'macd': {
          const source = indicator.params.source === 'close' ? closes : closes;
          const result = IndicatorCalculator.macd(
            source,
            indicator.params.fastLength,
            indicator.params.slowLength,
            indicator.params.signalLength
          );
          this.indicators.set(indicator.params.macdLine, result.macd);
          this.indicators.set(indicator.params.signalLine, result.signal);
          this.indicators.set(indicator.params.histogram, result.histogram);
          break;
        }
        case 'bb': {
          const source = indicator.params.source === 'close' ? closes : closes;
          const result = IndicatorCalculator.bollingerBands(
            source,
            indicator.params.length,
            indicator.params.mult
          );
          this.indicators.set(indicator.params.middle, result.middle);
          this.indicators.set(indicator.params.upper, result.upper);
          this.indicators.set(indicator.params.lower, result.lower);
          break;
        }
        case 'atr': {
          const result = IndicatorCalculator.atr(highs, lows, closes, indicator.params.length);
          this.indicators.set(indicator.params.varName, result);
          break;
        }
      }
    }
  }

  private processBar(index: number): void {
    const bar = this.data[index];

    // Check for entry signals
    for (const signal of this.parseResult.signals) {
      if (signal.type === 'entry') {
        if (this.evaluateCondition(signal.condition, index)) {
          this.executeEntry(index, signal);
        }
      } else if (signal.type === 'exit') {
        if (this.evaluateCondition(signal.condition, index)) {
          this.executeExit(index, signal);
        }
      }
    }

    // Update equity curve
    this.updateEquity(index);
  }

  private evaluateCondition(condition: string, index: number): boolean {
    if (condition === 'true') return true;
    if (condition === 'false') return false;

    // Parse crossover conditions
    const crossoverMatch = condition.match(/crossover\(([^,]+),\s*([^)]+)\)/);
    if (crossoverMatch) {
      const series1Name = crossoverMatch[1].trim();
      const series2Name = crossoverMatch[2].trim();
      const series1 = this.getSeriesValue(series1Name);
      const series2 = this.getSeriesValue(series2Name);
      if (series1 && series2) {
        return IndicatorCalculator.crossover(series1, series2, index);
      }
    }

    // Parse crossunder conditions
    const crossunderMatch = condition.match(/crossunder\(([^,]+),\s*([^)]+)\)/);
    if (crossunderMatch) {
      const series1Name = crossunderMatch[1].trim();
      const series2Name = crossunderMatch[2].trim();
      const series1 = this.getSeriesValue(series1Name);
      const series2 = this.getSeriesValue(series2Name);
      if (series1 && series2) {
        return IndicatorCalculator.crossunder(series1, series2, index);
      }
    }

    // Parse comparison conditions (e.g., rsi > 70)
    const comparisonMatch = condition.match(/(\w+)\s*(>|<|>=|<=|==|!=)\s*([\d.]+)/);
    if (comparisonMatch) {
      const varName = comparisonMatch[1];
      const operator = comparisonMatch[2];
      const value = parseFloat(comparisonMatch[3]);
      const series = this.indicators.get(varName);
      if (series && !isNaN(series[index])) {
        switch (operator) {
          case '>': return series[index] > value;
          case '<': return series[index] < value;
          case '>=': return series[index] >= value;
          case '<=': return series[index] <= value;
          case '==': return series[index] === value;
          case '!=': return series[index] !== value;
        }
      }
    }

    return false;
  }

  private getSeriesValue(name: string): number[] | null {
    // Check if it's a calculated indicator
    if (this.indicators.has(name)) {
      return this.indicators.get(name)!;
    }

    // Check if it's a built-in series
    switch (name) {
      case 'close': return this.data.map(d => d.close);
      case 'open': return this.data.map(d => d.open);
      case 'high': return this.data.map(d => d.high);
      case 'low': return this.data.map(d => d.low);
      case 'volume': return this.data.map(d => d.volume);
    }

    return null;
  }

  private executeEntry(index: number, signal: ParsedSignal): void {
    const bar = this.data[index];
    
    // Check pyramiding limit
    if (signal.side === 'long' && this.position > 0) {
      if (this.trades.filter(t => t.status === 'open' && t.side === 'long').length >= this.config.pyramiding) {
        return;
      }
    }
    if (signal.side === 'short' && this.position < 0) {
      if (this.trades.filter(t => t.status === 'open' && t.side === 'short').length >= this.config.pyramiding) {
        return;
      }
    }

    // Close opposite position first
    if ((signal.side === 'long' && this.position < 0) || (signal.side === 'short' && this.position > 0)) {
      this.closePosition(index, bar.close, 'Reverse position');
    }

    // Calculate position size
    let quantity: number;
    if (this.config.positionSizeType === 'percent') {
      quantity = Math.floor((this.equity * this.config.positionSize / 100) / bar.close);
    } else {
      quantity = this.config.positionSize;
    }

    if (quantity <= 0) return;

    // Apply slippage
    let entryPrice = bar.close;
    if (signal.side === 'long') {
      entryPrice += this.config.slippage;
    } else {
      entryPrice -= this.config.slippage;
    }

    // Calculate commission
    const commission = this.config.commission * quantity;

    // Create trade record
    const trade: TradeRecord = {
      id: signal.id || `trade_${this.trades.length + 1}`,
      entryTime: bar.timestamp,
      symbol: this.symbol,
      side: signal.side,
      entryPrice,
      quantity,
      commission,
      slippage: this.config.slippage * quantity,
      orderType: signal.orderType,
      status: 'open',
      entryReason: signal.condition,
    };

    this.trades.push(trade);
    this.position = signal.side === 'long' ? quantity : -quantity;
    this.positionPrice = entryPrice;
    this.equity -= commission;
  }

  private executeExit(index: number, signal: ParsedSignal): void {
    if (this.position === 0) return;
    
    const bar = this.data[index];
    this.closePosition(index, bar.close, signal.condition);
  }

  private closePosition(index: number, price: number, reason: string): void {
    if (this.position === 0) return;

    const bar = this.data[index];
    const openTrades = this.trades.filter(t => t.status === 'open');

    for (const trade of openTrades) {
      // Apply slippage
      let exitPrice = price;
      if (trade.side === 'long') {
        exitPrice -= this.config.slippage;
      } else {
        exitPrice += this.config.slippage;
      }

      // Calculate P&L
      let pnl: number;
      if (trade.side === 'long') {
        pnl = (exitPrice - trade.entryPrice) * trade.quantity;
      } else {
        pnl = (trade.entryPrice - exitPrice) * trade.quantity;
      }

      // Subtract exit commission
      const exitCommission = this.config.commission * trade.quantity;
      pnl -= exitCommission;

      // Update trade record
      trade.exitTime = bar.timestamp;
      trade.exitPrice = exitPrice;
      trade.pnl = pnl;
      trade.pnlPercent = (pnl / (trade.entryPrice * trade.quantity)) * 100;
      trade.commission += exitCommission;
      trade.status = 'closed';
      trade.exitReason = reason;

      // Update equity
      this.equity += pnl;
    }

    this.position = 0;
    this.positionPrice = 0;
  }

  private updateEquity(index: number): void {
    const bar = this.data[index];
    
    // Calculate unrealized P&L
    let unrealizedPnl = 0;
    if (this.position !== 0) {
      const openTrades = this.trades.filter(t => t.status === 'open');
      for (const trade of openTrades) {
        if (trade.side === 'long') {
          unrealizedPnl += (bar.close - trade.entryPrice) * trade.quantity;
        } else {
          unrealizedPnl += (trade.entryPrice - bar.close) * trade.quantity;
        }
      }
    }

    const currentEquity = this.equity + unrealizedPnl;

    // Update peak and drawdown
    if (currentEquity > this.peakEquity) {
      this.peakEquity = currentEquity;
    }

    const drawdown = this.peakEquity - currentEquity;
    const drawdownPercent = (drawdown / this.peakEquity) * 100;

    if (drawdown > this.maxDrawdown) {
      this.maxDrawdown = drawdown;
    }
    if (drawdownPercent > this.maxDrawdownPercent) {
      this.maxDrawdownPercent = drawdownPercent;
    }

    this.equityCurve.push({
      timestamp: bar.timestamp,
      equity: currentEquity,
      drawdown,
      drawdownPercent,
    });
  }

  private generateResult(): BacktestResult {
    const closedTrades = this.trades.filter(t => t.status === 'closed');
    const winningTrades = closedTrades.filter(t => (t.pnl || 0) > 0);
    const losingTrades = closedTrades.filter(t => (t.pnl || 0) <= 0);

    const totalPnl = closedTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const totalCommission = closedTrades.reduce((sum, t) => sum + t.commission, 0);
    const totalSlippage = closedTrades.reduce((sum, t) => sum + t.slippage, 0);

    return {
      trades: this.trades,
      equityCurve: this.equityCurve,
      finalEquity: this.equity,
      totalTrades: closedTrades.length,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      totalPnl,
      totalCommission,
      totalSlippage,
      maxDrawdown: this.maxDrawdown,
      maxDrawdownPercent: this.maxDrawdownPercent,
      startDate: this.data[0]?.timestamp || 0,
      endDate: this.data[this.data.length - 1]?.timestamp || 0,
    };
  }
}

export function runBacktest(
  data: OHLCV[],
  parseResult: ParseResult,
  symbol: string,
  config: BacktestConfig
): BacktestResult {
  const engine = new BacktestEngine(data, parseResult, symbol, config);
  return engine.run();
}
