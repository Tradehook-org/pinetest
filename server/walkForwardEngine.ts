/**
 * Walk-Forward Optimization Engine
 * 
 * Implements walk-forward analysis to validate strategy parameters
 * and detect overfitting by testing optimized parameters on
 * out-of-sample data.
 */

import { BacktestEngine, BacktestConfig, BacktestResult } from './backtestEngine';
import { OHLCV } from './dataService';
import { parsePineScript, ParseResult } from './pineParser';

export interface WalkForwardConfig {
  // Total number of walk-forward windows
  numWindows: number;
  // Percentage of each window used for in-sample (training)
  inSampleRatio: number; // e.g., 0.7 = 70% in-sample, 30% out-of-sample
  // Parameter ranges to optimize
  parameterRanges: ParameterRange[];
  // Base backtest config
  backtestConfig: BacktestConfig;
  // Symbol being tested
  symbol: string;
}

export interface ParameterRange {
  name: string;
  min: number;
  max: number;
  step: number;
}

export interface WindowResult {
  windowIndex: number;
  // In-sample period
  inSampleStart: Date;
  inSampleEnd: Date;
  inSampleBars: number;
  // Out-of-sample period
  outOfSampleStart: Date;
  outOfSampleEnd: Date;
  outOfSampleBars: number;
  // Best parameters found in in-sample optimization
  bestParameters: Record<string, number>;
  // In-sample performance with best parameters
  inSamplePerformance: {
    roi: number;
    sharpeRatio: number;
    maxDrawdown: number;
    winRate: number;
    totalTrades: number;
    profitFactor: number;
  };
  // Out-of-sample performance with same parameters
  outOfSamplePerformance: {
    roi: number;
    sharpeRatio: number;
    maxDrawdown: number;
    winRate: number;
    totalTrades: number;
    profitFactor: number;
  };
  // Efficiency ratio: out-of-sample ROI / in-sample ROI
  efficiencyRatio: number;
}

export interface WalkForwardResult {
  windows: WindowResult[];
  // Aggregate statistics
  summary: {
    // Average efficiency ratio across all windows
    avgEfficiencyRatio: number;
    // Standard deviation of efficiency ratio
    stdEfficiencyRatio: number;
    // Percentage of windows where out-of-sample was profitable
    outOfSampleWinRate: number;
    // Combined out-of-sample ROI
    combinedOutOfSampleRoi: number;
    // Parameter stability (how consistent are optimal parameters)
    parameterStability: Record<string, { mean: number; std: number }>;
    // Overall robustness score (0-100)
    robustnessScore: number;
    // Overfitting risk assessment
    overfittingRisk: 'low' | 'medium' | 'high';
  };
  // All parameter combinations tested
  totalCombinationsTested: number;
  executionTimeMs: number;
}

export class WalkForwardEngine {
  private data: OHLCV[] = [];
  private pineCode: string = '';
  private config!: WalkForwardConfig;

  constructor() {}

  /**
   * Run walk-forward optimization
   */
  async run(
    data: OHLCV[],
    pineCode: string,
    config: WalkForwardConfig
  ): Promise<WalkForwardResult> {
    const startTime = Date.now();
    this.data = data;
    this.pineCode = pineCode;
    this.config = config;

    if (data.length === 0) {
      return this.emptyResult(startTime);
    }

    // Calculate window boundaries based on data
    const startDate = new Date(data[0].timestamp);
    const endDate = new Date(data[data.length - 1].timestamp);
    const windows = this.calculateWindows(startDate, endDate, config);
    const windowResults: WindowResult[] = [];
    let totalCombinations = 0;

    // Process each window
    for (let i = 0; i < windows.length; i++) {
      const window = windows[i];
      
      // Get data for this window
      const inSampleData = this.getDataForPeriod(window.inSampleStart, window.inSampleEnd);
      const outOfSampleData = this.getDataForPeriod(window.outOfSampleStart, window.outOfSampleEnd);

      if (inSampleData.length < 20 || outOfSampleData.length < 10) {
        continue; // Skip windows with insufficient data
      }

      // Optimize on in-sample data
      const { bestParams, bestResult, combinationsTested } = this.optimizeParameters(
        inSampleData,
        config.parameterRanges,
        config.backtestConfig,
        config.symbol
      );
      totalCombinations += combinationsTested;

      // Validate on out-of-sample data
      const outOfSampleResult = this.runBacktestWithParams(
        outOfSampleData,
        bestParams,
        config.backtestConfig,
        config.symbol
      );

      // Calculate metrics
      const inSampleMetrics = this.extractMetrics(bestResult, config.backtestConfig.initialCapital);
      const outOfSampleMetrics = this.extractMetrics(outOfSampleResult, config.backtestConfig.initialCapital);

      // Calculate efficiency ratio
      const efficiencyRatio = inSampleMetrics.roi !== 0 
        ? outOfSampleMetrics.roi / Math.abs(inSampleMetrics.roi) 
        : 0;

      windowResults.push({
        windowIndex: i,
        inSampleStart: window.inSampleStart,
        inSampleEnd: window.inSampleEnd,
        inSampleBars: inSampleData.length,
        outOfSampleStart: window.outOfSampleStart,
        outOfSampleEnd: window.outOfSampleEnd,
        outOfSampleBars: outOfSampleData.length,
        bestParameters: bestParams,
        inSamplePerformance: inSampleMetrics,
        outOfSamplePerformance: outOfSampleMetrics,
        efficiencyRatio,
      });
    }

    // Calculate summary statistics
    const summary = this.calculateSummary(windowResults, config.parameterRanges);

    return {
      windows: windowResults,
      summary,
      totalCombinationsTested: totalCombinations,
      executionTimeMs: Date.now() - startTime,
    };
  }

