/**
 * Performance Metrics Calculator
 * Calculates comprehensive trading performance statistics
 */

import { BacktestResult, TradeRecord, EquityPoint } from './backtestEngine';

export interface PerformanceMetrics {
  // Basic metrics
  totalPnl: number;
  totalPnlPercent: number;
  roi: number;
  
  // Trade statistics
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  
  // Profit metrics
  grossProfit: number;
  grossLoss: number;
  profitFactor: number;
  averageWin: number;
  averageLoss: number;
  averageTrade: number;
  largestWin: number;
  largestLoss: number;
  
  // Risk metrics
  maxDrawdown: number;
  maxDrawdownPercent: number;
  sharpeRatio: number;
  sortinoRatio: number;
  calmarRatio: number;
  
  // Streak analysis
  longestWinStreak: number;
  longestLoseStreak: number;
  currentStreak: number;
  currentStreakType: 'win' | 'lose' | 'none';
  
  // Time-based metrics
  averageHoldingPeriod: number; // in days
  averageWinHoldingPeriod: number;
  averageLossHoldingPeriod: number;
  
  // Monthly breakdown
  monthlyReturns: MonthlyReturn[];
  yearlyReturns: YearlyReturn[];
  
  // Additional stats
  expectancy: number;
  payoffRatio: number;
  recoveryFactor: number;
  ulcerIndex: number;
}

export interface MonthlyReturn {
  year: number;
  month: number;
  pnl: number;
  pnlPercent: number;
  trades: number;
  winRate: number;
}

export interface YearlyReturn {
  year: number;
  pnl: number;
  pnlPercent: number;
  trades: number;
  winRate: number;
  maxDrawdown: number;
}

export interface TradeDistribution {
  range: string;
  count: number;
  percentage: number;
}

export function calculateMetrics(result: BacktestResult, initialCapital: number): PerformanceMetrics {
  const closedTrades = result.trades.filter(t => t.status === 'closed');
  const winningTrades = closedTrades.filter(t => (t.pnl || 0) > 0);
  const losingTrades = closedTrades.filter(t => (t.pnl || 0) <= 0);

  // Basic calculations
  const grossProfit = winningTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
  const grossLoss = Math.abs(losingTrades.reduce((sum, t) => sum + (t.pnl || 0), 0));
  const totalPnl = result.totalPnl;
  const totalPnlPercent = (totalPnl / initialCapital) * 100;
  const roi = ((result.finalEquity - initialCapital) / initialCapital) * 100;

  // Trade statistics
  const winRate = closedTrades.length > 0 ? (winningTrades.length / closedTrades.length) * 100 : 0;
  const averageWin = winningTrades.length > 0 ? grossProfit / winningTrades.length : 0;
  const averageLoss = losingTrades.length > 0 ? grossLoss / losingTrades.length : 0;
  const averageTrade = closedTrades.length > 0 ? totalPnl / closedTrades.length : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;

  // Largest win/loss
  const largestWin = winningTrades.length > 0 ? Math.max(...winningTrades.map(t => t.pnl || 0)) : 0;
  const largestLoss = losingTrades.length > 0 ? Math.abs(Math.min(...losingTrades.map(t => t.pnl || 0))) : 0;

  // Streak analysis
  const { longestWinStreak, longestLoseStreak, currentStreak, currentStreakType } = calculateStreaks(closedTrades);

  // Holding period analysis
  const holdingPeriods = calculateHoldingPeriods(closedTrades);

  // Risk metrics
  const dailyReturns = calculateDailyReturns(result.equityCurve);
  const sharpeRatio = calculateSharpeRatio(dailyReturns);
  const sortinoRatio = calculateSortinoRatio(dailyReturns);
  const calmarRatio = result.maxDrawdownPercent > 0 ? (roi / result.maxDrawdownPercent) : 0;

  // Monthly and yearly breakdowns
  const monthlyReturns = calculateMonthlyReturns(closedTrades, initialCapital);
  const yearlyReturns = calculateYearlyReturns(closedTrades, result.equityCurve, initialCapital);

  // Additional metrics
  const payoffRatio = averageLoss > 0 ? averageWin / averageLoss : averageWin > 0 ? Infinity : 0;
  const expectancy = (winRate / 100) * averageWin - ((100 - winRate) / 100) * averageLoss;
  const recoveryFactor = result.maxDrawdown > 0 ? totalPnl / result.maxDrawdown : 0;
  const ulcerIndex = calculateUlcerIndex(result.equityCurve);

  return {
    totalPnl,
    totalPnlPercent,
    roi,
    totalTrades: closedTrades.length,
    winningTrades: winningTrades.length,
    losingTrades: losingTrades.length,
    winRate,
    grossProfit,
    grossLoss,
    profitFactor,
    averageWin,
    averageLoss,
    averageTrade,
    largestWin,
    largestLoss,
    maxDrawdown: result.maxDrawdown,
    maxDrawdownPercent: result.maxDrawdownPercent,
    sharpeRatio,
    sortinoRatio,
    calmarRatio,
    longestWinStreak,
    longestLoseStreak,
    currentStreak,
    currentStreakType,
    averageHoldingPeriod: holdingPeriods.average,
    averageWinHoldingPeriod: holdingPeriods.averageWin,
    averageLossHoldingPeriod: holdingPeriods.averageLoss,
    monthlyReturns,
    yearlyReturns,
    expectancy,
    payoffRatio,
    recoveryFactor,
    ulcerIndex,
  };
}

