/**
 * Enhanced Optimization Engine
 * Supports multiple optimization methods: Grid Search, Random Search, Genetic Algorithm
 */

export interface ParameterConfig {
  name: string;
  min: number;
  max: number;
  step: number;
  type: 'int' | 'float';
}

export interface OptimizationConfig {
  method: 'grid' | 'random' | 'genetic';
  maxIterations: number;
  targetMetric: 'roi' | 'sharpe' | 'sortino' | 'calmar' | 'profitFactor';
  minimizeDrawdown: boolean;
  // Genetic algorithm specific
  populationSize?: number;
  generations?: number;
  mutationRate?: number;
  crossoverRate?: number;
  elitismRate?: number;
  // Random search specific
  randomSeed?: number;
}

export interface OptimizationResult {
  parameters: Record<string, number>;
  metrics: {
    roi: number;
    sharpeRatio: number;
    sortinoRatio: number;
    calmarRatio: number;
    profitFactor: number;
    maxDrawdown: number;
    winRate: number;
    totalTrades: number;
    totalPnl: number;
  };
  fitness: number;
}

export interface OptimizationSummary {
  bestResult: OptimizationResult;
  allResults: OptimizationResult[];
  method: string;
  totalIterations: number;
  convergenceHistory: number[];
  parameterCorrelations: Record<string, Record<string, number>>;
  parameterImportance: Record<string, number>;
  executionTimeMs: number;
}

/**
 * Generate all parameter combinations for grid search
 */
export function generateGridCombinations(params: ParameterConfig[]): Record<string, number>[] {
  const combinations: Record<string, number>[] = [];
  
  function recurse(index: number, current: Record<string, number>) {
    if (index === params.length) {
      combinations.push({ ...current });
      return;
    }
    
    const param = params[index];
    for (let value = param.min; value <= param.max; value += param.step) {
      const roundedValue = param.type === 'int' ? Math.round(value) : parseFloat(value.toFixed(4));
      current[param.name] = roundedValue;
      recurse(index + 1, current);
    }
  }
  
  recurse(0, {});
  return combinations;
}

/**
 * Generate random parameter combinations
 */
export function generateRandomCombinations(
  params: ParameterConfig[],
  count: number,
  seed?: number
): Record<string, number>[] {
  const combinations: Record<string, number>[] = [];
  
  // Simple seeded random number generator
  let currentSeed = seed || Date.now();
  const random = () => {
    currentSeed = (currentSeed * 1103515245 + 12345) & 0x7fffffff;
    return currentSeed / 0x7fffffff;
  };
  
  for (let i = 0; i < count; i++) {
    const combo: Record<string, number> = {};
    for (const param of params) {
      const range = param.max - param.min;
      let value = param.min + random() * range;
      
      if (param.type === 'int') {
        value = Math.round(value);
      } else {
        // Round to step
        value = Math.round(value / param.step) * param.step;
        value = parseFloat(value.toFixed(4));
      }
      
      // Clamp to range
      value = Math.max(param.min, Math.min(param.max, value));
      combo[param.name] = value;
    }
    combinations.push(combo);
  }
  
  return combinations;
}

/**
 * Genetic Algorithm Optimizer
 */
export class GeneticOptimizer {
  private params: ParameterConfig[];
  private populationSize: number;
  private mutationRate: number;
  private crossoverRate: number;
  private elitismRate: number;
  private population: OptimizationResult[] = [];
  private convergenceHistory: number[] = [];
  
  constructor(
    params: ParameterConfig[],
    populationSize: number = 50,
    mutationRate: number = 0.1,
    crossoverRate: number = 0.7,
    elitismRate: number = 0.1
  ) {
    this.params = params;
    this.populationSize = populationSize;
    this.mutationRate = mutationRate;
    this.crossoverRate = crossoverRate;
    this.elitismRate = elitismRate;
  }
  
