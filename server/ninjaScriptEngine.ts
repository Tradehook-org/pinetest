/**
 * NinjaScript Backtesting Engine
 * Executes NinjaScript strategy logic against historical data
 * Simulates NinjaTrader's event-driven execution model
 */

import { OHLCV } from './dataService';
import { ParsedNinjaScript, parseNinjaScript, NinjaScriptCondition, NinjaScriptOrder } from './backtesting/ninjascript-parser';

export interface NinjaBacktestConfig {
  initialCapital: number;
  positionSize: number;
  positionSizeType: 'percent' | 'fixed';
  commission: number;
  slippage: number;
  tickSize: number;
}

export interface NinjaTradeRecord {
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
  orderType: 'market' | 'limit' | 'stop' | 'stop_limit';
  status: 'open' | 'closed';
  signalName?: string;
  entryReason?: string;
  exitReason?: string;
}

export interface NinjaEquityPoint {
  timestamp: number;
  equity: number;
  drawdown: number;
  drawdownPercent: number;
}

export interface NinjaBacktestResult {
  trades: NinjaTradeRecord[];
  equityCurve: NinjaEquityPoint[];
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
  parseResult: ParsedNinjaScript;
}

/**
 * NinjaScript Indicator Calculator
 * Mirrors NinjaTrader's built-in indicator functions
 */
class NinjaIndicatorCalculator {
  static SMA(data: number[], period: number): number[] {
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

  static EMA(data: number[], period: number): number[] {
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

  static RSI(data: number[], period: number): number[] {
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

      const avgGain = gains.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
      const avgLoss = losses.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;

      if (avgLoss === 0) {
        result.push(100);
      } else {
        const rs = avgGain / avgLoss;
        result.push(100 - (100 / (1 + rs)));
      }
    }
    return result;
  }

  static MACD(data: number[], fastPeriod: number, slowPeriod: number, signalPeriod: number): { 
    Default: number[]; 
    Avg: number[]; 
    Diff: number[] 
  } {
    const fastEma = this.EMA(data, fastPeriod);
    const slowEma = this.EMA(data, slowPeriod);
    
    const macdLine: number[] = [];
    for (let i = 0; i < data.length; i++) {
      if (isNaN(fastEma[i]) || isNaN(slowEma[i])) {
        macdLine.push(NaN);
      } else {
        macdLine.push(fastEma[i] - slowEma[i]);
      }
    }

    const validMacd = macdLine.filter(v => !isNaN(v));
    const signalLine = this.EMA(validMacd, signalPeriod);
    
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

    return { Default: macdLine, Avg: paddedSignal, Diff: histogram };
  }

  static ATR(high: number[], low: number[], close: number[], period: number): number[] {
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

    return this.SMA(tr, period);
  }

  static MAX(data: number[], period: number): number[] {
    const result: number[] = [];
    for (let i = 0; i < data.length; i++) {
      if (i < period - 1) {
        result.push(NaN);
      } else {
        result.push(Math.max(...data.slice(i - period + 1, i + 1)));
      }
    }
    return result;
  }

  static MIN(data: number[], period: number): number[] {
    const result: number[] = [];
    for (let i = 0; i < data.length; i++) {
      if (i < period - 1) {
        result.push(NaN);
      } else {
        result.push(Math.min(...data.slice(i - period + 1, i + 1)));
      }
    }
    return result;
  }

  static StdDev(data: number[], period: number): number[] {
    const result: number[] = [];
    const sma = this.SMA(data, period);
    
    for (let i = 0; i < data.length; i++) {
      if (i < period - 1) {
        result.push(NaN);
      } else {
        const slice = data.slice(i - period + 1, i + 1);
        const mean = sma[i];
        const variance = slice.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / period;
        result.push(Math.sqrt(variance));
      }
    }
    return result;
  }

  static BollingerBands(data: number[], period: number, mult: number): { 
    Middle: number[]; 
    Upper: number[]; 
    Lower: number[] 
  } {
    const middle = this.SMA(data, period);
    const stdDev = this.StdDev(data, period);
    const upper: number[] = [];
    const lower: number[] = [];

    for (let i = 0; i < data.length; i++) {
      if (isNaN(middle[i]) || isNaN(stdDev[i])) {
        upper.push(NaN);
        lower.push(NaN);
      } else {
        upper.push(middle[i] + mult * stdDev[i]);
        lower.push(middle[i] - mult * stdDev[i]);
      }
    }

    return { Middle: middle, Upper: upper, Lower: lower };
  }

  /**
   * CrossAbove - NinjaScript's CrossAbove function
   * Returns true if series1 crosses above series2 within lookback bars
   */
  static CrossAbove(series1: number[], series2: number[], index: number, lookback: number = 1): boolean {
    if (index < lookback) return false;
    
    for (let i = 0; i < lookback; i++) {
      const currentIdx = index - i;
      const prevIdx = currentIdx - 1;
      
      if (prevIdx < 0) continue;
      if (isNaN(series1[currentIdx]) || isNaN(series2[currentIdx])) continue;
      if (isNaN(series1[prevIdx]) || isNaN(series2[prevIdx])) continue;
      
      if (series1[currentIdx] > series2[currentIdx] && series1[prevIdx] <= series2[prevIdx]) {
        return true;
      }
    }
    return false;
  }

  /**
   * CrossBelow - NinjaScript's CrossBelow function
   */
  static CrossBelow(series1: number[], series2: number[], index: number, lookback: number = 1): boolean {
    if (index < lookback) return false;
    
    for (let i = 0; i < lookback; i++) {
      const currentIdx = index - i;
      const prevIdx = currentIdx - 1;
      
      if (prevIdx < 0) continue;
      if (isNaN(series1[currentIdx]) || isNaN(series2[currentIdx])) continue;
      if (isNaN(series1[prevIdx]) || isNaN(series2[prevIdx])) continue;
      
      if (series1[currentIdx] < series2[currentIdx] && series1[prevIdx] >= series2[prevIdx]) {
        return true;
      }
    }
    return false;
  }
}

/**
 * NinjaScript Backtest Engine
 * Simulates NinjaTrader's bar-by-bar execution model
 */
export class NinjaScriptEngine {
  private config: NinjaBacktestConfig;
  private data: OHLCV[];
  private parseResult: ParsedNinjaScript;
  private symbol: string;