  /**
   * Return empty result when no data
   */
  private emptyResult(startTime: number): WalkForwardResult {
    return {
      windows: [],
      summary: {
        avgEfficiencyRatio: 0,
        stdEfficiencyRatio: 0,
        outOfSampleWinRate: 0,
        combinedOutOfSampleRoi: 0,
        parameterStability: {},
        robustnessScore: 0,
        overfittingRisk: 'high',
      },
      totalCombinationsTested: 0,
      executionTimeMs: Date.now() - startTime,
    };
  }

  /**
   * Extract performance metrics from backtest result
   */
  private extractMetrics(result: BacktestResult | null, initialCapital: number): {
    roi: number;
    sharpeRatio: number;
    maxDrawdown: number;
    winRate: number;
    totalTrades: number;
    profitFactor: number;
  } {
    if (!result) {
      return {
        roi: 0,
        sharpeRatio: 0,
        maxDrawdown: 0,
        winRate: 0,
        totalTrades: 0,
        profitFactor: 0,
      };
    }

    const roi = ((result.finalEquity - initialCapital) / initialCapital) * 100;
    const winRate = result.totalTrades > 0 
      ? (result.winningTrades / result.totalTrades) * 100 
      : 0;
    
    // Calculate Sharpe ratio from equity curve
    const returns: number[] = [];
    for (let i = 1; i < result.equityCurve.length; i++) {
      const prevEquity = result.equityCurve[i - 1].equity;
      const currEquity = result.equityCurve[i].equity;
      returns.push((currEquity - prevEquity) / prevEquity);
    }
    
    const avgReturn = returns.length > 0 
      ? returns.reduce((a, b) => a + b, 0) / returns.length 
      : 0;
    const stdReturn = returns.length > 0 
      ? Math.sqrt(returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length)
      : 1;
    const sharpeRatio = stdReturn !== 0 ? (avgReturn / stdReturn) * Math.sqrt(252) : 0;

    // Calculate profit factor
    const grossProfit = result.trades
      .filter(t => (t.pnl || 0) > 0)
      .reduce((sum, t) => sum + (t.pnl || 0), 0);
    const grossLoss = Math.abs(result.trades
      .filter(t => (t.pnl || 0) < 0)
      .reduce((sum, t) => sum + (t.pnl || 0), 0));
    const profitFactor = grossLoss !== 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;

    return {
      roi,
      sharpeRatio,
      maxDrawdown: result.maxDrawdownPercent,
      winRate,
      totalTrades: result.totalTrades,
      profitFactor: isFinite(profitFactor) ? profitFactor : 0,
    };
  }

  /**
   * Calculate window boundaries for walk-forward analysis
   */
  private calculateWindows(
    startDate: Date,
    endDate: Date,
    config: WalkForwardConfig
  ): Array<{
    inSampleStart: Date;
    inSampleEnd: Date;
    outOfSampleStart: Date;
    outOfSampleEnd: Date;
  }> {
    const windows: Array<{
      inSampleStart: Date;
      inSampleEnd: Date;
      outOfSampleStart: Date;
      outOfSampleEnd: Date;
    }> = [];

    const totalMs = endDate.getTime() - startDate.getTime();
    const windowMs = totalMs / config.numWindows;
    const inSampleMs = windowMs * config.inSampleRatio;
    const outOfSampleMs = windowMs - inSampleMs;

    for (let i = 0; i < config.numWindows; i++) {
      const windowStart = new Date(startDate.getTime() + i * windowMs);
      const inSampleEnd = new Date(windowStart.getTime() + inSampleMs);
      const outOfSampleEnd = new Date(inSampleEnd.getTime() + outOfSampleMs);

      windows.push({
        inSampleStart: windowStart,
        inSampleEnd: inSampleEnd,
        outOfSampleStart: inSampleEnd,
        outOfSampleEnd: outOfSampleEnd,
      });
    }

    return windows;
  }

