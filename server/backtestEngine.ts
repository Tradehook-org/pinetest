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
  orderType: 'market' | 'limit' | 'stop' | 'stop_limit';
  status: 'open' | 'closed';
  entryReason?: string;
  exitReason?: string;
}

// Pending order for limit/stop orders
export interface PendingOrder {
  id: string;
  type: 'entry' | 'exit';
  side: 'long' | 'short';
  orderType: 'limit' | 'stop' | 'stop_limit';
  price: number;           // Trigger/limit price
  stopPrice?: number;      // For stop_limit orders
  quantity?: number;
  condition: string;
  createdAt: number;
  expiresAt?: number;      // For GTD orders
  linkedTradeId?: string;  // For exit orders, links to the entry trade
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
  
  // Pending orders for limit/stop execution
  private pendingOrders: PendingOrder[];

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
    this.pendingOrders = [];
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

    // First, check and execute any pending limit/stop orders
    this.processPendingOrders(index);

    // Check for entry signals
    for (const signal of this.parseResult.signals) {
      if (signal.type === 'entry') {
        if (this.evaluateCondition(signal.condition, index)) {
          if (signal.orderType === 'market') {
            this.executeEntry(index, signal);
          } else {
            // Create pending order for limit/stop
            this.createPendingOrder(index, signal);
          }
        }
      } else if (signal.type === 'exit') {
        if (this.evaluateCondition(signal.condition, index)) {
          if (signal.orderType === 'market') {
            this.executeExit(index, signal);
          } else {
            // Create pending exit order
            this.createPendingOrder(index, signal);
          }
        }
      }
    }