  // State variables (simulating NinjaScript's state)
  private currentBar: number = 0;
  private equity: number;
  private position: number = 0;
  private positionPrice: number = 0;
  private trades: NinjaTradeRecord[];
  private equityCurve: NinjaEquityPoint[];
  private peakEquity: number;
  private maxDrawdown: number = 0;
  private maxDrawdownPercent: number = 0;

  // Calculated indicators
  private indicators: Map<string, number[]>;
  
  // Stop loss and profit target settings
  private stopLossTicks: number = 0;
  private profitTargetTicks: number = 0;
  private trailStopTicks: number = 0;

  // Price series (simulating NinjaScript's Close[], Open[], etc.)
  private Close: number[] = [];
  private Open: number[] = [];
  private High: number[] = [];
  private Low: number[] = [];
  private Volume: number[] = [];

  constructor(
    data: OHLCV[],
    code: string,
    symbol: string,
    config: NinjaBacktestConfig
  ) {
    this.data = data;
    this.parseResult = parseNinjaScript(code);
    this.symbol = symbol;
    this.config = config;

    this.equity = config.initialCapital;
    this.peakEquity = config.initialCapital;
    this.trades = [];
    this.equityCurve = [];
    this.indicators = new Map();

    // Initialize price series
    this.Close = data.map(d => d.close);
    this.Open = data.map(d => d.open);
    this.High = data.map(d => d.high);
    this.Low = data.map(d => d.low);
    this.Volume = data.map(d => d.volume);

    // Extract stop/target settings
    this.extractStopTargetSettings();
  }