  /**
   * Get data for a specific time period
   */
  private getDataForPeriod(start: Date, end: Date): OHLCV[] {
    return this.data.filter(bar => {
      const barTime = bar.timestamp;
      return barTime >= start.getTime() && barTime <= end.getTime();
    });
  }

  /**
   * Optimize parameters on given data
   */
  private optimizeParameters(
    data: OHLCV[],
    parameterRanges: ParameterRange[],
    baseConfig: BacktestConfig,
    symbol: string
  ): {
    bestParams: Record<string, number>;
    bestResult: BacktestResult | null;
    combinationsTested: number;
  } {
    // Generate all parameter combinations
    const combinations = this.generateParameterCombinations(parameterRanges);
    
    let bestParams: Record<string, number> = {};
    let bestResult: BacktestResult | null = null;
    let bestScore = -Infinity;

    for (const params of combinations) {
      // Modify Pine code with these parameters
      const modifiedCode = this.injectParameters(this.pineCode, params);
      
      // Parse and run backtest
      try {
        const parseResult = parsePineScript(modifiedCode);
        if (!parseResult.isValid) continue;

        const engine = new BacktestEngine(data, parseResult, symbol, baseConfig);
        const result = engine.run();
        
        // Score based on Sharpe ratio and ROI
        const score = this.calculateOptimizationScore(result, baseConfig.initialCapital);
        
        if (score > bestScore) {
          bestScore = score;
          bestParams = params;
          bestResult = result;
        }
      } catch (e) {
        // Skip failed backtests
        continue;
      }
    }

    return {
      bestParams: Object.keys(bestParams).length > 0 ? bestParams : this.getDefaultParams(parameterRanges),
      bestResult,
      combinationsTested: combinations.length,
    };
  }

  /**
   * Generate all parameter combinations
   */
  private generateParameterCombinations(ranges: ParameterRange[]): Record<string, number>[] {
    if (ranges.length === 0) {
      return [{}];
    }

    const combinations: Record<string, number>[] = [];
    
    const generateRecursive = (index: number, current: Record<string, number>) => {
      if (index >= ranges.length) {
        combinations.push({ ...current });
        return;
      }

      const range = ranges[index];
      for (let value = range.min; value <= range.max; value += range.step) {
        current[range.name] = value;
        generateRecursive(index + 1, current);
      }
    };

    generateRecursive(0, {});
    
    // Limit combinations to prevent excessive computation
    return combinations.slice(0, 500);
  }

  /**
   * Inject parameters into Pine Script code
   */
  private injectParameters(code: string, params: Record<string, number>): string {
    let modifiedCode = code;
    
    for (const [name, value] of Object.entries(params)) {
      // Replace input.int or input.float definitions
      const intPattern = new RegExp(
        `(${name}\\s*=\\s*input\\.int\\()\\d+`,
        'g'
      );
      const floatPattern = new RegExp(
        `(${name}\\s*=\\s*input\\.float\\()\\d+\\.?\\d*`,
        'g'
      );
      const inputPattern = new RegExp(
        `(${name}\\s*=\\s*input\\()\\d+\\.?\\d*`,
        'g'
      );
      
      modifiedCode = modifiedCode
        .replace(intPattern, `$1${Math.round(value)}`)
        .replace(floatPattern, `$1${value}`)
        .replace(inputPattern, `$1${value}`);
    }
    
    return modifiedCode;
  }

  /**
   * Calculate optimization score for a backtest result
   */
  private calculateOptimizationScore(result: BacktestResult, initialCapital: number): number {
    const roi = ((result.finalEquity - initialCapital) / initialCapital) * 100;
    const winRate = result.totalTrades > 0 
      ? (result.winningTrades / result.totalTrades) * 100 
      : 0;

    // Weighted score: prioritize ROI, then win rate, penalize drawdown
    const roiWeight = 0.5;
    const drawdownPenalty = 0.3;
    const winRateWeight = 0.2;

    const roiScore = Math.min(Math.max(roi, -100), 100) / 100; // Normalize
    const drawdownScore = 1 - Math.min(Math.abs(result.maxDrawdownPercent), 100) / 100;
    const winRateScore = winRate / 100;

    return (
      roiWeight * roiScore +
      drawdownPenalty * drawdownScore +
      winRateWeight * winRateScore
    );
  }

