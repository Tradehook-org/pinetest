/**
 * Monte Carlo Simulation Engine
 * 
 * Performs Monte Carlo simulations on backtest results to assess
 * statistical significance and robustness of trading strategies.
 */

export interface Trade {
  pnl: number;
  entryTime: Date;
  exitTime: Date;
  side: 'long' | 'short';
}

export interface MonteCarloConfig {
  numSimulations: number;      // Number of Monte Carlo runs (default 1000)
  confidenceLevel: number;     // Confidence level (0.95 for 95%)
  ruinThreshold: number;       // Equity threshold for probability of ruin (e.g., 0.5 = 50% of initial)
  method: 'shuffle' | 'bootstrap' | 'both';  // Randomization method
}

export interface SimulationResult {
  finalEquity: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  totalReturn: number;
  returnPercent: number;
  peakEquity: number;
  troughEquity: number;
}

export interface MonteCarloResult {
  // Distribution statistics
  returns: {
    mean: number;
    median: number;
    std: number;
    min: number;
    max: number;
    percentile5: number;
    percentile25: number;
    percentile75: number;
    percentile95: number;
    percentile99: number;
  };
  
  maxDrawdowns: {
    mean: number;
    median: number;
    std: number;
    min: number;
    max: number;
    percentile5: number;
    percentile95: number;
  };
  
  // Risk metrics
  probabilityOfProfit: number;       // % of simulations with positive return
  probabilityOfRuin: number;         // % of simulations hitting ruin threshold
  expectedReturn: number;            // Mean return across simulations
  valueAtRisk95: number;             // 95% VaR (worst 5% of outcomes)
  valueAtRisk99: number;             // 99% VaR (worst 1% of outcomes)
  conditionalVaR95: number;          // Expected loss in worst 5% scenarios
  
  // Confidence intervals
  confidenceIntervals: {
    return: { lower: number; upper: number; level: number };
    maxDrawdown: { lower: number; upper: number; level: number };
  };
  
  // Statistical significance
  pValue: number;                    // Probability that results are due to chance
  isStatisticallySignificant: boolean;
  zScore: number;
  
  // Distribution data for visualization
  returnDistribution: { bucket: number; count: number; percentage: number }[];
  drawdownDistribution: { bucket: number; count: number; percentage: number }[];
  equityCurves: { simulation: number; curve: number[] }[];  // Sample equity curves
  
  // Metadata
  numSimulations: number;
  method: string;
  executionTimeMs: number;
  originalReturn: number;
  originalMaxDrawdown: number;
}

/**
 * Fisher-Yates shuffle algorithm for randomizing trade order
 */
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Bootstrap sampling with replacement
 */
function bootstrapSample<T>(array: T[]): T[] {
  const sampled: T[] = [];
  for (let i = 0; i < array.length; i++) {
    const randomIndex = Math.floor(Math.random() * array.length);
    sampled.push(array[randomIndex]);
  }
  return sampled;
}

/**
 * Calculate percentile from sorted array
 */
function percentile(sortedArray: number[], p: number): number {
  if (sortedArray.length === 0) return 0;
  const index = (p / 100) * (sortedArray.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sortedArray[lower];
  return sortedArray[lower] + (sortedArray[upper] - sortedArray[lower]) * (index - lower);
}

/**
 * Run a single simulation with randomized trades
 */
function runSingleSimulation(
  trades: Trade[],
  initialCapital: number,
  method: 'shuffle' | 'bootstrap'
): SimulationResult {
  // Randomize trades based on method
  const randomizedTrades = method === 'shuffle' 
    ? shuffleArray(trades) 
    : bootstrapSample(trades);
  
  let equity = initialCapital;
  let peakEquity = initialCapital;
  let troughEquity = initialCapital;
  let maxDrawdown = 0;
  let maxDrawdownPercent = 0;
  
  // Simulate equity curve
  for (const trade of randomizedTrades) {
    equity += trade.pnl;
    
    if (equity > peakEquity) {
      peakEquity = equity;
    }
    
    if (equity < troughEquity) {
      troughEquity = equity;
    }
    
    const drawdown = peakEquity - equity;
    const drawdownPercent = peakEquity > 0 ? (drawdown / peakEquity) * 100 : 0;
    
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
      maxDrawdownPercent = drawdownPercent;
    }
  }
  
  const totalReturn = equity - initialCapital;
  const returnPercent = (totalReturn / initialCapital) * 100;
  
  return {
    finalEquity: equity,
    maxDrawdown,
    maxDrawdownPercent,
    totalReturn,
    returnPercent,
    peakEquity,
    troughEquity,
  };
}