  private extractStopTargetSettings(): void {
    for (const st of this.parseResult.stopTargets) {
      if (st.type === 'SetStopLoss' && st.calculationMode === 'Ticks') {
        this.stopLossTicks = st.value;
      } else if (st.type === 'SetProfitTarget' && st.calculationMode === 'Ticks') {
        this.profitTargetTicks = st.value;
      } else if (st.type === 'SetTrailStop' && st.calculationMode === 'Ticks') {
        this.trailStopTicks = st.value;
      }
    }
  }

  /**
   * Run the backtest - simulates NinjaScript's OnBarUpdate() execution
   */
  run(): NinjaBacktestResult {
    // Check for parse errors
    if (this.parseResult.errors.length > 0) {
      return {
        trades: [],
        equityCurve: [],
        finalEquity: this.config.initialCapital,
        totalTrades: 0,
        winningTrades: 0,
        losingTrades: 0,
        totalPnl: 0,
        totalCommission: 0,
        totalSlippage: 0,
        maxDrawdown: 0,
        maxDrawdownPercent: 0,
        startDate: this.data[0]?.timestamp || 0,
        endDate: this.data[this.data.length - 1]?.timestamp || 0,
        parseResult: this.parseResult,
      };
    }

    // Pre-calculate all indicators (simulating State.DataLoaded)
    this.calculateIndicators();

    // Process each bar (simulating OnBarUpdate)
    for (this.currentBar = 0; this.currentBar < this.data.length; this.currentBar++) {
      this.onBarUpdate();
    }

    // Close any remaining positions
    if (this.position !== 0) {
      const lastBar = this.data[this.data.length - 1];
      this.closePosition(lastBar.close, 'End of backtest');
    }

    return this.generateResult();
  }

  /**
   * Calculate all indicators needed by the strategy
   */
  private calculateIndicators(): void {
    for (const indicator of this.parseResult.indicators) {
      const params = indicator.parameters;
      const key = indicator.alias || `${indicator.name}_${params.join('_')}`;

      switch (indicator.name.toUpperCase()) {
        case 'SMA': {
          const period = typeof params[0] === 'number' ? params[0] : parseInt(String(params[0]), 10) || 14;
          this.indicators.set(key, NinjaIndicatorCalculator.SMA(this.Close, period));
          break;
        }
        case 'EMA': {
          const period = typeof params[0] === 'number' ? params[0] : parseInt(String(params[0]), 10) || 14;
          this.indicators.set(key, NinjaIndicatorCalculator.EMA(this.Close, period));
          break;
        }
        case 'RSI': {
          const period = typeof params[0] === 'number' ? params[0] : parseInt(String(params[0]), 10) || 14;
          this.indicators.set(key, NinjaIndicatorCalculator.RSI(this.Close, period));
          break;
        }
        case 'MACD': {
          const fast = typeof params[0] === 'number' ? params[0] : 12;
          const slow = typeof params[1] === 'number' ? params[1] : 26;
          const signal = typeof params[2] === 'number' ? params[2] : 9;
          const macd = NinjaIndicatorCalculator.MACD(this.Close, fast, slow, signal);
          this.indicators.set(`${key}_Default`, macd.Default);
          this.indicators.set(`${key}_Avg`, macd.Avg);
          this.indicators.set(`${key}_Diff`, macd.Diff);
          break;
        }
        case 'ATR': {
          const period = typeof params[0] === 'number' ? params[0] : 14;
          this.indicators.set(key, NinjaIndicatorCalculator.ATR(this.High, this.Low, this.Close, period));
          break;
        }
        case 'MAX': {
          const period = typeof params[1] === 'number' ? params[1] : 20;
          this.indicators.set(key, NinjaIndicatorCalculator.MAX(this.High, period));
          break;
        }
        case 'MIN': {
          const period = typeof params[1] === 'number' ? params[1] : 20;
          this.indicators.set(key, NinjaIndicatorCalculator.MIN(this.Low, period));
          break;
        }
        case 'BOLLINGERBANDS': {
          const period = typeof params[0] === 'number' ? params[0] : 20;
          const mult = typeof params[1] === 'number' ? params[1] : 2;
          const bb = NinjaIndicatorCalculator.BollingerBands(this.Close, period, mult);
          this.indicators.set(`${key}_Middle`, bb.Middle);
          this.indicators.set(`${key}_Upper`, bb.Upper);
          this.indicators.set(`${key}_Lower`, bb.Lower);
          break;
        }
        case 'STDDEV': {
          const period = typeof params[0] === 'number' ? params[0] : 20;
          this.indicators.set(key, NinjaIndicatorCalculator.StdDev(this.Close, period));
          break;
        }
      }
    }

    // Also calculate common indicators that might be used inline
    this.indicators.set('SMA_14', NinjaIndicatorCalculator.SMA(this.Close, 14));
    this.indicators.set('SMA_20', NinjaIndicatorCalculator.SMA(this.Close, 20));
    this.indicators.set('SMA_50', NinjaIndicatorCalculator.SMA(this.Close, 50));
    this.indicators.set('EMA_12', NinjaIndicatorCalculator.EMA(this.Close, 12));
    this.indicators.set('EMA_26', NinjaIndicatorCalculator.EMA(this.Close, 26));
    this.indicators.set('RSI_14', NinjaIndicatorCalculator.RSI(this.Close, 14));
  }