function calculateStreaks(trades: TradeRecord[]): {
  longestWinStreak: number;
  longestLoseStreak: number;
  currentStreak: number;
  currentStreakType: 'win' | 'lose' | 'none';
} {
  let longestWinStreak = 0;
  let longestLoseStreak = 0;
  let currentWinStreak = 0;
  let currentLoseStreak = 0;

  for (const trade of trades) {
    if ((trade.pnl || 0) > 0) {
      currentWinStreak++;
      currentLoseStreak = 0;
      longestWinStreak = Math.max(longestWinStreak, currentWinStreak);
    } else {
      currentLoseStreak++;
      currentWinStreak = 0;
      longestLoseStreak = Math.max(longestLoseStreak, currentLoseStreak);
    }
  }

  return {
    longestWinStreak,
    longestLoseStreak,
    currentStreak: currentWinStreak > 0 ? currentWinStreak : currentLoseStreak,
    currentStreakType: currentWinStreak > 0 ? 'win' : currentLoseStreak > 0 ? 'lose' : 'none',
  };
}

function calculateHoldingPeriods(trades: TradeRecord[]): {
  average: number;
  averageWin: number;
  averageLoss: number;
} {
  const msPerDay = 24 * 60 * 60 * 1000;
  
  const allPeriods: number[] = [];
  const winPeriods: number[] = [];
  const lossPeriods: number[] = [];

  for (const trade of trades) {
    if (trade.exitTime) {
      const period = (trade.exitTime - trade.entryTime) / msPerDay;
      allPeriods.push(period);
      
      if ((trade.pnl || 0) > 0) {
        winPeriods.push(period);
      } else {
        lossPeriods.push(period);
      }
    }
  }

  return {
    average: allPeriods.length > 0 ? allPeriods.reduce((a, b) => a + b, 0) / allPeriods.length : 0,
    averageWin: winPeriods.length > 0 ? winPeriods.reduce((a, b) => a + b, 0) / winPeriods.length : 0,
    averageLoss: lossPeriods.length > 0 ? lossPeriods.reduce((a, b) => a + b, 0) / lossPeriods.length : 0,
  };
}

function calculateDailyReturns(equityCurve: EquityPoint[]): number[] {
  const returns: number[] = [];
  
  for (let i = 1; i < equityCurve.length; i++) {
    const prevEquity = equityCurve[i - 1].equity;
    const currEquity = equityCurve[i].equity;
    if (prevEquity > 0) {
      returns.push((currEquity - prevEquity) / prevEquity);
    }
  }
  
  return returns;
}