/**
 * Generate equity curve for a simulation
 */
function generateEquityCurve(
  trades: Trade[],
  initialCapital: number,
  method: 'shuffle' | 'bootstrap'
): number[] {
  const randomizedTrades = method === 'shuffle' 
    ? shuffleArray(trades) 
    : bootstrapSample(trades);
  
  const curve: number[] = [initialCapital];
  let equity = initialCapital;
  
  for (const trade of randomizedTrades) {
    equity += trade.pnl;
    curve.push(equity);
  }
  
  return curve;
}

/**
 * Create histogram buckets from data
 */
function createHistogram(
  data: number[],
  numBuckets: number = 20
): { bucket: number; count: number; percentage: number }[] {
  if (data.length === 0) return [];
  
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const bucketSize = range / numBuckets;
  
  const buckets: { bucket: number; count: number; percentage: number }[] = [];
  
  for (let i = 0; i < numBuckets; i++) {
    const bucketStart = min + i * bucketSize;
    const bucketEnd = bucketStart + bucketSize;
    const count = data.filter(v => v >= bucketStart && (i === numBuckets - 1 ? v <= bucketEnd : v < bucketEnd)).length;
    
    buckets.push({
      bucket: bucketStart + bucketSize / 2,
      count,
      percentage: (count / data.length) * 100,
    });
  }
  
  return buckets;
}

/**
 * Calculate z-score for statistical significance
 */
function calculateZScore(observedReturn: number, mean: number, std: number): number {
  if (std === 0) return observedReturn > 0 ? Infinity : observedReturn < 0 ? -Infinity : 0;
  return (observedReturn - mean) / std;
}

/**
 * Calculate p-value from z-score (two-tailed)
 */
function calculatePValue(zScore: number): number {
  // Approximation of normal CDF
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  
  const sign = zScore < 0 ? -1 : 1;
  const z = Math.abs(zScore) / Math.sqrt(2);
  const t = 1.0 / (1.0 + p * z);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-z * z);
  
  const cdf = 0.5 * (1.0 + sign * y);
  
  // Two-tailed p-value
  return 2 * (1 - cdf);
}

/**
 * Main Monte Carlo simulation function
 */