  /**
   * Simulates OnBarUpdate() - called for each bar
   */
  private onBarUpdate(): void {
    const bar = this.data[this.currentBar];
    
    // Check minimum bars required (CurrentBar guard)
    if (this.currentBar < this.parseResult.minimumBarsRequired) {
      this.recordEquity(bar.timestamp);
      return;
    }

    // Check stop loss and profit target for open positions
    if (this.position !== 0) {
      this.checkStopTarget(bar);
    }

    // If position was closed by stop/target, skip entry logic this bar
    if (this.position === 0) {
      // Check entry conditions
      for (const entry of this.parseResult.entryConditions) {
        if (this.evaluateCondition(entry.condition)) {
          this.executeOrder(entry.order, bar);
          break; // Only one entry per bar
        }
      }
    }

    // Check exit conditions
    if (this.position !== 0) {
      for (const exit of this.parseResult.exitConditions) {
        if (this.evaluateCondition(exit.condition)) {
          this.executeOrder(exit.order, bar);
          break;
        }
      }
    }

    this.recordEquity(bar.timestamp);
  }

  /**
   * Evaluate a trading condition
   */
  private evaluateCondition(condition: NinjaScriptCondition): boolean {
    switch (condition.type) {
      case 'CrossAbove': {
        const series1 = this.resolveSeries(condition.left);
        const series2 = this.resolveSeries(condition.right || '0');
        return NinjaIndicatorCalculator.CrossAbove(series1, series2, this.currentBar, condition.lookback || 1);
      }
      case 'CrossBelow': {
        const series1 = this.resolveSeries(condition.left);
        const series2 = this.resolveSeries(condition.right || '0');
        return NinjaIndicatorCalculator.CrossBelow(series1, series2, this.currentBar, condition.lookback || 1);
      }
      case 'Comparison': {
        const leftValue = this.resolveValue(condition.left);
        const rightValue = this.resolveValue(condition.right || '0');
        
        switch (condition.operator) {
          case '>': return leftValue > rightValue;
          case '<': return leftValue < rightValue;
          case '>=': return leftValue >= rightValue;
          case '<=': return leftValue <= rightValue;
          case '==': return leftValue === rightValue;
          case '!=': return leftValue !== rightValue;
          default: return false;
        }
      }
      default:
        return false;
    }
  }

