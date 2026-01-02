import { describe, it, expect } from 'vitest';
import { runMonteCarloSimulation, DEFAULT_MONTE_CARLO_CONFIG, Trade } from './monteCarloEngine';

describe('Monte Carlo Simulation', () => {
  // Create sample trades for testing
  const createSampleTrades = (count: number, winRate: number = 0.5): Trade[] => {
    const trades: Trade[] = [];
    const baseDate = new Date('2025-01-01');
    
    for (let i = 0; i < count; i++) {
      const isWin = Math.random() < winRate;
      const pnl = isWin ? Math.random() * 200 + 50 : -(Math.random() * 150 + 30);
      
      trades.push({
        pnl,
        entryTime: new Date(baseDate.getTime() + i * 24 * 60 * 60 * 1000),
        exitTime: new Date(baseDate.getTime() + i * 24 * 60 * 60 * 1000 + 8 * 60 * 60 * 1000),
        side: 'long',
      });
    }
    
    return trades;
  };

  it('runs simulation with shuffle method', () => {
    const trades = createSampleTrades(50, 0.6);
    const initialCapital = 100000;
    
    const result = runMonteCarloSimulation(trades, initialCapital, {
      ...DEFAULT_MONTE_CARLO_CONFIG,
      numSimulations: 100,
      method: 'shuffle',
    });
    
    expect(result).toBeDefined();
    expect(result.numSimulations).toBe(100);
    expect(result.method).toBe('shuffle');
    expect(result.returns).toBeDefined();
    expect(result.maxDrawdowns).toBeDefined();
    expect(typeof result.probabilityOfProfit).toBe('number');
    expect(typeof result.probabilityOfRuin).toBe('number');
  });

  it('runs simulation with bootstrap method', () => {
    const trades = createSampleTrades(50, 0.5);
    const initialCapital = 100000;
    
    const result = runMonteCarloSimulation(trades, initialCapital, {
      ...DEFAULT_MONTE_CARLO_CONFIG,
      numSimulations: 100,
      method: 'bootstrap',
    });
    
    expect(result).toBeDefined();
    expect(result.method).toBe('bootstrap');
    expect(result.returns.mean).toBeDefined();
    expect(result.returns.std).toBeDefined();
  });

  it('calculates confidence intervals correctly', () => {
    const trades = createSampleTrades(100, 0.55);
    const initialCapital = 100000;
    
    const result = runMonteCarloSimulation(trades, initialCapital, {
      ...DEFAULT_MONTE_CARLO_CONFIG,
      numSimulations: 500,
      confidenceLevel: 0.95,
    });
    
    expect(result.confidenceIntervals).toBeDefined();
    expect(result.confidenceIntervals.return).toBeDefined();
    expect(result.confidenceIntervals.return.level).toBe(95);
    expect(result.confidenceIntervals.return.lower).toBeLessThanOrEqual(result.confidenceIntervals.return.upper);
  });

  it('calculates VaR metrics', () => {
    const trades = createSampleTrades(80, 0.5);
    const initialCapital = 100000;
    
    const result = runMonteCarloSimulation(trades, initialCapital, {
      ...DEFAULT_MONTE_CARLO_CONFIG,
      numSimulations: 200,
    });
    
    expect(typeof result.valueAtRisk95).toBe('number');
    expect(typeof result.valueAtRisk99).toBe('number');
    expect(typeof result.conditionalVaR95).toBe('number');
    // VaR99 should be more extreme than VaR95
    expect(result.valueAtRisk99).toBeLessThanOrEqual(result.valueAtRisk95);
  });

  it('returns return distribution buckets', () => {
    const trades = createSampleTrades(60, 0.5);
    const initialCapital = 100000;
    
    const result = runMonteCarloSimulation(trades, initialCapital, {
      ...DEFAULT_MONTE_CARLO_CONFIG,
      numSimulations: 100,
    });
    
    expect(result.returnDistribution).toBeDefined();
    expect(Array.isArray(result.returnDistribution)).toBe(true);
    expect(result.returnDistribution.length).toBeGreaterThan(0);
    
    // Check distribution structure
    const bucket = result.returnDistribution[0];
    expect(typeof bucket.bucket).toBe('number');
    expect(typeof bucket.count).toBe('number');
    expect(typeof bucket.percentage).toBe('number');
  });

  it('calculates statistical significance', () => {
    const trades = createSampleTrades(100, 0.6);
    const initialCapital = 100000;
    
    const result = runMonteCarloSimulation(trades, initialCapital, {
      ...DEFAULT_MONTE_CARLO_CONFIG,
      numSimulations: 500,
    });
    
    expect(typeof result.pValue).toBe('number');
    expect(result.pValue).toBeGreaterThanOrEqual(0);
    expect(result.pValue).toBeLessThanOrEqual(1);
    expect(typeof result.isStatisticallySignificant).toBe('boolean');
    expect(typeof result.zScore).toBe('number');
  });

  it('handles losing strategy correctly', () => {
    // Create a losing strategy (30% win rate)
    const trades = createSampleTrades(50, 0.3);
    const initialCapital = 100000;
    
    const result = runMonteCarloSimulation(trades, initialCapital, {
      ...DEFAULT_MONTE_CARLO_CONFIG,
      numSimulations: 100,
    });
    
    expect(result).toBeDefined();
    // Losing strategy should have lower probability of profit
    expect(result.probabilityOfProfit).toBeLessThan(70);
  });

  it('tracks execution time', () => {
    const trades = createSampleTrades(50, 0.5);
    const initialCapital = 100000;
    
    const result = runMonteCarloSimulation(trades, initialCapital, {
      ...DEFAULT_MONTE_CARLO_CONFIG,
      numSimulations: 100,
    });
    
    expect(typeof result.executionTimeMs).toBe('number');
    expect(result.executionTimeMs).toBeGreaterThanOrEqual(0);
  });

  it('preserves original return value', () => {
    const trades = createSampleTrades(50, 0.5);
    const initialCapital = 100000;
    
    // Calculate expected original return
    const totalPnl = trades.reduce((sum, t) => sum + t.pnl, 0);
    const expectedReturn = (totalPnl / initialCapital) * 100;
    
    const result = runMonteCarloSimulation(trades, initialCapital, {
      ...DEFAULT_MONTE_CARLO_CONFIG,
      numSimulations: 100,
    });
    
    expect(typeof result.originalReturn).toBe('number');
    expect(result.originalReturn).toBeCloseTo(expectedReturn, 1);
  });
});
