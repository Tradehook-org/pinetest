import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { 
  Dice5, 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  CheckCircle, 
  XCircle,
  BarChart3,
  Settings,
  Play,
  Target,
  Shield,
  Percent,
  DollarSign,
  Info,
  Download,
  Zap,
  Activity
} from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';

interface Trade {
  pnl: number;
  pnlPercent?: number;
  entryTime: string;
  exitTime: string;
  side: 'long' | 'short';
  duration?: number;
}

interface MonteCarloSimulatorProps {
  trades: Trade[];
  initialCapital: number;
}

interface MonteCarloResult {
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
    skewness: number;
    kurtosis: number;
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
  drawdownDurations: {
    mean: number;
    median: number;
    max: number;
  };
  probabilityOfProfit: number;
  probabilityOfRuin: number;
  expectedReturn: number;
  valueAtRisk95: number;
  valueAtRisk99: number;
  conditionalVaR95: number;
  conditionalVaR99: number;
  kellyOptimal: {
    full: number;
    half: number;
    quarter: number;
  };
  confidenceIntervals: {
    return90: { lower: number; upper: number };
    return95: { lower: number; upper: number };
    return99: { lower: number; upper: number };
  };
  pValue: number;
  isStatisticallySignificant: boolean;
  zScore: number;
  returnDistribution: { bucket: number; count: number; percentage: number }[];
  drawdownDistribution: { bucket: number; count: number; percentage: number }[];
  equityCurves: { simulation: number; curve: number[] }[];
  numSimulations: number;
  method: string;
  executionTimeMs: number;
  originalReturn: number;
  originalMaxDrawdown: number;
}

type SimulationMethod = 'shuffle' | 'bootstrap' | 'blockBootstrap' | 'parametric';

const METHOD_INFO: Record<SimulationMethod, { description: string; icon: React.ReactNode }> = {
  shuffle: {
    description: 'Randomly reorders trades. Preserves original trade P&L values.',
    icon: <Dice5 className="w-4 h-4" />
  },
  bootstrap: {
    description: 'Samples trades with replacement. Can repeat trades multiple times.',
    icon: <Activity className="w-4 h-4" />
  },
  blockBootstrap: {
    description: 'Preserves trade clustering by sampling blocks of consecutive trades.',
    icon: <BarChart3 className="w-4 h-4" />
  },
  parametric: {
    description: 'Generates trades from fitted distribution. Best for large sample sizes.',
    icon: <TrendingUp className="w-4 h-4" />
  }
};