  /**
   * Initialize population with random individuals
   */
  initializePopulation(): Record<string, number>[] {
    return generateRandomCombinations(this.params, this.populationSize);
  }
  
  /**
   * Update population with fitness scores
   */
  updatePopulation(results: OptimizationResult[]): void {
    this.population = results.sort((a, b) => b.fitness - a.fitness);
    this.convergenceHistory.push(this.population[0]?.fitness || 0);
  }
  
  /**
   * Select parents using tournament selection
   */
  private tournamentSelect(tournamentSize: number = 3): OptimizationResult {
    const tournament: OptimizationResult[] = [];
    for (let i = 0; i < tournamentSize; i++) {
      const idx = Math.floor(Math.random() * this.population.length);
      tournament.push(this.population[idx]);
    }
    return tournament.sort((a, b) => b.fitness - a.fitness)[0];
  }
  
  /**
   * Crossover two parents to create offspring
   */
  private crossover(parent1: Record<string, number>, parent2: Record<string, number>): Record<string, number> {
    const child: Record<string, number> = {};
    
    for (const param of this.params) {
      if (Math.random() < 0.5) {
        child[param.name] = parent1[param.name];
      } else {
        child[param.name] = parent2[param.name];
      }
    }
    
    return child;
  }
  
  /**
   * Mutate an individual
   */
  private mutate(individual: Record<string, number>): Record<string, number> {
    const mutated = { ...individual };
    
    for (const param of this.params) {
      if (Math.random() < this.mutationRate) {
        const range = param.max - param.min;
        const mutation = (Math.random() - 0.5) * range * 0.2; // 20% of range
        let newValue = mutated[param.name] + mutation;
        
        // Clamp and round
        newValue = Math.max(param.min, Math.min(param.max, newValue));
        if (param.type === 'int') {
          newValue = Math.round(newValue);
        } else {
          newValue = Math.round(newValue / param.step) * param.step;
        }
        
        mutated[param.name] = newValue;
      }
    }
    
    return mutated;
  }
  
  /**
   * Generate next generation
   */
  generateNextGeneration(): Record<string, number>[] {
    const nextGen: Record<string, number>[] = [];
    
    // Elitism: keep top performers
    const eliteCount = Math.floor(this.populationSize * this.elitismRate);
    for (let i = 0; i < eliteCount && i < this.population.length; i++) {
      nextGen.push({ ...this.population[i].parameters });
    }
    
    // Generate rest through crossover and mutation
    while (nextGen.length < this.populationSize) {
      const parent1 = this.tournamentSelect();
      const parent2 = this.tournamentSelect();
      
      let child: Record<string, number>;
      if (Math.random() < this.crossoverRate) {
        child = this.crossover(parent1.parameters, parent2.parameters);
      } else {
        child = { ...parent1.parameters };
      }
      
      child = this.mutate(child);
      nextGen.push(child);
    }
    
    return nextGen;
  }
  
  /**
   * Get convergence history
   */
  getConvergenceHistory(): number[] {
    return this.convergenceHistory;
  }
  
  /**
   * Get best individual
   */
  getBest(): OptimizationResult | null {
    return this.population[0] || null;
  }
}

/**
 * Calculate fitness score based on target metric
 */
export function calculateFitness(
  metrics: OptimizationResult['metrics'],
  targetMetric: OptimizationConfig['targetMetric'],
  minimizeDrawdown: boolean
): number {
  let fitness: number;
  
  switch (targetMetric) {
    case 'roi':
      fitness = metrics.roi;
      break;
    case 'sharpe':
      fitness = metrics.sharpeRatio;
      break;
    case 'sortino':
      fitness = metrics.sortinoRatio;
      break;
    case 'calmar':
      fitness = metrics.calmarRatio;
      break;
    case 'profitFactor':
      fitness = metrics.profitFactor;
      break;
    default:
      fitness = metrics.roi;
  }
  
  // Penalize high drawdown if minimizeDrawdown is enabled
  if (minimizeDrawdown && metrics.maxDrawdown > 0) {
    const drawdownPenalty = Math.min(1, metrics.maxDrawdown / 50); // 50% max drawdown = full penalty
    fitness *= (1 - drawdownPenalty * 0.5);
  }
  
  // Penalize strategies with too few trades
  if (metrics.totalTrades < 10) {
    fitness *= metrics.totalTrades / 10;
  }
  
  return fitness;
}