function calculateSharpeRatio(returns: number[], riskFreeRate: number = 0.02): number {
  if (returns.length < 2) return 0;
  
  const dailyRiskFree = riskFreeRate / 252;
  const excessReturns = returns.map(r => r - dailyRiskFree);
  
  const mean = excessReturns.reduce((a, b) => a + b, 0) / excessReturns.length;
  const variance = excessReturns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / excessReturns.length;
  const stdDev = Math.sqrt(variance);
  
  if (stdDev === 0) return 0;
  
  // Annualize
  return (mean / stdDev) * Math.sqrt(252);
}

function calculateSortinoRatio(returns: number[], riskFreeRate: number = 0.02): number {
  if (returns.length < 2) return 0;
  
  const dailyRiskFree = riskFreeRate / 252;
  const excessReturns = returns.map(r => r - dailyRiskFree);
  
  const mean = excessReturns.reduce((a, b) => a + b, 0) / excessReturns.length;
  
  // Calculate downside deviation (only negative returns)
  const negativeReturns = excessReturns.filter(r => r < 0);
  if (negativeReturns.length === 0) return mean > 0 ? Infinity : 0;
  
  const downsideVariance = negativeReturns.reduce((sum, r) => sum + Math.pow(r, 2), 0) / negativeReturns.length;
  const downsideDeviation = Math.sqrt(downsideVariance);
  
  if (downsideDeviation === 0) return 0;
  
  // Annualize
  return (mean / downsideDeviation) * Math.sqrt(252);
}

function calculateUlcerIndex(equityCurve: EquityPoint[]): number {
  if (equityCurve.length < 2) return 0;
  
  const drawdownSquares: number[] = [];
  
  for (const point of equityCurve) {
    drawdownSquares.push(Math.pow(point.drawdownPercent, 2));
  }
  
  const avgSquare = drawdownSquares.reduce((a, b) => a + b, 0) / drawdownSquares.length;
  return Math.sqrt(avgSquare);
}

function calculateMonthlyReturns(trades: TradeRecord[], initialCapital: number): MonthlyReturn[] {
  const monthlyData = new Map<string, { pnl: number; trades: TradeRecord[] }>();
  
  for (const trade of trades) {
    if (!trade.exitTime) continue;
    
    const date = new Date(trade.exitTime);
    const key = `${date.getFullYear()}-${date.getMonth() + 1}`;
    
    if (!monthlyData.has(key)) {
      monthlyData.set(key, { pnl: 0, trades: [] });
    }
    
    const data = monthlyData.get(key)!;
    data.pnl += trade.pnl || 0;
    data.trades.push(trade);
  }
  
  const results: MonthlyReturn[] = [];
  
  for (const [key, data] of Array.from(monthlyData)) {
    const [year, month] = key.split('-').map(Number);
    const winningTrades = data.trades.filter((t: TradeRecord) => (t.pnl || 0) > 0);
    
    results.push({
      year,
      month,
      pnl: data.pnl,
      pnlPercent: (data.pnl / initialCapital) * 100,
      trades: data.trades.length,
      winRate: data.trades.length > 0 ? (winningTrades.length / data.trades.length) * 100 : 0,
    });
  }
  
  return results.sort((a, b) => {
    if (a.year !== b.year) return a.year - b.year;
    return a.month - b.month;
  });
}

