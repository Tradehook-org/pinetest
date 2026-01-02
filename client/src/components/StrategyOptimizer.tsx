import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';
import { Play, Loader2, TrendingUp, TrendingDown, Award, BarChart3 } from 'lucide-react';

interface OptimizationResult {
  fastLength: number;
  slowLength: number;
  totalPnl: number;
  roi: number;
  winRate: number;
  sharpeRatio: number;
  maxDrawdown: number;
  trades: number;
}

interface StrategyOptimizerProps {
  code: string;
  symbol: string;
  startDate: string;
  endDate: string;
  config: {
    initialCapital: number;
    positionSize: number;
    positionSizeType: 'percent' | 'fixed';
    commission: number;
    slippage: number;
    pyramiding: number;
  };
  onApplyBest?: (fastLength: number, slowLength: number) => void;
}

export default function StrategyOptimizer({
  code,
  symbol,
  startDate,
  endDate,
  config,
  onApplyBest,
}: StrategyOptimizerProps) {
  const [fastMin, setFastMin] = useState(5);
  const [fastMax, setFastMax] = useState(20);
  const [fastStep, setFastStep] = useState(5);
  const [slowMin, setSlowMin] = useState(15);
  const [slowMax, setSlowMax] = useState(50);
  const [slowStep, setSlowStep] = useState(5);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<OptimizationResult[]>([]);
  const [activeTab, setActiveTab] = useState('settings');

  const backtestMutation = trpc.backtest.run.useMutation();

  const runOptimization = useCallback(async () => {
    setIsOptimizing(true);
    setResults([]);
    setProgress(0);

    const combinations: Array<{ fast: number; slow: number }> = [];
    
    // Generate all valid combinations (fast must be less than slow)
    for (let fast = fastMin; fast <= fastMax; fast += fastStep) {
      for (let slow = slowMin; slow <= slowMax; slow += slowStep) {
        if (fast < slow) {
          combinations.push({ fast, slow });
        }
      }
    }

    if (combinations.length === 0) {
      toast.error('No valid parameter combinations. Fast SMA must be less than Slow SMA.');
      setIsOptimizing(false);
      return;
    }

    if (combinations.length > 100) {
      toast.error(`Too many combinations (${combinations.length}). Please reduce the range or increase step size.`);
      setIsOptimizing(false);
      return;
    }

    toast.info(`Testing ${combinations.length} parameter combinations...`);

    const optimizationResults: OptimizationResult[] = [];

    for (let i = 0; i < combinations.length; i++) {
      const { fast, slow } = combinations[i];
      
      // Replace SMA lengths in code
      const modifiedCode = code
        .replace(/fastLength\s*=\s*input\.int\(\d+/, `fastLength = input.int(${fast}`)
        .replace(/slowLength\s*=\s*input\.int\(\d+/, `slowLength = input.int(${slow}`);

      try {
        const result = await backtestMutation.mutateAsync({
          code: modifiedCode,
          symbol,
          startDate,
          endDate,
          config,
          useSampleData: false,
        });

        if (result.success && result.metrics) {
          optimizationResults.push({
            fastLength: fast,
            slowLength: slow,
            totalPnl: result.metrics.totalPnl,
            roi: result.metrics.roi,
            winRate: result.metrics.winRate,
            sharpeRatio: result.metrics.sharpeRatio,
            maxDrawdown: result.metrics.maxDrawdownPercent,
            trades: result.metrics.totalTrades,
          });
        }
      } catch (error) {
        console.error(`Optimization failed for fast=${fast}, slow=${slow}:`, error);
      }

      setProgress(((i + 1) / combinations.length) * 100);
    }

    // Sort by ROI descending
    optimizationResults.sort((a, b) => b.roi - a.roi);
    setResults(optimizationResults);
    setIsOptimizing(false);
    setActiveTab('results');
    
    if (optimizationResults.length > 0) {
      toast.success(`Optimization complete! Best ROI: ${optimizationResults[0].roi.toFixed(2)}%`);
    } else {
      toast.error('No valid results from optimization');
    }
  }, [fastMin, fastMax, fastStep, slowMin, slowMax, slowStep, code, symbol, startDate, endDate, config, backtestMutation]);

  const bestResult = results[0];
  const worstResult = results[results.length - 1];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-primary" />
          Strategy Optimizer
        </CardTitle>
        <CardDescription>
          Test multiple parameter combinations to find optimal settings
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid grid-cols-2 mb-4">
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="results" disabled={results.length === 0}>
              Results ({results.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="settings" className="space-y-4">
            {/* Fast SMA Parameters */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Fast SMA Length</Label>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label className="text-xs text-muted-foreground">Min</Label>
                  <Input
                    type="number"
                    value={fastMin}
                    onChange={(e) => setFastMin(Number(e.target.value))}
                    min={1}
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Max</Label>
                  <Input
                    type="number"
                    value={fastMax}
                    onChange={(e) => setFastMax(Number(e.target.value))}
                    min={1}
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Step</Label>
                  <Input
                    type="number"
                    value={fastStep}
                    onChange={(e) => setFastStep(Number(e.target.value))}
                    min={1}
                  />
                </div>
              </div>
            </div>

            {/* Slow SMA Parameters */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Slow SMA Length</Label>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label className="text-xs text-muted-foreground">Min</Label>
                  <Input
                    type="number"
                    value={slowMin}
                    onChange={(e) => setSlowMin(Number(e.target.value))}
                    min={1}
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Max</Label>
                  <Input
                    type="number"
                    value={slowMax}
                    onChange={(e) => setSlowMax(Number(e.target.value))}
                    min={1}
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Step</Label>
                  <Input
                    type="number"
                    value={slowStep}
                    onChange={(e) => setSlowStep(Number(e.target.value))}
                    min={1}
                  />
                </div>
              </div>
            </div>

            {/* Combinations Preview */}
            <div className="text-sm text-muted-foreground">
              {(() => {
                let count = 0;
                for (let fast = fastMin; fast <= fastMax; fast += fastStep) {
                  for (let slow = slowMin; slow <= slowMax; slow += slowStep) {
                    if (fast < slow) count++;
                  }
                }
                return `${count} combinations will be tested`;
              })()}
            </div>

            {/* Progress Bar */}
            {isOptimizing && (
              <div className="space-y-2">
                <Progress value={progress} className="h-2" />
                <p className="text-sm text-muted-foreground text-center">
                  {progress.toFixed(0)}% complete
                </p>
              </div>
            )}

            {/* Run Button */}
            <Button
              onClick={runOptimization}
              disabled={isOptimizing}
              className="w-full"
            >
              {isOptimizing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Optimizing...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Run Optimization
                </>
              )}
            </Button>
          </TabsContent>

          <TabsContent value="results" className="space-y-4">
            {/* Best Result Card */}
            {bestResult && (
              <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Award className="w-5 h-5 text-green-500" />
                  <span className="font-semibold text-green-500">Best Parameters</span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Fast SMA:</span>{' '}
                    <span className="font-medium">{bestResult.fastLength}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Slow SMA:</span>{' '}
                    <span className="font-medium">{bestResult.slowLength}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">ROI:</span>{' '}
                    <span className={`font-medium ${bestResult.roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                      {bestResult.roi.toFixed(2)}%
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Win Rate:</span>{' '}
                    <span className="font-medium">{bestResult.winRate.toFixed(1)}%</span>
                  </div>
                </div>
                {onApplyBest && (
                  <Button
                    size="sm"
                    className="mt-3"
                    onClick={() => onApplyBest(bestResult.fastLength, bestResult.slowLength)}
                  >
                    Apply Best Parameters
                  </Button>
                )}
              </div>
            )}

            {/* Results Table */}
            <div className="max-h-[300px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background">
                  <tr className="border-b">
                    <th className="text-left py-2 px-2">Fast</th>
                    <th className="text-left py-2 px-2">Slow</th>
                    <th className="text-right py-2 px-2">ROI</th>
                    <th className="text-right py-2 px-2">Win%</th>
                    <th className="text-right py-2 px-2">Sharpe</th>
                    <th className="text-right py-2 px-2">Max DD</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((result, index) => (
                    <tr
                      key={`${result.fastLength}-${result.slowLength}`}
                      className={`border-b hover:bg-muted/50 ${index === 0 ? 'bg-green-500/5' : ''}`}
                    >
                      <td className="py-2 px-2">{result.fastLength}</td>
                      <td className="py-2 px-2">{result.slowLength}</td>
                      <td className={`py-2 px-2 text-right ${result.roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        {result.roi.toFixed(2)}%
                      </td>
                      <td className="py-2 px-2 text-right">{result.winRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-right">{result.sharpeRatio.toFixed(2)}</td>
                      <td className="py-2 px-2 text-right text-red-500">-{result.maxDrawdown.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Summary Stats */}
            {results.length > 1 && (
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2 bg-muted rounded text-center">
                  <div className="text-muted-foreground">Best ROI</div>
                  <div className={`font-medium ${bestResult.roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                    {bestResult.roi.toFixed(2)}%
                  </div>
                </div>
                <div className="p-2 bg-muted rounded text-center">
                  <div className="text-muted-foreground">Worst ROI</div>
                  <div className={`font-medium ${worstResult.roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                    {worstResult.roi.toFixed(2)}%
                  </div>
                </div>
                <div className="p-2 bg-muted rounded text-center">
                  <div className="text-muted-foreground">Avg ROI</div>
                  <div className="font-medium">
                    {(results.reduce((sum, r) => sum + r.roi, 0) / results.length).toFixed(2)}%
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