/**
 * Calculate parameter correlations with performance
 */
export function calculateParameterCorrelations(
  results: OptimizationResult[]
): Record<string, Record<string, number>> {
  if (results.length < 3) return {};
  
  const correlations: Record<string, Record<string, number>> = {};
  const paramNames = Object.keys(results[0].parameters);
  const metricNames = ['roi', 'sharpeRatio', 'maxDrawdown', 'winRate'];
  
  for (const param of paramNames) {
    correlations[param] = {};
    const paramValues = results.map(r => r.parameters[param]);
    
    for (const metric of metricNames) {
      const metricValues = results.map(r => r.metrics[metric as keyof typeof r.metrics] as number);
      correlations[param][metric] = pearsonCorrelation(paramValues, metricValues);
    }
  }
  
  return correlations;
}

/**
 * Calculate parameter importance based on variance in results
 */
export function calculateParameterImportance(
  results: OptimizationResult[]
): Record<string, number> {
  if (results.length < 3) return {};
  
  const importance: Record<string, number> = {};
  const paramNames = Object.keys(results[0].parameters);
  
  for (const param of paramNames) {
    const paramValues = results.map(r => r.parameters[param]);
    const fitnessValues = results.map(r => r.fitness);
    
    // Calculate correlation between parameter and fitness
    const correlation = Math.abs(pearsonCorrelation(paramValues, fitnessValues));
    importance[param] = correlation;
  }
  
  // Normalize to sum to 1
  const total = Object.values(importance).reduce((a, b) => a + b, 0);
  if (total > 0) {
    for (const param of paramNames) {
      importance[param] /= total;
    }
  }
  
  return importance;
}

/**
 * Pearson correlation coefficient
 */
function pearsonCorrelation(x: number[], y: number[]): number {
  const n = x.length;
  if (n !== y.length || n < 2) return 0;
  
  const meanX = x.reduce((a, b) => a + b, 0) / n;
  const meanY = y.reduce((a, b) => a + b, 0) / n;
  
  let numerator = 0;
  let denomX = 0;
  let denomY = 0;
  
  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    numerator += dx * dy;
    denomX += dx * dx;
    denomY += dy * dy;
  }
  
  const denominator = Math.sqrt(denomX * denomY);
  if (denominator === 0) return 0;
  
  return numerator / denominator;
}

/**
 * Sensitivity Analysis Engine
 * Analyzes how changes in individual parameters affect performance
 */
export interface SensitivityResult {
  parameter: string;
  baseValue: number;
  values: number[];
  metrics: {
    value: number;
    roi: number;
    sharpe: number;
    maxDrawdown: number;
  }[];
  elasticity: number; // % change in ROI per % change in parameter
  breakeven: number | null; // Value where ROI becomes negative
  optimalRange: { min: number; max: number };
}

export function calculateElasticity(
  paramValues: number[],
  roiValues: number[]
): number {
  if (paramValues.length < 2) return 0;
  
  const midIdx = Math.floor(paramValues.length / 2);
  const baseParam = paramValues[midIdx];
  const baseRoi = roiValues[midIdx];
  
  if (baseParam === 0 || baseRoi === 0) return 0;
  
  // Calculate average elasticity across all points
  let totalElasticity = 0;
  let count = 0;
  
  for (let i = 0; i < paramValues.length; i++) {
    if (i === midIdx) continue;
    
    const paramChange = (paramValues[i] - baseParam) / baseParam;
    const roiChange = (roiValues[i] - baseRoi) / Math.abs(baseRoi);
    
    if (paramChange !== 0) {
      totalElasticity += roiChange / paramChange;
      count++;
    }
  }
  
  return count > 0 ? totalElasticity / count : 0;
}

