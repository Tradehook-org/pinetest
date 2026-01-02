import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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
  DollarSign
} from 'lucide-react';
import { trpc } from '@/lib/trpc';

interface Trade {
  pnl: number;
  entryTime: string;
  exitTime: string;
  side: 'long' | 'short';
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
  probabilityOfProfit: number;
  probabilityOfRuin: number;
  expectedReturn: number;
  valueAtRisk95: number;
  valueAtRisk99: number;
  conditionalVaR95: number;
  confidenceIntervals: {
    return: { lower: number; upper: number; level: number };
    maxDrawdown: { lower: number; upper: number; level: number };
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

export function MonteCarloSimulator({ trades, initialCapital }: MonteCarloSimulatorProps) {
  const [numSimulations, setNumSimulations] = useState(1000);
  const [confidenceLevel, setConfidenceLevel] = useState(0.95);
  const [ruinThreshold, setRuinThreshold] = useState(0.5);
  const [method, setMethod] = useState<'shuffle' | 'bootstrap' | 'both'>('shuffle');
  const [result, setResult] = useState<MonteCarloResult | null>(null);
  const [activeTab, setActiveTab] = useState('config');

  const monteCarloMutation = trpc.backtest.monteCarlo.useMutation();

  const runSimulation = async () => {
    if (trades.length === 0) return;

    const response = await monteCarloMutation.mutateAsync({
      trades: trades.map(t => ({
        pnl: t.pnl,
        entryTime: t.entryTime,
        exitTime: t.exitTime,
        side: t.side as 'long' | 'short',
      })),
      initialCapital,
      config: {
        numSimulations,
        confidenceLevel,
        ruinThreshold,
        method,
      },
    });

    if (response.success && response.result) {
      setResult(response.result as MonteCarloResult);
      setActiveTab('results');
    }
  };

  const getSignificanceColor = (isSignificant: boolean) => {
    return isSignificant ? 'text-green-400' : 'text-yellow-400';
  };

  const getProbabilityColor = (prob: number, isGood: boolean) => {
    if (isGood) {
      return prob > 60 ? 'text-green-400' : prob > 40 ? 'text-yellow-400' : 'text-red-400';
    } else {
      return prob < 10 ? 'text-green-400' : prob < 30 ? 'text-yellow-400' : 'text-red-400';
    }
  };

  const maxBarHeight = result?.returnDistribution 
    ? Math.max(...result.returnDistribution.map(d => d.percentage))
    : 0;

  return (
    <Card className="bg-gray-900/50 border-gray-800">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Dice5 className="w-5 h-5 text-purple-400" />
          Monte Carlo Simulation
        </CardTitle>
        <p className="text-sm text-gray-400">
          Assess statistical significance and robustness through randomized trade simulations
        </p>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-gray-800/50 mb-4">
            <TabsTrigger value="config" className="data-[state=active]:bg-purple-600">
              <Settings className="w-4 h-4 mr-2" />
              Configuration
            </TabsTrigger>
            <TabsTrigger value="results" className="data-[state=active]:bg-purple-600" disabled={!result}>
              <BarChart3 className="w-4 h-4 mr-2" />
              Results
            </TabsTrigger>
            <TabsTrigger value="distribution" className="data-[state=active]:bg-purple-600" disabled={!result}>
              <Target className="w-4 h-4 mr-2" />
              Distribution
            </TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-gray-300">Number of Simulations</Label>
                <Input
                  type="number"
                  min={100}
                  max={10000}
                  step={100}
                  value={numSimulations}
                  onChange={(e) => setNumSimulations(Number(e.target.value))}
                  className="bg-gray-800 border-gray-700"
                />
                <p className="text-xs text-gray-500 mt-1">
                  More simulations = more accurate results
                </p>
              </div>
              <div>
                <Label className="text-gray-300">Confidence Level</Label>
                <Select value={String(confidenceLevel)} onValueChange={(v) => setConfidenceLevel(Number(v))}>
                  <SelectTrigger className="bg-gray-800 border-gray-700">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0.90">90%</SelectItem>
                    <SelectItem value="0.95">95%</SelectItem>
                    <SelectItem value="0.99">99%</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-gray-300">Ruin Threshold</Label>
                <Select value={String(ruinThreshold)} onValueChange={(v) => setRuinThreshold(Number(v))}>
                  <SelectTrigger className="bg-gray-800 border-gray-700">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0.25">25% of capital</SelectItem>
                    <SelectItem value="0.50">50% of capital</SelectItem>
                    <SelectItem value="0.75">75% of capital</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500 mt-1">
                  Equity level considered "ruin"
                </p>
              </div>
              <div>
                <Label className="text-gray-300">Randomization Method</Label>
                <Select value={method} onValueChange={(v) => setMethod(v as any)}>
                  <SelectTrigger className="bg-gray-800 border-gray-700">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="shuffle">Shuffle (reorder trades)</SelectItem>
                    <SelectItem value="bootstrap">Bootstrap (sample with replacement)</SelectItem>
                    <SelectItem value="both">Both methods</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="bg-gray-800/50 rounded-lg p-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-400">Trades available:</span>
                <span className="text-white font-medium">{trades.length}</span>
              </div>
              <div className="flex items-center justify-between text-sm mt-1">
                <span className="text-gray-400">Initial capital:</span>
                <span className="text-white font-medium">${initialCapital.toLocaleString()}</span>
              </div>
            </div>

            <Button
              onClick={runSimulation}
              disabled={monteCarloMutation.isPending || trades.length === 0}
              className="w-full bg-purple-600 hover:bg-purple-700"
            >
              {monteCarloMutation.isPending ? (
                <>Running {numSimulations} Simulations...</>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Run Monte Carlo Simulation
                </>
              )}
            </Button>

            {trades.length === 0 && (
              <p className="text-sm text-yellow-400 text-center">
                Run a backtest first to generate trades for simulation
              </p>
            )}
          </TabsContent>

          <TabsContent value="results">
            {result && (
              <div className="space-y-4">
                {/* Statistical Significance */}
                <div className="bg-gray-800/50 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-300 font-medium">Statistical Significance</span>
                    <div className="flex items-center gap-2">
                      {result.isStatisticallySignificant ? (
                        <CheckCircle className="w-5 h-5 text-green-400" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 text-yellow-400" />
                      )}
                      <span className={`font-bold ${getSignificanceColor(result.isStatisticallySignificant)}`}>
                        {result.isStatisticallySignificant ? 'SIGNIFICANT' : 'NOT SIGNIFICANT'}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4 mt-3">
                    <div className="text-center">
                      <div className="text-xs text-gray-400">p-value</div>
                      <div className={`text-lg font-bold ${result.pValue < 0.05 ? 'text-green-400' : 'text-yellow-400'}`}>
                        {result.pValue.toFixed(4)}
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-gray-400">z-score</div>
                      <div className="text-lg font-bold text-white">
                        {result.zScore.toFixed(2)}
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-gray-400">Confidence</div>
                      <div className="text-lg font-bold text-white">
                        {result.confidenceIntervals.return.level}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Probability Metrics */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-800/50 rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingUp className="w-4 h-4 text-green-400" />
                      <span className="text-xs text-gray-400">Probability of Profit</span>
                    </div>
                    <div className={`text-2xl font-bold ${getProbabilityColor(result.probabilityOfProfit, true)}`}>
                      {result.probabilityOfProfit.toFixed(1)}%
                    </div>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingDown className="w-4 h-4 text-red-400" />
                      <span className="text-xs text-gray-400">Probability of Ruin</span>
                    </div>
                    <div className={`text-2xl font-bold ${getProbabilityColor(result.probabilityOfRuin, false)}`}>
                      {result.probabilityOfRuin.toFixed(1)}%
                    </div>
                  </div>
                </div>

                {/* Return Statistics */}
                <div className="bg-gray-800/50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-300 mb-3 flex items-center gap-2">
                    <Percent className="w-4 h-4" />
                    Return Distribution
                  </h4>
                  <div className="grid grid-cols-4 gap-3 text-sm">
                    <div>
                      <span className="text-gray-500">Mean</span>
                      <div className={`font-bold ${result.returns.mean > 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {result.returns.mean.toFixed(2)}%
                      </div>
                    </div>
                    <div>
                      <span className="text-gray-500">Median</span>
                      <div className={`font-bold ${result.returns.median > 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {result.returns.median.toFixed(2)}%
                      </div>
                    </div>
                    <div>
                      <span className="text-gray-500">Std Dev</span>
                      <div className="font-bold text-white">
                        ±{result.returns.std.toFixed(2)}%
                      </div>
                    </div>
                    <div>
                      <span className="text-gray-500">Range</span>
                      <div className="font-bold text-white">
                        {result.returns.min.toFixed(1)}% to {result.returns.max.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-gray-700">
                    <div className="flex justify-between text-xs">
                      <span className="text-gray-500">
                        {result.confidenceIntervals.return.level}% CI: [{result.confidenceIntervals.return.lower.toFixed(2)}%, {result.confidenceIntervals.return.upper.toFixed(2)}%]
                      </span>
                      <span className="text-gray-500">
                        Original: {result.originalReturn.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Risk Metrics */}
                <div className="bg-gray-800/50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-300 mb-3 flex items-center gap-2">
                    <Shield className="w-4 h-4" />
                    Risk Metrics
                  </h4>
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div>
                      <span className="text-gray-500">VaR (95%)</span>
                      <div className="font-bold text-red-400">
                        {result.valueAtRisk95.toFixed(2)}%
                      </div>
                      <span className="text-xs text-gray-500">Worst 5% outcome</span>
                    </div>
                    <div>
                      <span className="text-gray-500">VaR (99%)</span>
                      <div className="font-bold text-red-400">
                        {result.valueAtRisk99.toFixed(2)}%
                      </div>
                      <span className="text-xs text-gray-500">Worst 1% outcome</span>
                    </div>
                    <div>
                      <span className="text-gray-500">CVaR (95%)</span>
                      <div className="font-bold text-red-400">
                        {result.conditionalVaR95.toFixed(2)}%
                      </div>
                      <span className="text-xs text-gray-500">Expected shortfall</span>
                    </div>
                  </div>
                </div>

                {/* Max Drawdown Stats */}
                <div className="bg-gray-800/50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-300 mb-3">Max Drawdown Distribution</h4>
                  <div className="grid grid-cols-4 gap-3 text-sm">
                    <div>
                      <span className="text-gray-500">Mean</span>
                      <div className="font-bold text-red-400">
                        {result.maxDrawdowns.mean.toFixed(2)}%
                      </div>
                    </div>
                    <div>
                      <span className="text-gray-500">Median</span>
                      <div className="font-bold text-red-400">
                        {result.maxDrawdowns.median.toFixed(2)}%
                      </div>
                    </div>
                    <div>
                      <span className="text-gray-500">95th Percentile</span>
                      <div className="font-bold text-red-400">
                        {result.maxDrawdowns.percentile95.toFixed(2)}%
                      </div>
                    </div>
                    <div>
                      <span className="text-gray-500">Max</span>
                      <div className="font-bold text-red-400">
                        {result.maxDrawdowns.max.toFixed(2)}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Simulation Info */}
                <div className="text-xs text-gray-500 text-center">
                  {result.numSimulations.toLocaleString()} simulations using {result.method} method in {result.executionTimeMs}ms
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="distribution">
            {result && (
              <div className="space-y-4">
                {/* Return Distribution Histogram */}
                <div className="bg-gray-800/50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-300 mb-3">Return Distribution</h4>
                  <div className="h-40 flex items-end gap-0.5">
                    {result.returnDistribution.map((bucket, i) => (
                      <div
                        key={i}
                        className="flex-1 flex flex-col items-center"
                        title={`${bucket.bucket.toFixed(1)}%: ${bucket.count} (${bucket.percentage.toFixed(1)}%)`}
                      >
                        <div
                          className={`w-full rounded-t ${bucket.bucket >= 0 ? 'bg-green-500/70' : 'bg-red-500/70'}`}
                          style={{ height: `${(bucket.percentage / maxBarHeight) * 100}%`, minHeight: bucket.count > 0 ? '2px' : '0' }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 mt-2">
                    <span>{result.returns.min.toFixed(1)}%</span>
                    <span>0%</span>
                    <span>{result.returns.max.toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-center gap-4 mt-2 text-xs">
                    <span className="flex items-center gap-1">
                      <div className="w-3 h-3 bg-green-500/70 rounded" />
                      Profitable
                    </span>
                    <span className="flex items-center gap-1">
                      <div className="w-3 h-3 bg-red-500/70 rounded" />
                      Loss
                    </span>
                  </div>
                </div>

                {/* Percentile Table */}
                <div className="bg-gray-800/50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-300 mb-3">Return Percentiles</h4>
                  <div className="grid grid-cols-5 gap-2 text-center text-sm">
                    <div className="bg-gray-900/50 rounded p-2">
                      <div className="text-xs text-gray-500">5th</div>
                      <div className={`font-bold ${result.returns.percentile5 > 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {result.returns.percentile5.toFixed(1)}%
                      </div>
                    </div>
                    <div className="bg-gray-900/50 rounded p-2">
                      <div className="text-xs text-gray-500">25th</div>
                      <div className={`font-bold ${result.returns.percentile25 > 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {result.returns.percentile25.toFixed(1)}%
                      </div>
                    </div>
                    <div className="bg-gray-900/50 rounded p-2">
                      <div className="text-xs text-gray-500">50th</div>
                      <div className={`font-bold ${result.returns.median > 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {result.returns.median.toFixed(1)}%
                      </div>
                    </div>
                    <div className="bg-gray-900/50 rounded p-2">
                      <div className="text-xs text-gray-500">75th</div>
                      <div className={`font-bold ${result.returns.percentile75 > 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {result.returns.percentile75.toFixed(1)}%
                      </div>
                    </div>
                    <div className="bg-gray-900/50 rounded p-2">
                      <div className="text-xs text-gray-500">95th</div>
                      <div className={`font-bold ${result.returns.percentile95 > 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {result.returns.percentile95.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Original vs Simulated Comparison */}
                <div className="bg-gray-800/50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-300 mb-3">Original vs Simulated</h4>
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-400">Return</span>
                        <span className="text-gray-400">
                          Original: <span className={result.originalReturn > 0 ? 'text-green-400' : 'text-red-400'}>{result.originalReturn.toFixed(2)}%</span>
                          {' | '}
                          Simulated Mean: <span className={result.returns.mean > 0 ? 'text-green-400' : 'text-red-400'}>{result.returns.mean.toFixed(2)}%</span>
                        </span>
                      </div>
                      <div className="relative h-2 bg-gray-700 rounded">
                        <div 
                          className="absolute h-full bg-purple-500 rounded"
                          style={{ 
                            left: `${Math.max(0, Math.min(100, 50 + (result.returns.min / (result.returns.max - result.returns.min)) * 50))}%`,
                            width: `${Math.max(1, (result.returns.max - result.returns.min) > 0 ? ((result.returns.percentile95 - result.returns.percentile5) / (result.returns.max - result.returns.min)) * 100 : 0)}%`
                          }}
                        />
                        <div 
                          className="absolute w-1 h-4 -top-1 bg-yellow-400 rounded"
                          style={{ 
                            left: `${Math.max(0, Math.min(100, 50 + (result.originalReturn - result.returns.mean) / (result.returns.std * 4) * 50))}%`
                          }}
                          title={`Original: ${result.originalReturn.toFixed(2)}%`}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-400">Max Drawdown</span>
                        <span className="text-gray-400">
                          Original: <span className="text-red-400">{result.originalMaxDrawdown.toFixed(2)}%</span>
                          {' | '}
                          Simulated Mean: <span className="text-red-400">{result.maxDrawdowns.mean.toFixed(2)}%</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