    // Update equity curve
    this.updateEquity(index);
  }

  private processPendingOrders(index: number): void {
    const bar = this.data[index];
    const ordersToRemove: string[] = [];

    for (const order of this.pendingOrders) {
      // Check if order has expired
      if (order.expiresAt && bar.timestamp > order.expiresAt) {
        ordersToRemove.push(order.id);
        continue;
      }

      let triggered = false;
      let executionPrice = order.price;

      if (order.orderType === 'limit') {
        // Limit order: execute when price reaches or crosses the limit price
        if (order.type === 'entry') {
          if (order.side === 'long') {
            // Buy limit: execute when price drops to or below limit
            triggered = bar.low <= order.price;
            executionPrice = Math.min(bar.open, order.price);
          } else {
            // Sell limit (short entry): execute when price rises to or above limit
            triggered = bar.high >= order.price;
            executionPrice = Math.max(bar.open, order.price);
          }
        } else {
          // Exit limit orders
          if (order.side === 'long') {
            // Take profit for long: sell when price rises to limit
            triggered = bar.high >= order.price;
            executionPrice = Math.max(bar.open, order.price);
          } else {
            // Take profit for short: buy when price drops to limit
            triggered = bar.low <= order.price;
            executionPrice = Math.min(bar.open, order.price);
          }
        }
      } else if (order.orderType === 'stop') {
        // Stop order: execute when price reaches or crosses the stop price
        if (order.type === 'entry') {
          if (order.side === 'long') {
            // Buy stop: execute when price rises to or above stop
            triggered = bar.high >= order.price;
            executionPrice = Math.max(bar.open, order.price);
          } else {
            // Sell stop (short entry): execute when price drops to or below stop
            triggered = bar.low <= order.price;
            executionPrice = Math.min(bar.open, order.price);
          }
        } else {
          // Exit stop orders (stop loss)
          if (order.side === 'long') {
            // Stop loss for long: sell when price drops to stop
            triggered = bar.low <= order.price;
            executionPrice = Math.min(bar.open, order.price);
          } else {
            // Stop loss for short: buy when price rises to stop
            triggered = bar.high >= order.price;
            executionPrice = Math.max(bar.open, order.price);
          }
        }
      } else if (order.orderType === 'stop_limit') {
        // Stop-limit: first check if stop is triggered, then use limit price
        const stopTriggered = order.side === 'long' 
          ? bar.high >= order.price 
          : bar.low <= order.price;
        
        if (stopTriggered && order.stopPrice) {
          // Now check if limit can be filled
          if (order.side === 'long') {
            triggered = bar.low <= order.stopPrice;
            executionPrice = Math.min(bar.open, order.stopPrice);
          } else {
            triggered = bar.high >= order.stopPrice;
            executionPrice = Math.max(bar.open, order.stopPrice);
          }
        }
      }

      if (triggered) {
        if (order.type === 'entry') {
          this.executeEntryAtPrice(index, order, executionPrice);
        } else {
          this.executeExitAtPrice(index, order, executionPrice);
        }
        ordersToRemove.push(order.id);
      }
    }

    // Remove executed or expired orders
    this.pendingOrders = this.pendingOrders.filter(o => !ordersToRemove.includes(o.id));
  }

  private createPendingOrder(index: number, signal: ParsedSignal): void {
    const bar = this.data[index];
    
    // Parse the price from the signal
    let price = bar.close; // Default to current close
    if (signal.price) {
      // Try to evaluate the price expression
      const priceValue = this.evaluatePriceExpression(signal.price, index);
      if (priceValue !== null) {
        price = priceValue;
      }
    }

    const pendingOrder: PendingOrder = {
      id: `pending_${signal.id}_${index}`,
      type: signal.type,
      side: signal.side,
      orderType: signal.orderType as 'limit' | 'stop' | 'stop_limit',
      price,
      condition: signal.condition,
      createdAt: bar.timestamp,
    };

    // For exit orders, link to the current open trade
    if (signal.type === 'exit' && this.position !== 0) {
      const openTrade = this.trades.find(t => t.status === 'open');
      if (openTrade) {
        pendingOrder.linkedTradeId = openTrade.id;
        pendingOrder.side = openTrade.side;
      }
    }

    // Check if we already have a similar pending order
    const existingOrder = this.pendingOrders.find(
      o => o.id.startsWith(`pending_${signal.id}_`)
    );
    if (!existingOrder) {
      this.pendingOrders.push(pendingOrder);
    }
  }

  private evaluatePriceExpression(expr: string, index: number): number | null {
    const bar = this.data[index];
    
    // Handle simple price references
    switch (expr.trim()) {
      case 'close': return bar.close;
      case 'open': return bar.open;
      case 'high': return bar.high;
      case 'low': return bar.low;
    }

    // Handle indicator references
    if (this.indicators.has(expr.trim())) {
      const series = this.indicators.get(expr.trim())!;
      return series[index];
    }

    // Handle simple arithmetic (e.g., close - 10, close * 0.99)
    const arithmeticMatch = expr.match(/([\w.]+)\s*([+\-*/])\s*([\d.]+)/);
    if (arithmeticMatch) {
      const baseValue = this.evaluatePriceExpression(arithmeticMatch[1], index);
      const operator = arithmeticMatch[2];
      const operand = parseFloat(arithmeticMatch[3]);
      
      if (baseValue !== null) {
        switch (operator) {
          case '+': return baseValue + operand;
          case '-': return baseValue - operand;
          case '*': return baseValue * operand;
          case '/': return baseValue / operand;
        }
      }
    }

    // Try parsing as a number
    const numValue = parseFloat(expr);
    if (!isNaN(numValue)) {
      return numValue;
    }

    return null;
  }

  private executeEntryAtPrice(index: number, order: PendingOrder, price: number): void {
    const bar = this.data[index];
    
    // Check pyramiding limit
    if (order.side === 'long' && this.position > 0) {
      if (this.trades.filter(t => t.status === 'open' && t.side === 'long').length >= this.config.pyramiding) {
        return;
      }
    }
    if (order.side === 'short' && this.position < 0) {
      if (this.trades.filter(t => t.status === 'open' && t.side === 'short').length >= this.config.pyramiding) {
        return;
      }
    }

    // Close opposite position first
    if ((order.side === 'long' && this.position < 0) || (order.side === 'short' && this.position > 0)) {
      this.closePosition(index, price, 'Reverse position');
    }

    // Calculate position size
    let quantity: number;
    if (order.quantity) {
      quantity = order.quantity;
    } else if (this.config.positionSizeType === 'percent') {
      quantity = Math.floor((this.equity * this.config.positionSize / 100) / price);
    } else {
      quantity = this.config.positionSize;
    }

    if (quantity <= 0) return;

    // Apply slippage for stop orders (limit orders get exact price)
    let entryPrice = price;
    if (order.orderType === 'stop') {
      if (order.side === 'long') {
        entryPrice += this.config.slippage;
      } else {
        entryPrice -= this.config.slippage;
      }
    }

    // Calculate commission
    const commission = this.config.commission * quantity;

    // Create trade record
    const trade: TradeRecord = {
      id: order.id.replace('pending_', ''),
      entryTime: bar.timestamp,
      symbol: this.symbol,
      side: order.side,
      entryPrice,
      quantity,
      commission,
      slippage: order.orderType === 'stop' ? this.config.slippage * quantity : 0,
      orderType: order.orderType,
      status: 'open',
      entryReason: `${order.orderType.toUpperCase()} @ ${price.toFixed(2)}`,
    };

    this.trades.push(trade);
    this.position = order.side === 'long' ? quantity : -quantity;
    this.positionPrice = entryPrice;
    this.equity -= commission;
  }

  private executeExitAtPrice(index: number, order: PendingOrder, price: number): void {
    if (this.position === 0) return;

    const bar = this.data[index];
    
    // Apply slippage for stop orders
    let exitPrice = price;
    if (order.orderType === 'stop') {
      if (order.side === 'long') {
        exitPrice -= this.config.slippage;
      } else {
        exitPrice += this.config.slippage;
      }
    }

    const openTrades = order.linkedTradeId 
      ? this.trades.filter(t => t.id === order.linkedTradeId && t.status === 'open')
      : this.trades.filter(t => t.status === 'open');

    for (const trade of openTrades) {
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
      trade.exitReason = `${order.orderType.toUpperCase()} @ ${price.toFixed(2)}`;

      // Update equity
      this.equity += pnl;
    }

    this.position = 0;
    this.positionPrice = 0;
  }

  private evaluateCondition(condition: string, index: number): boolean {
    if (condition === 'true') return true;
    if (condition === 'false') return false;

    // Parse compound conditions with 'and'
    if (condition.includes(' and ')) {
      const parts = condition.split(' and ');
      return parts.every(part => this.evaluateCondition(part.trim(), index));
    }

    // Parse compound conditions with 'or'
    if (condition.includes(' or ')) {
      const parts = condition.split(' or ');
      return parts.some(part => this.evaluateCondition(part.trim(), index));
    }

    // Parse crossover conditions - supports both indicator series and numeric thresholds
    const crossoverMatch = condition.match(/crossover\(([^,]+),\s*([^)]+)\)/);
    if (crossoverMatch) {
      const series1Name = crossoverMatch[1].trim();
      const series2Value = crossoverMatch[2].trim();
      const series1 = this.getSeriesValue(series1Name);
      
      // Check if series2 is a numeric threshold
      const numericThreshold = parseFloat(series2Value);
      if (!isNaN(numericThreshold)) {
        // Crossover with numeric threshold: series crosses above the number
        if (series1 && index > 0 && !isNaN(series1[index]) && !isNaN(series1[index - 1])) {
          return series1[index] > numericThreshold && series1[index - 1] <= numericThreshold;
        }
        return false;
      }
      
      // Otherwise, it's a crossover between two series
      const series2 = this.getSeriesValue(series2Value);
      if (series1 && series2) {
        return IndicatorCalculator.crossover(series1, series2, index);
      }
    }

    // Parse crossunder conditions - supports both indicator series and numeric thresholds
    const crossunderMatch = condition.match(/crossunder\(([^,]+),\s*([^)]+)\)/);
    if (crossunderMatch) {
      const series1Name = crossunderMatch[1].trim();
      const series2Value = crossunderMatch[2].trim();
      const series1 = this.getSeriesValue(series1Name);
      
      // Check if series2 is a numeric threshold
      const numericThreshold = parseFloat(series2Value);
      if (!isNaN(numericThreshold)) {
        // Crossunder with numeric threshold: series crosses below the number
        if (series1 && index > 0 && !isNaN(series1[index]) && !isNaN(series1[index - 1])) {
          return series1[index] < numericThreshold && series1[index - 1] >= numericThreshold;
        }
        return false;
      }
      
      // Otherwise, it's a crossunder between two series
      const series2 = this.getSeriesValue(series2Value);
      if (series1 && series2) {
        return IndicatorCalculator.crossunder(series1, series2, index);
      }
    }

    // Parse comparison conditions (e.g., rsi > 70, close > ema200)
    const comparisonMatch = condition.match(/(\w+)\s*(>|<|>=|<=|==|!=)\s*([\w.]+)/);
    if (comparisonMatch) {
      const varName = comparisonMatch[1];
      const operator = comparisonMatch[2];
      const rightValue = comparisonMatch[3];
      
      // Get left side value
      const leftSeries = this.indicators.get(varName) || this.getSeriesValue(varName);
      if (!leftSeries || isNaN(leftSeries[index])) return false;
      
      // Get right side value (could be numeric or another indicator)
      let rightNumeric = parseFloat(rightValue);
      if (isNaN(rightNumeric)) {
        // It's an indicator name
        const rightSeries = this.indicators.get(rightValue) || this.getSeriesValue(rightValue);
        if (!rightSeries || isNaN(rightSeries[index])) return false;
        rightNumeric = rightSeries[index];
      }
      
      switch (operator) {
        case '>': return leftSeries[index] > rightNumeric;
        case '<': return leftSeries[index] < rightNumeric;
        case '>=': return leftSeries[index] >= rightNumeric;
        case '<=': return leftSeries[index] <= rightNumeric;
        case '==': return leftSeries[index] === rightNumeric;
        case '!=': return leftSeries[index] !== rightNumeric;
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