export function findBreakeven(
  paramValues: number[],
  roiValues: number[]
): number | null {
  // Find where ROI crosses zero
  for (let i = 0; i < paramValues.length - 1; i++) {
    if ((roiValues[i] >= 0 && roiValues[i + 1] < 0) ||
        (roiValues[i] < 0 && roiValues[i + 1] >= 0)) {
      // Linear interpolation
      const t = roiValues[i] / (roiValues[i] - roiValues[i + 1]);
      return paramValues[i] + t * (paramValues[i + 1] - paramValues[i]);
    }
  }
  return null;
}

export function findOptimalRange(
  paramValues: number[],
  roiValues: number[],
  threshold: number = 0.8 // 80% of max ROI
): { min: number; max: number } {
  const maxRoi = Math.max(...roiValues);
  const targetRoi = maxRoi * threshold;
  
  let minIdx = 0;
  let maxIdx = paramValues.length - 1;
  
  // Find first index above threshold
  for (let i = 0; i < paramValues.length; i++) {
    if (roiValues[i] >= targetRoi) {
      minIdx = i;
      break;
    }
  }
  
  // Find last index above threshold
  for (let i = paramValues.length - 1; i >= 0; i--) {
    if (roiValues[i] >= targetRoi) {
      maxIdx = i;
      break;
    }
  }
  
  return {
    min: paramValues[minIdx],
    max: paramValues[maxIdx]
  };
}

/**
 * Stress Testing Engine
 * Simulates extreme market conditions
 */
export interface StressScenario {
  name: string;
  description: string;
  priceMultiplier?: number; // For crash scenarios
  volatilityMultiplier?: number;
  slippageMultiplier?: number;
  gapPercent?: number; // For gap scenarios
}

export const STRESS_SCENARIOS: StressScenario[] = [
  {
    name: 'Flash Crash -10%',
    description: 'Sudden 10% market drop',
    priceMultiplier: 0.9,
  },
  {
    name: 'Flash Crash -20%',
    description: 'Severe 20% market crash',
    priceMultiplier: 0.8,
  },
  {
    name: 'Flash Crash -30%',
    description: 'Extreme 30% market crash',
    priceMultiplier: 0.7,
  },
  {
    name: 'High Volatility 2x',
    description: 'Double normal volatility',
    volatilityMultiplier: 2,
  },
  {
    name: 'High Volatility 3x',
    description: 'Triple normal volatility',
    volatilityMultiplier: 3,
  },
  {
    name: 'Liquidity Crisis',
    description: 'Increased slippage due to low liquidity',
    slippageMultiplier: 5,
  },
  {
    name: 'Gap Down -5%',
    description: 'Overnight gap down of 5%',
    gapPercent: -5,
  },
  {
    name: 'Gap Down -10%',
    description: 'Overnight gap down of 10%',
    gapPercent: -10,
  },
];

export interface StressTestResult {
  scenario: StressScenario;
  originalMetrics: {
    roi: number;
    maxDrawdown: number;
    totalPnl: number;
  };
  stressedMetrics: {
    roi: number;
    maxDrawdown: number;
    totalPnl: number;
  };
  impact: {
    roiChange: number;
    drawdownChange: number;
    pnlChange: number;
  };
  survivalProbability: number; // Probability of not hitting ruin threshold
}