  /**
   * Resolve a series reference to actual values
   */
  private resolveSeries(ref: string): number[] {
    // Check if it's a cached indicator
    for (const [key, values] of Array.from(this.indicators.entries())) {
      if (ref.includes(key) || key.toLowerCase().includes(ref.toLowerCase())) {
        return values;
      }
    }

    // Check for inline indicator calls like SMA(14)
    const smaMatch = ref.match(/SMA\s*\(\s*(\d+)\s*\)/i);
    if (smaMatch) {
      const period = parseInt(smaMatch[1], 10);
      const key = `SMA_${period}`;
      if (!this.indicators.has(key)) {
        this.indicators.set(key, NinjaIndicatorCalculator.SMA(this.Close, period));
      }
      return this.indicators.get(key)!;
    }

    const emaMatch = ref.match(/EMA\s*\(\s*(\d+)\s*\)/i);
    if (emaMatch) {
      const period = parseInt(emaMatch[1], 10);
      const key = `EMA_${period}`;
      if (!this.indicators.has(key)) {
        this.indicators.set(key, NinjaIndicatorCalculator.EMA(this.Close, period));
      }
      return this.indicators.get(key)!;
    }

    // Price series
    if (ref.toLowerCase().includes('close')) return this.Close;
    if (ref.toLowerCase().includes('open')) return this.Open;
    if (ref.toLowerCase().includes('high')) return this.High;
    if (ref.toLowerCase().includes('low')) return this.Low;

    // Constant value
    const num = parseFloat(ref);
    if (!isNaN(num)) {
      return new Array(this.data.length).fill(num);
    }

    return this.Close; // Default fallback
  }

  /**
   * Resolve a value at current bar
   */
  private resolveValue(ref: string): number {
    // Check for [n] indexing
    const indexMatch = ref.match(/\[(\d+)\]/);
    const barsAgo = indexMatch ? parseInt(indexMatch[1], 10) : 0;
    const baseRef = ref.replace(/\[\d+\]/, '').trim();

    const series = this.resolveSeries(baseRef);
    const idx = this.currentBar - barsAgo;
    
    if (idx >= 0 && idx < series.length) {
      return series[idx];
    }
    
    return NaN;
  }

  /**
   * Execute a trading order
   */
  private executeOrder(order: NinjaScriptOrder, bar: OHLCV): void {
    const price = bar.close;
    const slippage = this.config.slippage;
    const commission = this.config.commission;

    switch (order.type) {
      case 'EnterLong':
      case 'EnterLongLimit':
        if (this.position <= 0) {
          // Close any short position first
          if (this.position < 0) {
            this.closePosition(price + slippage, 'Reverse to long');
          }
          // Enter long
          this.enterPosition('long', price + slippage, order.quantity, order.signalName);
        }
        break;

      case 'EnterShort':
      case 'EnterShortLimit':
        if (this.position >= 0) {
          // Close any long position first
          if (this.position > 0) {
            this.closePosition(price - slippage, 'Reverse to short');
          }
          // Enter short
          this.enterPosition('short', price - slippage, order.quantity, order.signalName);
        }
        break;

      case 'ExitLong':
      case 'ExitLongLimit':
        if (this.position > 0) {
          this.closePosition(price - slippage, order.signalName || 'Exit signal');
        }
        break;

      case 'ExitShort':
      case 'ExitShortLimit':
        if (this.position < 0) {
          this.closePosition(price + slippage, order.signalName || 'Exit signal');
        }
        break;
    }
  }

  /**
   * Enter a new position
   */
  private enterPosition(side: 'long' | 'short', price: number, quantity?: number, signalName?: string): void {
    const qty = quantity || this.calculatePositionSize(price);
    const commission = this.config.commission * qty;

    this.position = side === 'long' ? qty : -qty;
    this.positionPrice = price;
    this.equity -= commission;

    const trade: NinjaTradeRecord = {
      id: `trade_${this.trades.length + 1}`,
      entryTime: this.data[this.currentBar].timestamp,
      symbol: this.symbol,
      side,
      entryPrice: price,
      quantity: qty,
      commission,
      slippage: this.config.slippage,
      orderType: 'market',
      status: 'open',
      signalName,
      entryReason: signalName || `${side === 'long' ? 'EnterLong' : 'EnterShort'}`,
    };

    this.trades.push(trade);
  }