export function runMonteCarloSimulation(
  trades: Trade[],
  initialCapital: number,
  config: MonteCarloConfig
): MonteCarloResult {
  const startTime = Date.now();
  
  if (trades.length === 0) {
    throw new Error('No trades provided for Monte Carlo simulation');
  }
  
  const { numSimulations, confidenceLevel, ruinThreshold, method } = config;
  
  // Calculate original backtest metrics
  let originalEquity = initialCapital;
  let originalPeak = initialCapital;
  let originalMaxDD = 0;
  
  for (const trade of trades) {
    originalEquity += trade.pnl;
    if (originalEquity > originalPeak) originalPeak = originalEquity;
    const dd = originalPeak - originalEquity;
    if (dd > originalMaxDD) originalMaxDD = dd;
  }
  
  const originalReturn = ((originalEquity - initialCapital) / initialCapital) * 100;
  const originalMaxDrawdown = originalPeak > 0 ? (originalMaxDD / originalPeak) * 100 : 0;
  
  // Run simulations
  const results: SimulationResult[] = [];
  const simulationMethod = method === 'both' ? 'shuffle' : method;
  
  for (let i = 0; i < numSimulations; i++) {
    const simMethod = method === 'both' 
      ? (i % 2 === 0 ? 'shuffle' : 'bootstrap')
      : simulationMethod;
    results.push(runSingleSimulation(trades, initialCapital, simMethod));
  }
  
  // Extract metrics arrays
  const returns = results.map(r => r.returnPercent);
  const maxDrawdowns = results.map(r => r.maxDrawdownPercent);
  const finalEquities = results.map(r => r.finalEquity);
  
  // Sort for percentile calculations
  const sortedReturns = [...returns].sort((a, b) => a - b);
  const sortedDrawdowns = [...maxDrawdowns].sort((a, b) => a - b);
  
  // Calculate statistics
  const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
  const meanDrawdown = maxDrawdowns.reduce((a, b) => a + b, 0) / maxDrawdowns.length;
  
  const stdReturn = Math.sqrt(
    returns.reduce((sum, r) => sum + Math.pow(r - meanReturn, 2), 0) / returns.length
  );
  const stdDrawdown = Math.sqrt(
    maxDrawdowns.reduce((sum, d) => sum + Math.pow(d - meanDrawdown, 2), 0) / maxDrawdowns.length
  );
  
  // Risk metrics
  const profitableSimulations = results.filter(r => r.totalReturn > 0).length;
  const ruinedSimulations = results.filter(r => r.troughEquity < initialCapital * ruinThreshold).length;
  
  // Value at Risk
  const var95Index = Math.floor(0.05 * sortedReturns.length);
  const var99Index = Math.floor(0.01 * sortedReturns.length);
  const valueAtRisk95 = sortedReturns[var95Index] || sortedReturns[0];
  const valueAtRisk99 = sortedReturns[var99Index] || sortedReturns[0];
  
  // Conditional VaR (Expected Shortfall)
  const worst5Percent = sortedReturns.slice(0, Math.max(1, Math.floor(0.05 * sortedReturns.length)));
  const conditionalVaR95 = worst5Percent.reduce((a, b) => a + b, 0) / worst5Percent.length;
  
  // Statistical significance
  // Compare against null hypothesis of 0 return
  const zScore = calculateZScore(meanReturn, 0, stdReturn);
  const pValue = calculatePValue(zScore);
  const isStatisticallySignificant = pValue < (1 - confidenceLevel);
  
  // Confidence intervals
  const alpha = 1 - confidenceLevel;
  const lowerPercentile = (alpha / 2) * 100;
  const upperPercentile = (1 - alpha / 2) * 100;
  
  // Generate sample equity curves (10 random simulations)
  const sampleCurves: { simulation: number; curve: number[] }[] = [];
  for (let i = 0; i < Math.min(10, numSimulations); i++) {
    const curveMethod = method === 'both' 
      ? (i % 2 === 0 ? 'shuffle' : 'bootstrap')
      : simulationMethod;
    sampleCurves.push({
      simulation: i,
      curve: generateEquityCurve(trades, initialCapital, curveMethod),
    });
  }
  
  const executionTimeMs = Date.now() - startTime;
  
  return {
    returns: {
      mean: meanReturn,
      median: percentile(sortedReturns, 50),
      std: stdReturn,
      min: sortedReturns[0],
      max: sortedReturns[sortedReturns.length - 1],
      percentile5: percentile(sortedReturns, 5),
      percentile25: percentile(sortedReturns, 25),
      percentile75: percentile(sortedReturns, 75),
      percentile95: percentile(sortedReturns, 95),
      percentile99: percentile(sortedReturns, 99),
    },
    maxDrawdowns: {
      mean: meanDrawdown,
      median: percentile(sortedDrawdowns, 50),
      std: stdDrawdown,
      min: sortedDrawdowns[0],
      max: sortedDrawdowns[sortedDrawdowns.length - 1],
      percentile5: percentile(sortedDrawdowns, 5),
      percentile95: percentile(sortedDrawdowns, 95),
    },
    probabilityOfProfit: (profitableSimulations / numSimulations) * 100,
    probabilityOfRuin: (ruinedSimulations / numSimulations) * 100,
    expectedReturn: meanReturn,
    valueAtRisk95,
    valueAtRisk99,
    conditionalVaR95,
    confidenceIntervals: {
      return: {
        lower: percentile(sortedReturns, lowerPercentile),
        upper: percentile(sortedReturns, upperPercentile),
        level: confidenceLevel * 100,
      },
      maxDrawdown: {
        lower: percentile(sortedDrawdowns, lowerPercentile),
        upper: percentile(sortedDrawdowns, upperPercentile),
        level: confidenceLevel * 100,
      },
    },
    pValue,
    isStatisticallySignificant,
    zScore,
    returnDistribution: createHistogram(returns, 25),
    drawdownDistribution: createHistogram(maxDrawdowns, 20),
    equityCurves: sampleCurves,
    numSimulations,
    method,
    executionTimeMs,
    originalReturn,
    originalMaxDrawdown,
  };
}

export const DEFAULT_MONTE_CARLO_CONFIG: MonteCarloConfig = {
  numSimulations: 1000,
  confidenceLevel: 0.95,
  ruinThreshold: 0.5,
  method: 'shuffle',
};