function calculateYearlyReturns(
  trades: TradeRecord[],
  equityCurve: EquityPoint[],
  initialCapital: number
): YearlyReturn[] {
  const yearlyData = new Map<number, { pnl: number; trades: TradeRecord[]; equityPoints: EquityPoint[] }>();
  
  for (const trade of trades) {
    if (!trade.exitTime) continue;
    
    const year = new Date(trade.exitTime).getFullYear();
    
    if (!yearlyData.has(year)) {
      yearlyData.set(year, { pnl: 0, trades: [], equityPoints: [] });
    }
    
    const data = yearlyData.get(year)!;
    data.pnl += trade.pnl || 0;
    data.trades.push(trade);
  }
  
  // Add equity points to yearly data
  for (const point of equityCurve) {
    const year = new Date(point.timestamp).getFullYear();
    if (yearlyData.has(year)) {
      yearlyData.get(year)!.equityPoints.push(point);
    }
  }
  
  const results: YearlyReturn[] = [];
  
  for (const [year, data] of Array.from(yearlyData)) {
    const winningTrades = data.trades.filter((t: TradeRecord) => (t.pnl || 0) > 0);
    const maxDrawdown = data.equityPoints.length > 0 
      ? Math.max(...data.equityPoints.map((p: EquityPoint) => p.drawdownPercent))
      : 0;
    
    results.push({
      year,
      pnl: data.pnl,
      pnlPercent: (data.pnl / initialCapital) * 100,
      trades: data.trades.length,
      winRate: data.trades.length > 0 ? (winningTrades.length / data.trades.length) * 100 : 0,
      maxDrawdown,
    });
  }
  
  return results.sort((a, b) => a.year - b.year);
}

export function getTradeDistribution(trades: TradeRecord[]): TradeDistribution[] {
  const closedTrades = trades.filter(t => t.status === 'closed' && t.pnl !== undefined);
  
  if (closedTrades.length === 0) {
    return [];
  }
  
  const pnls = closedTrades.map(t => t.pnl!);
  const min = Math.min(...pnls);
  const max = Math.max(...pnls);
  
  // Create 10 buckets
  const bucketCount = 10;
  const range = max - min;
  const bucketSize = range / bucketCount;
  
  const buckets: number[] = new Array(bucketCount).fill(0);
  
  for (const pnl of pnls) {
    let bucketIndex = Math.floor((pnl - min) / bucketSize);
    if (bucketIndex >= bucketCount) bucketIndex = bucketCount - 1;
    buckets[bucketIndex]++;
  }
  
  return buckets.map((count, i) => {
    const rangeStart = min + i * bucketSize;
    const rangeEnd = min + (i + 1) * bucketSize;
    
    return {
      range: `$${rangeStart.toFixed(0)} - $${rangeEnd.toFixed(0)}`,
      count,
      percentage: (count / closedTrades.length) * 100,
    };
  });
}

export function formatMetricsForDisplay(metrics: PerformanceMetrics): Record<string, string> {
  return {
    'Total P&L': `$${metrics.totalPnl.toFixed(2)}`,
    'ROI': `${metrics.roi.toFixed(2)}%`,
    'Total Trades': metrics.totalTrades.toString(),
    'Win Rate': `${metrics.winRate.toFixed(1)}%`,
    'Profit Factor': metrics.profitFactor === Infinity ? '∞' : metrics.profitFactor.toFixed(2),
    'Average Win': `$${metrics.averageWin.toFixed(2)}`,
    'Average Loss': `$${metrics.averageLoss.toFixed(2)}`,
    'Largest Win': `$${metrics.largestWin.toFixed(2)}`,
    'Largest Loss': `$${metrics.largestLoss.toFixed(2)}`,
    'Max Drawdown': `$${metrics.maxDrawdown.toFixed(2)} (${metrics.maxDrawdownPercent.toFixed(2)}%)`,
    'Sharpe Ratio': metrics.sharpeRatio.toFixed(2),
    'Sortino Ratio': metrics.sortinoRatio.toFixed(2),
    'Longest Win Streak': metrics.longestWinStreak.toString(),
    'Longest Lose Streak': metrics.longestLoseStreak.toString(),
    'Avg Holding Period': `${metrics.averageHoldingPeriod.toFixed(1)} days`,
    'Expectancy': `$${metrics.expectancy.toFixed(2)}`,
    'Payoff Ratio': metrics.payoffRatio === Infinity ? '∞' : metrics.payoffRatio.toFixed(2),
  };
}