export function applyStressScenario(
  data: { open: number; high: number; low: number; close: number; volume: number }[],
  scenario: StressScenario
): { open: number; high: number; low: number; close: number; volume: number }[] {
  const stressedData = data.map(bar => ({ ...bar }));
  
  if (scenario.priceMultiplier) {
    // Apply crash at random point in the middle third
    const crashPoint = Math.floor(data.length / 3 + Math.random() * data.length / 3);
    
    for (let i = crashPoint; i < stressedData.length; i++) {
      stressedData[i].open *= scenario.priceMultiplier;
      stressedData[i].high *= scenario.priceMultiplier;
      stressedData[i].low *= scenario.priceMultiplier;
      stressedData[i].close *= scenario.priceMultiplier;
    }
  }
  
  if (scenario.volatilityMultiplier) {
    for (let i = 0; i < stressedData.length; i++) {
      const mid = (stressedData[i].high + stressedData[i].low) / 2;
      const range = stressedData[i].high - stressedData[i].low;
      const newRange = range * scenario.volatilityMultiplier;
      
      stressedData[i].high = mid + newRange / 2;
      stressedData[i].low = mid - newRange / 2;
      
      // Adjust open/close to stay within range
      stressedData[i].open = Math.max(stressedData[i].low, Math.min(stressedData[i].high, stressedData[i].open));
      stressedData[i].close = Math.max(stressedData[i].low, Math.min(stressedData[i].high, stressedData[i].close));
    }
  }
  
  if (scenario.gapPercent) {
    // Apply gap at random point
    const gapPoint = Math.floor(data.length / 3 + Math.random() * data.length / 3);
    const gapMultiplier = 1 + scenario.gapPercent / 100;
    
    for (let i = gapPoint; i < stressedData.length; i++) {
      stressedData[i].open *= gapMultiplier;
      stressedData[i].high *= gapMultiplier;
      stressedData[i].low *= gapMultiplier;
      stressedData[i].close *= gapMultiplier;
    }
  }
  
  return stressedData;
}

/**
 * Kelly Criterion Calculator
 * Calculates optimal position sizing based on win rate and payoff ratio
 */
export function calculateKellyCriterion(
  winRate: number,
  avgWin: number,
  avgLoss: number
): { kellyPercent: number; halfKelly: number; quarterKelly: number } {
  if (avgLoss === 0 || avgWin === 0) {
    return { kellyPercent: 0, halfKelly: 0, quarterKelly: 0 };
  }
  
  const payoffRatio = Math.abs(avgWin / avgLoss);
  const lossRate = 1 - winRate;
  
  // Kelly formula: K = W - (1-W)/R
  // Where W = win rate, R = payoff ratio
  const kellyPercent = winRate - (lossRate / payoffRatio);
  
  return {
    kellyPercent: Math.max(0, kellyPercent * 100),
    halfKelly: Math.max(0, kellyPercent * 50),
    quarterKelly: Math.max(0, kellyPercent * 25),
  };
}

/**
 * Risk of Ruin Calculator
 * Calculates probability of account reaching ruin threshold
 */
export function calculateRiskOfRuin(
  winRate: number,
  avgWin: number,
  avgLoss: number,
  riskPerTrade: number, // As percentage of account
  ruinThreshold: number = 50 // Percentage loss considered ruin
): number {
  if (avgLoss === 0 || riskPerTrade === 0) return 0;
  
  const payoffRatio = Math.abs(avgWin / avgLoss);
  const lossRate = 1 - winRate;
  
  // Simplified risk of ruin formula
  // RoR = ((1 - edge) / (1 + edge))^units
  // Where edge = (winRate * payoffRatio) - lossRate
  // And units = ruinThreshold / riskPerTrade
  
  const edge = (winRate * payoffRatio) - lossRate;
  
  if (edge <= 0) return 100; // Negative edge = certain ruin eventually
  
  const units = ruinThreshold / riskPerTrade;
  const rorBase = (1 - edge) / (1 + edge);
  
  if (rorBase >= 1) return 100;
  if (rorBase <= 0) return 0;
  
  const riskOfRuin = Math.pow(rorBase, units) * 100;
  
  return Math.min(100, Math.max(0, riskOfRuin));
}