export function MonteCarloSimulator({ trades, initialCapital }: MonteCarloSimulatorProps) {
  // Simulation settings
  const [numSimulations, setNumSimulations] = useState(1000);
  const [method, setMethod] = useState<SimulationMethod>('shuffle');
  const [blockSize, setBlockSize] = useState(5);
  const [ruinThreshold, setRuinThreshold] = useState(50);
  const [confidenceLevel, setConfidenceLevel] = useState(95);
  
  // State
  const [result, setResult] = useState<MonteCarloResult | null>(null);
  const [activeTab, setActiveTab] = useState('config');
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);

  const monteCarloMutation = trpc.backtest.monteCarlo.useMutation();

  // Trade statistics
  const tradeStats = useMemo(() => {
    if (trades.length === 0) return null;
    
    const pnls = trades.map(t => t.pnl);
    const wins = pnls.filter(p => p > 0);
    const losses = pnls.filter(p => p < 0);
    
    const mean = pnls.reduce((a, b) => a + b, 0) / pnls.length;
    const variance = pnls.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / pnls.length;
    const std = Math.sqrt(variance);
    
    return {
      count: trades.length,
      winRate: (wins.length / trades.length) * 100,
      avgWin: wins.length > 0 ? wins.reduce((a, b) => a + b, 0) / wins.length : 0,
      avgLoss: losses.length > 0 ? Math.abs(losses.reduce((a, b) => a + b, 0) / losses.length) : 0,
      mean,
      std,
      totalPnl: pnls.reduce((a, b) => a + b, 0),
    };
  }, [trades]);

  // Shuffle array helper
  const shuffleArray = <T,>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  // Bootstrap sample helper
  const bootstrapSample = <T,>(array: T[], size?: number): T[] => {
    const n = size || array.length;
    const sample: T[] = [];
    for (let i = 0; i < n; i++) {
      sample.push(array[Math.floor(Math.random() * array.length)]);
    }
    return sample;
  };

  // Block bootstrap helper
  const blockBootstrapSample = <T,>(array: T[], blockSize: number): T[] => {
    const numBlocks = Math.ceil(array.length / blockSize);
    const sample: T[] = [];
    
    for (let i = 0; i < numBlocks; i++) {
      const startIdx = Math.floor(Math.random() * (array.length - blockSize + 1));
      for (let j = 0; j < blockSize && sample.length < array.length; j++) {
        sample.push(array[startIdx + j]);
      }
    }
    
    return sample.slice(0, array.length);
  };

  // Generate parametric sample
  const parametricSample = (mean: number, std: number, count: number): number[] => {
    const samples: number[] = [];
    for (let i = 0; i < count; i++) {
      // Box-Muller transform for normal distribution
      const u1 = Math.random();
      const u2 = Math.random();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      samples.push(mean + std * z);
    }
    return samples;
  };

  // Calculate equity curve from trades
  const calculateEquityCurve = (tradePnls: number[], startingCapital: number): number[] => {
    const curve: number[] = [startingCapital];
    let equity = startingCapital;
    
    for (const pnl of tradePnls) {
      equity += pnl;
      curve.push(equity);
    }
    
    return curve;
  };

  // Calculate max drawdown from equity curve
  const calculateMaxDrawdown = (equityCurve: number[]): { maxDD: number; duration: number } => {
    let maxDD = 0;
    let peak = equityCurve[0];
    let maxDuration = 0;
    let currentDuration = 0;
    
    for (const equity of equityCurve) {
      if (equity > peak) {
        peak = equity;
        currentDuration = 0;
      } else {
        const dd = (peak - equity) / peak * 100;
        if (dd > maxDD) {
          maxDD = dd;
        }
        currentDuration++;
        if (currentDuration > maxDuration) {
          maxDuration = currentDuration;
        }
      }
    }
    
    return { maxDD, duration: maxDuration };
  };

  // Calculate percentile
  const percentile = (arr: number[], p: number): number => {
    const sorted = [...arr].sort((a, b) => a - b);
    const idx = (p / 100) * (sorted.length - 1);
    const lower = Math.floor(idx);
    const upper = Math.ceil(idx);
    if (lower === upper) return sorted[lower];
    return sorted[lower] + (sorted[upper] - sorted[lower]) * (idx - lower);
  };

  // Calculate skewness
  const calculateSkewness = (arr: number[], mean: number, std: number): number => {
    if (std === 0) return 0;
    const n = arr.length;
    const sum = arr.reduce((acc, x) => acc + Math.pow((x - mean) / std, 3), 0);
    return (n / ((n - 1) * (n - 2))) * sum;
  };

  // Calculate kurtosis
  const calculateKurtosis = (arr: number[], mean: number, std: number): number => {
    if (std === 0) return 0;
    const n = arr.length;
    const sum = arr.reduce((acc, x) => acc + Math.pow((x - mean) / std, 4), 0);
    return ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * sum - (3 * (n - 1) * (n - 1)) / ((n - 2) * (n - 3));
  };

  // Calculate Kelly Criterion
  const calculateKelly = (winRate: number, avgWin: number, avgLoss: number): { full: number; half: number; quarter: number } => {
    if (avgLoss === 0 || avgWin === 0) return { full: 0, half: 0, quarter: 0 };
    
    const payoffRatio = avgWin / avgLoss;
    const lossRate = 1 - winRate / 100;
    const kelly = (winRate / 100) - (lossRate / payoffRatio);
    
    return {
      full: Math.max(0, kelly * 100),
      half: Math.max(0, kelly * 50),
      quarter: Math.max(0, kelly * 25),
    };
  };

  // Run Monte Carlo simulation
  const runSimulation = async () => {
    if (trades.length === 0) {
      toast.error('No trades available for simulation');
      return;
    }

    if (trades.length < 10) {
      toast.warning('Small sample size may produce unreliable results');
    }

    setIsRunning(true);
    setProgress(0);

    const startTime = Date.now();
    const tradePnls = trades.map(t => t.pnl);
    
    // Original performance
    const originalCurve = calculateEquityCurve(tradePnls, initialCapital);
    const originalReturn = ((originalCurve[originalCurve.length - 1] - initialCapital) / initialCapital) * 100;
    const { maxDD: originalMaxDD } = calculateMaxDrawdown(originalCurve);

    // Run simulations
    const allReturns: number[] = [];
    const allMaxDrawdowns: number[] = [];
    const allDrawdownDurations: number[] = [];
    const sampleCurves: { simulation: number; curve: number[] }[] = [];
    let ruinCount = 0;
    let profitCount = 0;

    for (let i = 0; i < numSimulations; i++) {
      let simulatedPnls: number[];
      
      switch (method) {
        case 'shuffle':
          simulatedPnls = shuffleArray(tradePnls);
          break;
        case 'bootstrap':
          simulatedPnls = bootstrapSample(tradePnls);
          break;
        case 'blockBootstrap':
          simulatedPnls = blockBootstrapSample(tradePnls, blockSize);
          break;
        case 'parametric':
          if (!tradeStats) continue;
          simulatedPnls = parametricSample(tradeStats.mean, tradeStats.std, tradePnls.length);
          break;
        default:
          simulatedPnls = shuffleArray(tradePnls);
      }

      const curve = calculateEquityCurve(simulatedPnls, initialCapital);
      const finalEquity = curve[curve.length - 1];
      const returnPct = ((finalEquity - initialCapital) / initialCapital) * 100;
      const { maxDD, duration } = calculateMaxDrawdown(curve);

      allReturns.push(returnPct);
      allMaxDrawdowns.push(maxDD);
      allDrawdownDurations.push(duration);

      if (returnPct > 0) profitCount++;
      if (maxDD >= ruinThreshold) ruinCount++;

      // Store sample curves for visualization
      if (sampleCurves.length < 50 && i % Math.floor(numSimulations / 50) === 0) {
        sampleCurves.push({ simulation: i, curve });
      }

      // Update progress
      if (i % 100 === 0) {
        setProgress((i / numSimulations) * 100);
        await new Promise(resolve => setTimeout(resolve, 0)); // Allow UI update
      }
    }

    // Calculate statistics
    const meanReturn = allReturns.reduce((a, b) => a + b, 0) / allReturns.length;
    const returnVariance = allReturns.reduce((sum, r) => sum + Math.pow(r - meanReturn, 2), 0) / allReturns.length;
    const returnStd = Math.sqrt(returnVariance);

    const meanDD = allMaxDrawdowns.reduce((a, b) => a + b, 0) / allMaxDrawdowns.length;
    const ddVariance = allMaxDrawdowns.reduce((sum, d) => sum + Math.pow(d - meanDD, 2), 0) / allMaxDrawdowns.length;
    const ddStd = Math.sqrt(ddVariance);

    // VaR and CVaR
    const sortedReturns = [...allReturns].sort((a, b) => a - b);
    const var95 = percentile(allReturns, 5);
    const var99 = percentile(allReturns, 1);
    
    const cvar95Returns = sortedReturns.slice(0, Math.floor(sortedReturns.length * 0.05));
    const cvar99Returns = sortedReturns.slice(0, Math.floor(sortedReturns.length * 0.01));
    const cvar95 = cvar95Returns.length > 0 ? cvar95Returns.reduce((a, b) => a + b, 0) / cvar95Returns.length : var95;
    const cvar99 = cvar99Returns.length > 0 ? cvar99Returns.reduce((a, b) => a + b, 0) / cvar99Returns.length : var99;

    // Statistical significance
    const zScore = meanReturn / (returnStd / Math.sqrt(numSimulations));
    const pValue = 2 * (1 - normalCDF(Math.abs(zScore)));

    // Return distribution buckets
    const returnBuckets = createDistributionBuckets(allReturns, 20);
    const ddBuckets = createDistributionBuckets(allMaxDrawdowns, 15);

    // Kelly calculation
    const kelly = tradeStats ? calculateKelly(tradeStats.winRate, tradeStats.avgWin, tradeStats.avgLoss) : { full: 0, half: 0, quarter: 0 };

    const executionTime = Date.now() - startTime;

    setResult({
      returns: {
        mean: meanReturn,
        median: percentile(allReturns, 50),
        std: returnStd,
        min: Math.min(...allReturns),
        max: Math.max(...allReturns),
        percentile5: percentile(allReturns, 5),
        percentile25: percentile(allReturns, 25),
        percentile75: percentile(allReturns, 75),
        percentile95: percentile(allReturns, 95),
        percentile99: percentile(allReturns, 99),
        skewness: calculateSkewness(allReturns, meanReturn, returnStd),
        kurtosis: calculateKurtosis(allReturns, meanReturn, returnStd),
      },
      maxDrawdowns: {
        mean: meanDD,
        median: percentile(allMaxDrawdowns, 50),
        std: ddStd,
        min: Math.min(...allMaxDrawdowns),
        max: Math.max(...allMaxDrawdowns),
        percentile5: percentile(allMaxDrawdowns, 5),
        percentile95: percentile(allMaxDrawdowns, 95),
      },
      drawdownDurations: {
        mean: allDrawdownDurations.reduce((a, b) => a + b, 0) / allDrawdownDurations.length,
        median: percentile(allDrawdownDurations, 50),
        max: Math.max(...allDrawdownDurations),
      },
      probabilityOfProfit: (profitCount / numSimulations) * 100,
      probabilityOfRuin: (ruinCount / numSimulations) * 100,
      expectedReturn: meanReturn,
      valueAtRisk95: var95,
      valueAtRisk99: var99,
      conditionalVaR95: cvar95,
      conditionalVaR99: cvar99,
      kellyOptimal: kelly,
      confidenceIntervals: {
        return90: { lower: percentile(allReturns, 5), upper: percentile(allReturns, 95) },
        return95: { lower: percentile(allReturns, 2.5), upper: percentile(allReturns, 97.5) },
        return99: { lower: percentile(allReturns, 0.5), upper: percentile(allReturns, 99.5) },
      },
      pValue,
      isStatisticallySignificant: pValue < 0.05,
      zScore,
      returnDistribution: returnBuckets,
      drawdownDistribution: ddBuckets,
      equityCurves: sampleCurves,
      numSimulations,
      method,
      executionTimeMs: executionTime,
      originalReturn,
      originalMaxDrawdown: originalMaxDD,
    });

    setActiveTab('results');
    setIsRunning(false);
    setProgress(100);

    toast.success(`Simulation complete! ${numSimulations} scenarios analyzed in ${(executionTime / 1000).toFixed(1)}s`);
  };

  // Normal CDF approximation
  const normalCDF = (x: number): number => {
    const a1 = 0.254829592;
    const a2 = -0.284496736;
    const a3 = 1.421413741;
    const a4 = -1.453152027;
    const a5 = 1.061405429;
    const p = 0.3275911;

    const sign = x < 0 ? -1 : 1;
    x = Math.abs(x) / Math.sqrt(2);

    const t = 1.0 / (1.0 + p * x);
    const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);

    return 0.5 * (1.0 + sign * y);
  };

  // Create distribution buckets
  const createDistributionBuckets = (data: number[], numBuckets: number): { bucket: number; count: number; percentage: number }[] => {
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min;
    const bucketSize = range / numBuckets;

    const buckets: { bucket: number; count: number; percentage: number }[] = [];
    
    for (let i = 0; i < numBuckets; i++) {
      const bucketMin = min + i * bucketSize;
      const bucketMax = min + (i + 1) * bucketSize;
      const count = data.filter(d => d >= bucketMin && (i === numBuckets - 1 ? d <= bucketMax : d < bucketMax)).length;
      
      buckets.push({
        bucket: (bucketMin + bucketMax) / 2,
        count,
        percentage: (count / data.length) * 100,
      });
    }

    return buckets;
  };

  // Export results
  const exportResults = () => {
    if (!result) return;
    
    const data = {
      settings: {
        method,
        numSimulations,
        blockSize: method === 'blockBootstrap' ? blockSize : null,
        ruinThreshold,
        confidenceLevel,
      },
      summary: {
        originalReturn: result.originalReturn,
        originalMaxDrawdown: result.originalMaxDrawdown,
        expectedReturn: result.expectedReturn,
        probabilityOfProfit: result.probabilityOfProfit,
        probabilityOfRuin: result.probabilityOfRuin,
        valueAtRisk95: result.valueAtRisk95,
        valueAtRisk99: result.valueAtRisk99,
        conditionalVaR95: result.conditionalVaR95,
        conditionalVaR99: result.conditionalVaR99,
        kellyOptimal: result.kellyOptimal,
        zScore: result.zScore,
        pValue: result.pValue,
        isStatisticallySignificant: result.isStatisticallySignificant,
      },
      returns: result.returns,
      maxDrawdowns: result.maxDrawdowns,
      drawdownDurations: result.drawdownDurations,
      confidenceIntervals: result.confidenceIntervals,
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `montecarlo_${method}_${numSimulations}_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="border-border/50">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Dice5 className="w-5 h-5 text-primary" />
          Monte Carlo Simulation
        </CardTitle>
        <CardDescription>
          Analyze strategy robustness through statistical simulation of trade sequences
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid grid-cols-4 mb-4">
            <TabsTrigger value="config">
              <Settings className="w-4 h-4 mr-2" />
              Config
            </TabsTrigger>
            <TabsTrigger value="results" disabled={!result}>
              <BarChart3 className="w-4 h-4 mr-2" />
              Results
            </TabsTrigger>
            <TabsTrigger value="risk" disabled={!result}>
              <Shield className="w-4 h-4 mr-2" />
              Risk
            </TabsTrigger>
            <TabsTrigger value="distribution" disabled={!result}>
              <Activity className="w-4 h-4 mr-2" />
              Distribution
            </TabsTrigger>
          </TabsList>

          {/* Configuration Tab */}
          <TabsContent value="config" className="space-y-4">
            {/* Trade Statistics */}
            {tradeStats && (
              <div className="p-3 bg-muted/50 rounded-lg">
                <Label className="text-sm font-medium mb-2 block">Trade Statistics</Label>
                <div className="grid grid-cols-4 gap-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">Trades:</span>{' '}
                    <span className="font-medium">{tradeStats.count}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Win Rate:</span>{' '}
                    <span className="font-medium">{tradeStats.winRate.toFixed(1)}%</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Avg Win:</span>{' '}
                    <span className="font-medium text-green-500">${tradeStats.avgWin.toFixed(0)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Avg Loss:</span>{' '}
                    <span className="font-medium text-red-500">${tradeStats.avgLoss.toFixed(0)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Simulation Method */}
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-2">
                Simulation Method
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info className="w-3.5 h-3.5 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      <p>Choose how trades are resampled for simulation</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {(['shuffle', 'bootstrap', 'blockBootstrap', 'parametric'] as SimulationMethod[]).map((m) => (
                  <Button
                    key={m}
                    variant={method === m ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setMethod(m)}
                    className="flex items-center gap-2 justify-start"
                  >
                    {METHOD_INFO[m].icon}
                    <span className="capitalize">{m === 'blockBootstrap' ? 'Block Bootstrap' : m}</span>
                  </Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {METHOD_INFO[method].description}
              </p>
            </div>

            {/* Method-specific settings */}
            {method === 'blockBootstrap' && (
              <div className="space-y-2">
                <Label className="text-sm">Block Size</Label>
                <Input
                  type="number"
                  value={blockSize}
                  onChange={(e) => setBlockSize(Number(e.target.value))}
                  min={2}
                  max={20}
                />
                <p className="text-xs text-muted-foreground">
                  Number of consecutive trades to keep together
                </p>
              </div>
            )}

            {/* Number of Simulations */}
            <div className="space-y-2">
              <Label className="text-sm">Number of Simulations</Label>
              <Select value={numSimulations.toString()} onValueChange={(v) => setNumSimulations(Number(v))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="100">100 (Quick)</SelectItem>
                  <SelectItem value="500">500 (Fast)</SelectItem>
                  <SelectItem value="1000">1,000 (Standard)</SelectItem>
                  <SelectItem value="5000">5,000 (Detailed)</SelectItem>
                  <SelectItem value="10000">10,000 (Comprehensive)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Ruin Threshold */}
            <div className="space-y-2">
              <Label className="text-sm">Ruin Threshold (%)</Label>
              <Input
                type="number"
                value={ruinThreshold}
                onChange={(e) => setRuinThreshold(Number(e.target.value))}
                min={10}
                max={100}
              />
              <p className="text-xs text-muted-foreground">
                Max drawdown percentage considered as "ruin"
              </p>
            </div>
          </TabsContent>

          {/* Results Tab */}
          <TabsContent value="results" className="space-y-4">
            {result && (
              <>
                {/* Key Metrics */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-2 mb-1">
                      <Percent className="w-4 h-4 text-primary" />
                      <span className="text-sm text-muted-foreground">Probability of Profit</span>
                    </div>
                    <p className={`text-2xl font-bold ${result.probabilityOfProfit >= 50 ? 'text-green-500' : 'text-red-500'}`}>
                      {result.probabilityOfProfit.toFixed(1)}%
                    </p>
                  </div>
                  <div className="p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-2 mb-1">
                      <AlertTriangle className="w-4 h-4 text-destructive" />
                      <span className="text-sm text-muted-foreground">Probability of Ruin</span>
                    </div>
                    <p className={`text-2xl font-bold ${result.probabilityOfRuin <= 10 ? 'text-green-500' : 'text-red-500'}`}>
                      {result.probabilityOfRuin.toFixed(1)}%
                    </p>
                  </div>
                </div>

                {/* Return Statistics */}
                <div className="p-3 border border-border/50 rounded-lg">
                  <Label className="text-sm font-medium mb-2 block">Return Statistics</Label>
                  <div className="grid grid-cols-4 gap-3 text-sm">
                    <div>
                      <span className="text-muted-foreground">Expected</span>
                      <p className={`font-medium ${result.returns.mean >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        {result.returns.mean.toFixed(2)}%
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Median</span>
                      <p className={`font-medium ${result.returns.median >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        {result.returns.median.toFixed(2)}%
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Std Dev</span>
                      <p className="font-medium">{result.returns.std.toFixed(2)}%</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Range</span>
                      <p className="font-medium">{result.returns.min.toFixed(1)}% to {result.returns.max.toFixed(1)}%</p>
                    </div>
                  </div>
                </div>

                {/* Confidence Intervals */}
                <div className="p-3 border border-border/50 rounded-lg">
                  <Label className="text-sm font-medium mb-2 block">Confidence Intervals</Label>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">90% CI:</span>
                      <span>{result.confidenceIntervals.return90.lower.toFixed(2)}% to {result.confidenceIntervals.return90.upper.toFixed(2)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">95% CI:</span>
                      <span>{result.confidenceIntervals.return95.lower.toFixed(2)}% to {result.confidenceIntervals.return95.upper.toFixed(2)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">99% CI:</span>
                      <span>{result.confidenceIntervals.return99.lower.toFixed(2)}% to {result.confidenceIntervals.return99.upper.toFixed(2)}%</span>
                    </div>
                  </div>
                </div>

                {/* Statistical Significance */}
                <div className="p-3 border border-border/50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Statistical Significance</Label>
                      <p className="text-xs text-muted-foreground">Z-Score: {result.zScore.toFixed(2)}, p-value: {result.pValue.toFixed(4)}</p>
                    </div>
                    <Badge variant={result.isStatisticallySignificant ? 'default' : 'secondary'}>
                      {result.isStatisticallySignificant ? 'Significant' : 'Not Significant'}
                    </Badge>
                  </div>
                </div>
              </>
            )}
          </TabsContent>

          {/* Risk Tab */}
          <TabsContent value="risk" className="space-y-4">
            {result && (
              <>
                {/* VaR and CVaR */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 border border-border/50 rounded-lg">
                    <Label className="text-sm font-medium mb-2 block">Value at Risk (VaR)</Label>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">95% VaR:</span>
                        <span className="text-red-500">{result.valueAtRisk95.toFixed(2)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">99% VaR:</span>
                        <span className="text-red-500">{result.valueAtRisk99.toFixed(2)}%</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-3 border border-border/50 rounded-lg">
                    <Label className="text-sm font-medium mb-2 block">Conditional VaR (CVaR)</Label>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">95% CVaR:</span>
                        <span className="text-red-500">{result.conditionalVaR95.toFixed(2)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">99% CVaR:</span>
                        <span className="text-red-500">{result.conditionalVaR99.toFixed(2)}%</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Drawdown Statistics */}
                <div className="p-3 border border-border/50 rounded-lg">
                  <Label className="text-sm font-medium mb-2 block">Max Drawdown Statistics</Label>
                  <div className="grid grid-cols-4 gap-3 text-sm">
                    <div>
                      <span className="text-muted-foreground">Expected</span>
                      <p className="font-medium text-red-500">{result.maxDrawdowns.mean.toFixed(1)}%</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Median</span>
                      <p className="font-medium text-red-500">{result.maxDrawdowns.median.toFixed(1)}%</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">95th %ile</span>
                      <p className="font-medium text-red-500">{result.maxDrawdowns.percentile95.toFixed(1)}%</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Worst</span>
                      <p className="font-medium text-red-500">{result.maxDrawdowns.max.toFixed(1)}%</p>
                    </div>
                  </div>
                </div>

                {/* Kelly Criterion */}
                <div className="p-3 border border-border/50 rounded-lg">
                  <Label className="text-sm font-medium mb-2 block flex items-center gap-2">
                    <Zap className="w-4 h-4" />
                    Kelly Criterion Position Sizing
                  </Label>
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div className="text-center p-2 bg-muted/50 rounded">
                      <span className="text-muted-foreground block">Full Kelly</span>
                      <p className="font-bold text-lg">{result.kellyOptimal.full.toFixed(1)}%</p>
                      <span className="text-xs text-muted-foreground">Aggressive</span>
                    </div>
                    <div className="text-center p-2 bg-primary/10 rounded border border-primary/30">
                      <span className="text-muted-foreground block">Half Kelly</span>
                      <p className="font-bold text-lg text-primary">{result.kellyOptimal.half.toFixed(1)}%</p>
                      <span className="text-xs text-muted-foreground">Recommended</span>
                    </div>
                    <div className="text-center p-2 bg-muted/50 rounded">
                      <span className="text-muted-foreground block">Quarter Kelly</span>
                      <p className="font-bold text-lg">{result.kellyOptimal.quarter.toFixed(1)}%</p>
                      <span className="text-xs text-muted-foreground">Conservative</span>
                    </div>
                  </div>
                </div>

                {/* Drawdown Duration */}
                <div className="p-3 border border-border/50 rounded-lg">
                  <Label className="text-sm font-medium mb-2 block">Drawdown Duration (trades)</Label>
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div>
                      <span className="text-muted-foreground">Average</span>
                      <p className="font-medium">{result.drawdownDurations.mean.toFixed(0)}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Median</span>
                      <p className="font-medium">{result.drawdownDurations.median.toFixed(0)}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Maximum</span>
                      <p className="font-medium">{result.drawdownDurations.max}</p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </TabsContent>

          {/* Distribution Tab */}
          <TabsContent value="distribution" className="space-y-4">
            {result && (
              <>
                {/* Return Distribution Chart */}
                <div className="p-3 border border-border/50 rounded-lg">
                  <Label className="text-sm font-medium mb-2 block">Return Distribution</Label>
                  <div className="h-32 flex items-end gap-0.5">
                    {result.returnDistribution.map((bucket, i) => {
                      const maxPct = Math.max(...result.returnDistribution.map(b => b.percentage));
                      const height = (bucket.percentage / maxPct) * 100;
                      const isNegative = bucket.bucket < 0;
                      return (
                        <div
                          key={i}
                          className={`flex-1 rounded-t ${isNegative ? 'bg-red-500/60' : 'bg-green-500/60'}`}
                          style={{ height: `${Math.max(2, height)}%` }}
                          title={`${bucket.bucket.toFixed(1)}%: ${bucket.count} (${bucket.percentage.toFixed(1)}%)`}
                        />
                      );
                    })}
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground mt-1">
                    <span>{result.returns.min.toFixed(0)}%</span>
                    <span>0%</span>
                    <span>{result.returns.max.toFixed(0)}%</span>
                  </div>
                </div>

                {/* Distribution Statistics */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 border border-border/50 rounded-lg">
                    <Label className="text-sm font-medium mb-2 block">Skewness</Label>
                    <p className={`text-xl font-bold ${result.returns.skewness > 0 ? 'text-green-500' : 'text-red-500'}`}>
                      {result.returns.skewness.toFixed(3)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {result.returns.skewness > 0 ? 'Right-skewed (positive tail)' : 'Left-skewed (negative tail)'}
                    </p>
                  </div>
                  <div className="p-3 border border-border/50 rounded-lg">
                    <Label className="text-sm font-medium mb-2 block">Kurtosis</Label>
                    <p className={`text-xl font-bold ${Math.abs(result.returns.kurtosis) < 1 ? 'text-green-500' : 'text-yellow-500'}`}>
                      {result.returns.kurtosis.toFixed(3)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {result.returns.kurtosis > 0 ? 'Fat tails (more extreme events)' : 'Thin tails (fewer extremes)'}
                    </p>
                  </div>
                </div>

                {/* Percentiles */}
                <div className="p-3 border border-border/50 rounded-lg">
                  <Label className="text-sm font-medium mb-2 block">Return Percentiles</Label>
                  <div className="grid grid-cols-5 gap-2 text-sm text-center">
                    <div>
                      <span className="text-muted-foreground block">5th</span>
                      <span className="text-red-500">{result.returns.percentile5.toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">25th</span>
                      <span className={result.returns.percentile25 >= 0 ? 'text-green-500' : 'text-red-500'}>
                        {result.returns.percentile25.toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">50th</span>
                      <span className={result.returns.median >= 0 ? 'text-green-500' : 'text-red-500'}>
                        {result.returns.median.toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">75th</span>
                      <span className="text-green-500">{result.returns.percentile75.toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">95th</span>
                      <span className="text-green-500">{result.returns.percentile95.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>

                {/* Export Button */}
                <Button variant="outline" size="sm" onClick={exportResults} className="w-full">
                  <Download className="w-4 h-4 mr-2" />
                  Export Results to JSON
                </Button>
              </>
            )}
          </TabsContent>
        </Tabs>

        {/* Progress Bar */}
        {isRunning && (
          <div className="mt-4 space-y-2">
            <Progress value={progress} className="h-2" />
            <p className="text-sm text-muted-foreground text-center">
              {progress.toFixed(0)}% complete
            </p>
          </div>
        )}

        {/* Run Button */}
        {activeTab === 'config' && (
          <Button
            onClick={runSimulation}
            disabled={isRunning || trades.length === 0}
            className="w-full mt-4"
          >
            {isRunning ? (
              <>
                <Dice5 className="w-4 h-4 mr-2 animate-spin" />
                Running Simulation...
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-2" />
                Run Monte Carlo Simulation
              </>
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export default MonteCarloSimulator;