  /**
   * Run backtest with specific parameters
   */
  private runBacktestWithParams(
    data: OHLCV[],
    params: Record<string, number>,
    baseConfig: BacktestConfig,
    symbol: string
  ): BacktestResult | null {
    if (data.length < 10) return null;

    const modifiedCode = this.injectParameters(this.pineCode, params);
    
    try {
      const parseResult = parsePineScript(modifiedCode);
      if (!parseResult.isValid) return null;

      const engine = new BacktestEngine(data, parseResult, symbol, baseConfig);
      return engine.run();
    } catch (e) {
      return null;
    }
  }

  /**
   * Get default parameters from ranges
   */
  private getDefaultParams(ranges: ParameterRange[]): Record<string, number> {
    const params: Record<string, number> = {};
    for (const range of ranges) {
      params[range.name] = Math.round((range.min + range.max) / 2);
    }
    return params;
  }

  /**
   * Calculate summary statistics from window results
   */
  private calculateSummary(
    windows: WindowResult[],
    parameterRanges: ParameterRange[]
  ): WalkForwardResult['summary'] {
    if (windows.length === 0) {
      return {
        avgEfficiencyRatio: 0,
        stdEfficiencyRatio: 0,
        outOfSampleWinRate: 0,
        combinedOutOfSampleRoi: 0,
        parameterStability: {},
        robustnessScore: 0,
        overfittingRisk: 'high',
      };
    }

    // Calculate efficiency ratio statistics
    const efficiencyRatios = windows.map(w => w.efficiencyRatio);
    const avgEfficiency = efficiencyRatios.reduce((a, b) => a + b, 0) / efficiencyRatios.length;
    const stdEfficiency = Math.sqrt(
      efficiencyRatios.reduce((sum, r) => sum + Math.pow(r - avgEfficiency, 2), 0) / efficiencyRatios.length
    );

    // Calculate out-of-sample win rate
    const profitableWindows = windows.filter(w => w.outOfSamplePerformance.roi > 0).length;
    const outOfSampleWinRate = (profitableWindows / windows.length) * 100;

    // Calculate combined out-of-sample ROI
    const combinedRoi = windows.reduce((sum, w) => sum + w.outOfSamplePerformance.roi, 0);

    // Calculate parameter stability
    const parameterStability: Record<string, { mean: number; std: number }> = {};
    for (const range of parameterRanges) {
      const values = windows.map(w => w.bestParameters[range.name] || 0);
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const std = Math.sqrt(
        values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length
      );
      parameterStability[range.name] = { mean, std };
    }

    // Calculate robustness score (0-100)
    let robustnessScore = 0;
    
    // Factor 1: Efficiency ratio (0-40 points)
    if (avgEfficiency > 0.8) robustnessScore += 40;
    else if (avgEfficiency > 0.5) robustnessScore += 30;
    else if (avgEfficiency > 0.3) robustnessScore += 20;
    else if (avgEfficiency > 0) robustnessScore += 10;

    // Factor 2: Out-of-sample win rate (0-30 points)
    robustnessScore += (outOfSampleWinRate / 100) * 30;

    // Factor 3: Consistency (low std of efficiency) (0-20 points)
    if (stdEfficiency < 0.2) robustnessScore += 20;
    else if (stdEfficiency < 0.4) robustnessScore += 15;
    else if (stdEfficiency < 0.6) robustnessScore += 10;
    else if (stdEfficiency < 0.8) robustnessScore += 5;

    // Factor 4: Positive combined ROI (0-10 points)
    if (combinedRoi > 20) robustnessScore += 10;
    else if (combinedRoi > 10) robustnessScore += 7;
    else if (combinedRoi > 0) robustnessScore += 5;

    // Determine overfitting risk
    let overfittingRisk: 'low' | 'medium' | 'high';
    if (robustnessScore >= 70 && avgEfficiency > 0.5) {
      overfittingRisk = 'low';
    } else if (robustnessScore >= 40 && avgEfficiency > 0.2) {
      overfittingRisk = 'medium';
    } else {
      overfittingRisk = 'high';
    }

    return {
      avgEfficiencyRatio: avgEfficiency,
      stdEfficiencyRatio: stdEfficiency,
      outOfSampleWinRate,
      combinedOutOfSampleRoi: combinedRoi,
      parameterStability,
      robustnessScore: Math.round(robustnessScore),
      overfittingRisk,
    };
  }
}