  /**
   * Close the current position
   */
  private closePosition(price: number, reason: string): void {
    if (this.position === 0) return;

    const lastTrade = this.trades[this.trades.length - 1];
    if (!lastTrade || lastTrade.status === 'closed') return;

    const qty = Math.abs(this.position);
    const commission = this.config.commission * qty;
    
    let pnl: number;
    if (this.position > 0) {
      // Long position
      pnl = (price - this.positionPrice) * qty;
    } else {
      // Short position
      pnl = (this.positionPrice - price) * qty;
    }

    pnl -= commission + lastTrade.commission;

    const exitBar = this.currentBar < this.data.length ? this.data[this.currentBar] : this.data[this.data.length - 1];
    lastTrade.exitTime = exitBar?.timestamp || Date.now();
    lastTrade.exitPrice = price;
    lastTrade.pnl = pnl;
    lastTrade.pnlPercent = (pnl / (this.positionPrice * qty)) * 100;
    lastTrade.status = 'closed';
    lastTrade.exitReason = reason;
    lastTrade.commission += commission;

    this.equity += pnl + lastTrade.commission; // Add back commission since it was already deducted
    this.position = 0;
    this.positionPrice = 0;
  }

  /**
   * Check stop loss and profit target
   */
  private checkStopTarget(bar: OHLCV): void {
    if (this.position === 0) return;

    const tickSize = this.config.tickSize;
    const entryPrice = this.positionPrice;

    if (this.position > 0) {
      // Long position
      if (this.stopLossTicks > 0) {
        const stopPrice = entryPrice - (this.stopLossTicks * tickSize);
        if (bar.low <= stopPrice) {
          this.closePosition(stopPrice, 'Stop Loss');
          return;
        }
      }
      if (this.profitTargetTicks > 0) {
        const targetPrice = entryPrice + (this.profitTargetTicks * tickSize);
        if (bar.high >= targetPrice) {
          this.closePosition(targetPrice, 'Profit Target');
          return;
        }
      }
    } else {
      // Short position
      if (this.stopLossTicks > 0) {
        const stopPrice = entryPrice + (this.stopLossTicks * tickSize);
        if (bar.high >= stopPrice) {
          this.closePosition(stopPrice, 'Stop Loss');
          return;
        }
      }
      if (this.profitTargetTicks > 0) {
        const targetPrice = entryPrice - (this.profitTargetTicks * tickSize);
        if (bar.low <= targetPrice) {
          this.closePosition(targetPrice, 'Profit Target');
          return;
        }
      }
    }
  }

  /**
   * Calculate position size based on config
   */
  private calculatePositionSize(price: number): number {
    if (this.config.positionSizeType === 'fixed') {
      return this.config.positionSize;
    }
    // Percent of equity
    const value = this.equity * (this.config.positionSize / 100);
    return Math.floor(value / price);
  }

  /**
   * Record equity at current bar
   */
  private recordEquity(timestamp: number): void {
    let currentEquity = this.equity;

    // Add unrealized P&L if in position
    if (this.position !== 0) {
      const currentPrice = this.Close[this.currentBar];
      const unrealizedPnl = this.position > 0
        ? (currentPrice - this.positionPrice) * this.position
        : (this.positionPrice - currentPrice) * Math.abs(this.position);
      currentEquity += unrealizedPnl;
    }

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
      timestamp,
      equity: currentEquity,
      drawdown,
      drawdownPercent,
    });
  }

  /**
   * Generate final backtest result
   */
  private generateResult(): NinjaBacktestResult {
    const closedTrades = this.trades.filter(t => t.status === 'closed');
    const winningTrades = closedTrades.filter(t => (t.pnl || 0) > 0);
    const losingTrades = closedTrades.filter(t => (t.pnl || 0) <= 0);

    const totalPnl = closedTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const totalCommission = this.trades.reduce((sum, t) => sum + t.commission, 0);
    const totalSlippage = this.trades.reduce((sum, t) => sum + t.slippage * t.quantity, 0);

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
      parseResult: this.parseResult,
    };
  }
}

/**
 * Run a NinjaScript backtest
 */
export function runNinjaScriptBacktest(
  code: string,
  data: OHLCV[],
  symbol: string,
  config: NinjaBacktestConfig
): NinjaBacktestResult {
  const engine = new NinjaScriptEngine(data, code, symbol, config);
  return engine.run();
}
