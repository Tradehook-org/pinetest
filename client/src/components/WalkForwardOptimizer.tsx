import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  CheckCircle, 
  XCircle,
  BarChart3,
  Settings,
  Play,
  Plus,
  Trash2,
  Shield,
  Target
} from 'lucide-react';
import { trpc } from '@/lib/trpc';

interface ParameterRange {
  name: string;
  min: number;
  max: number;
  step: number;
}

interface WalkForwardOptimizerProps {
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
}

interface WindowResult {
  windowIndex: number;
  inSampleStart: Date;
  inSampleEnd: Date;
  inSampleBars: number;
  outOfSampleStart: Date;
  outOfSampleEnd: Date;
  outOfSampleBars: number;
  bestParameters: Record<string, number>;
  inSamplePerformance: {
    roi: number;
    sharpeRatio: number;
    maxDrawdown: number;
    winRate: number;
    totalTrades: number;
    profitFactor: number;
  };
  outOfSamplePerformance: {
    roi: number;
    sharpeRatio: number;
    maxDrawdown: number;
    winRate: number;
    totalTrades: number;
    profitFactor: number;
  };
  efficiencyRatio: number;
}

interface WalkForwardResult {
  windows: WindowResult[];
  summary: {
    avgEfficiencyRatio: number;
    stdEfficiencyRatio: number;
    outOfSampleWinRate: number;
    combinedOutOfSampleRoi: number;
    parameterStability: Record<string, { mean: number; std: number }>;
    robustnessScore: number;
    overfittingRisk: 'low' | 'medium' | 'high';
  };
  totalCombinationsTested: number;
  executionTimeMs: number;
}

export function WalkForwardOptimizer({ code, symbol, startDate, endDate, config }: WalkForwardOptimizerProps) {
  const [numWindows, setNumWindows] = useState(4);
  const [inSampleRatio, setInSampleRatio] = useState(0.7);
  const [parameterRanges, setParameterRanges] = useState<ParameterRange[]>([
    { name: 'fastLength', min: 5, max: 20, step: 5 },
    { name: 'slowLength', min: 20, max: 50, step: 10 },
  ]);
  const [result, setResult] = useState<WalkForwardResult | null>(null);
  const [activeTab, setActiveTab] = useState('config');

  const walkForwardMutation = trpc.backtest.walkForward.useMutation();

  const addParameter = () => {
    setParameterRanges([...parameterRanges, { name: '', min: 1, max: 10, step: 1 }]);
  };

  const removeParameter = (index: number) => {
    setParameterRanges(parameterRanges.filter((_, i) => i !== index));
  };

  const updateParameter = (index: number, field: keyof ParameterRange, value: string | number) => {
    const updated = [...parameterRanges];
    updated[index] = { ...updated[index], [field]: field === 'name' ? value : Number(value) };
    setParameterRanges(updated);
  };

  const runWalkForward = async () => {
    const validRanges = parameterRanges.filter(p => p.name.trim() !== '');
    
    const response = await walkForwardMutation.mutateAsync({
      code,
      symbol,
      startDate,
      endDate,
      config,
      walkForwardConfig: {
        numWindows,
        inSampleRatio,
        parameterRanges: validRanges,
      },
    });

    if (response.success && response.result) {
      setResult(response.result as WalkForwardResult);
      setActiveTab('results');
    }
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'low': return 'text-green-400';
      case 'medium': return 'text-yellow-400';
      case 'high': return 'text-red-400';
      default: return 'text-gray-400';
    }
  };

  const getRiskIcon = (risk: string) => {
    switch (risk) {
      case 'low': return <CheckCircle className="w-5 h-5 text-green-400" />;
      case 'medium': return <AlertTriangle className="w-5 h-5 text-yellow-400" />;
      case 'high': return <XCircle className="w-5 h-5 text-red-400" />;
      default: return null;
    }
  };

  return (
    <Card className="bg-gray-900/50 border-gray-800">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Shield className="w-5 h-5 text-teal-400" />
          Walk-Forward Optimization
        </CardTitle>
        <p className="text-sm text-gray-400">
          Validate strategy parameters and detect overfitting using out-of-sample testing
        </p>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-gray-800/50 mb-4">
            <TabsTrigger value="config" className="data-[state=active]:bg-teal-600">
              <Settings className="w-4 h-4 mr-2" />
              Configuration
            </TabsTrigger>
            <TabsTrigger value="results" className="data-[state=active]:bg-teal-600" disabled={!result}>
              <BarChart3 className="w-4 h-4 mr-2" />
              Results
            </TabsTrigger>
            <TabsTrigger value="windows" className="data-[state=active]:bg-teal-600" disabled={!result}>
              <Target className="w-4 h-4 mr-2" />
              Windows
            </TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="space-y-4">
            {/* Walk-Forward Settings */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-gray-300">Number of Windows</Label>
                <Input
                  type="number"
                  min={2}
                  max={10}
                  value={numWindows}
                  onChange={(e) => setNumWindows(Number(e.target.value))}
                  className="bg-gray-800 border-gray-700"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Data will be split into {numWindows} sequential windows
                </p>
              </div>
              <div>
                <Label className="text-gray-300">In-Sample Ratio</Label>
                <Input
                  type="number"
                  min={0.5}
                  max={0.9}
                  step={0.05}
                  value={inSampleRatio}
                  onChange={(e) => setInSampleRatio(Number(e.target.value))}
                  className="bg-gray-800 border-gray-700"
                />
                <p className="text-xs text-gray-500 mt-1">
                  {Math.round(inSampleRatio * 100)}% training, {Math.round((1 - inSampleRatio) * 100)}% testing
                </p>
              </div>
            </div>

            {/* Parameter Ranges */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-gray-300">Parameter Ranges</Label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={addParameter}
                  className="border-gray-700 hover:bg-gray-800"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Add Parameter
                </Button>
              </div>
              <div className="space-y-2">
                {parameterRanges.map((param, index) => (
                  <div key={index} className="flex items-center gap-2 bg-gray-800/50 p-2 rounded">
                    <Input
                      placeholder="Parameter name"
                      value={param.name}
                      onChange={(e) => updateParameter(index, 'name', e.target.value)}
                      className="bg-gray-900 border-gray-700 flex-1"
                    />
                    <Input
                      type="number"
                      placeholder="Min"
                      value={param.min}
                      onChange={(e) => updateParameter(index, 'min', e.target.value)}
                      className="bg-gray-900 border-gray-700 w-20"
                    />
                    <Input
                      type="number"
                      placeholder="Max"
                      value={param.max}
                      onChange={(e) => updateParameter(index, 'max', e.target.value)}
                      className="bg-gray-900 border-gray-700 w-20"
                    />
                    <Input
                      type="number"
                      placeholder="Step"
                      value={param.step}
                      onChange={(e) => updateParameter(index, 'step', e.target.value)}
                      className="bg-gray-900 border-gray-700 w-20"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeParameter(index)}
                      className="text-red-400 hover:text-red-300 hover:bg-red-900/20"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Total combinations: {parameterRanges.reduce((acc, p) => {
                  if (!p.name) return acc;
                  const steps = Math.floor((p.max - p.min) / p.step) + 1;
                  return acc * steps;
                }, 1)}
              </p>
            </div>

            <Button
              onClick={runWalkForward}
              disabled={walkForwardMutation.isPending || parameterRanges.filter(p => p.name).length === 0}
              className="w-full bg-teal-600 hover:bg-teal-700"
            >
              {walkForwardMutation.isPending ? (
                <>Running Walk-Forward Analysis...</>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Run Walk-Forward Optimization
                </>
              )}
            </Button>
          </TabsContent>

          <TabsContent value="results">
            {result && (
              <div className="space-y-4">
                {/* Robustness Score */}
                <div className="bg-gray-800/50 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-300 font-medium">Robustness Score</span>
                    <div className="flex items-center gap-2">
                      {getRiskIcon(result.summary.overfittingRisk)}
                      <span className={`font-bold text-2xl ${getRiskColor(result.summary.overfittingRisk)}`}>
                        {result.summary.robustnessScore}/100
                      </span>
                    </div>
                  </div>
                  <Progress 
                    value={result.summary.robustnessScore} 
                    className="h-2 bg-gray-700"
                  />
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm text-gray-400">
                      Overfitting Risk: <span className={getRiskColor(result.summary.overfittingRisk)}>
                        {result.summary.overfittingRisk.toUpperCase()}
                      </span>
                    </span>
                    <span className="text-sm text-gray-500">
                      {result.totalCombinationsTested} combinations tested in {(result.executionTimeMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                </div>

                {/* Summary Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="bg-gray-800/50 rounded-lg p-3">
                    <div className="text-xs text-gray-400 mb-1">Avg Efficiency Ratio</div>
                    <div className={`text-lg font-bold ${result.summary.avgEfficiencyRatio > 0.5 ? 'text-green-400' : 'text-red-400'}`}>
                      {(result.summary.avgEfficiencyRatio * 100).toFixed(1)}%
                    </div>
                    <div className="text-xs text-gray-500">
                      ±{(result.summary.stdEfficiencyRatio * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-3">
                    <div className="text-xs text-gray-400 mb-1">OOS Win Rate</div>
                    <div className={`text-lg font-bold ${result.summary.outOfSampleWinRate > 50 ? 'text-green-400' : 'text-red-400'}`}>
                      {result.summary.outOfSampleWinRate.toFixed(1)}%
                    </div>
                    <div className="text-xs text-gray-500">
                      {result.windows.filter(w => w.outOfSamplePerformance.roi > 0).length}/{result.windows.length} windows
                    </div>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-3">
                    <div className="text-xs text-gray-400 mb-1">Combined OOS ROI</div>
                    <div className={`text-lg font-bold ${result.summary.combinedOutOfSampleRoi > 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {result.summary.combinedOutOfSampleRoi > 0 ? '+' : ''}{result.summary.combinedOutOfSampleRoi.toFixed(2)}%
                    </div>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-3">
                    <div className="text-xs text-gray-400 mb-1">Windows Analyzed</div>
                    <div className="text-lg font-bold text-white">
                      {result.windows.length}
                    </div>
                  </div>
                </div>

                {/* Parameter Stability */}
                {Object.keys(result.summary.parameterStability).length > 0 && (
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <h4 className="text-sm font-medium text-gray-300 mb-3">Parameter Stability</h4>
                    <div className="space-y-2">
                      {Object.entries(result.summary.parameterStability).map(([name, stats]) => (
                        <div key={name} className="flex items-center justify-between">
                          <span className="text-gray-400">{name}</span>
                          <div className="flex items-center gap-4">
                            <span className="text-white">
                              Mean: {stats.mean.toFixed(1)}
                            </span>
                            <span className={`${stats.std < stats.mean * 0.2 ? 'text-green-400' : 'text-yellow-400'}`}>
                              Std: ±{stats.std.toFixed(1)}
                            </span>
                            <Badge variant={stats.std < stats.mean * 0.2 ? 'default' : 'secondary'}>
                              {stats.std < stats.mean * 0.2 ? 'Stable' : 'Variable'}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="windows">
            {result && (
              <div className="space-y-3">
                {result.windows.map((window, index) => (
                  <div key={index} className="bg-gray-800/50 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="border-gray-600">
                          Window {window.windowIndex + 1}
                        </Badge>
                        <span className="text-sm text-gray-400">
                          {new Date(window.inSampleStart).toLocaleDateString()} - {new Date(window.outOfSampleEnd).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-400">Efficiency:</span>
                        <span className={`font-bold ${window.efficiencyRatio > 0.5 ? 'text-green-400' : window.efficiencyRatio > 0 ? 'text-yellow-400' : 'text-red-400'}`}>
                          {(window.efficiencyRatio * 100).toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      {/* In-Sample */}
                      <div className="bg-gray-900/50 rounded p-3">
                        <div className="text-xs text-teal-400 font-medium mb-2">
                          In-Sample (Training) - {window.inSampleBars} bars
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <span className="text-gray-500">ROI:</span>
                            <span className={`ml-2 ${window.inSamplePerformance.roi > 0 ? 'text-green-400' : 'text-red-400'}`}>
                              {window.inSamplePerformance.roi.toFixed(2)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-500">Win Rate:</span>
                            <span className="ml-2 text-white">{window.inSamplePerformance.winRate.toFixed(1)}%</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Sharpe:</span>
                            <span className="ml-2 text-white">{window.inSamplePerformance.sharpeRatio.toFixed(2)}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Max DD:</span>
                            <span className="ml-2 text-red-400">{window.inSamplePerformance.maxDrawdown.toFixed(1)}%</span>
                          </div>
                        </div>
                      </div>

                      {/* Out-of-Sample */}
                      <div className="bg-gray-900/50 rounded p-3">
                        <div className="text-xs text-amber-400 font-medium mb-2">
                          Out-of-Sample (Testing) - {window.outOfSampleBars} bars
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <span className="text-gray-500">ROI:</span>
                            <span className={`ml-2 ${window.outOfSamplePerformance.roi > 0 ? 'text-green-400' : 'text-red-400'}`}>
                              {window.outOfSamplePerformance.roi.toFixed(2)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-500">Win Rate:</span>
                            <span className="ml-2 text-white">{window.outOfSamplePerformance.winRate.toFixed(1)}%</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Sharpe:</span>
                            <span className="ml-2 text-white">{window.outOfSamplePerformance.sharpeRatio.toFixed(2)}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Max DD:</span>
                            <span className="ml-2 text-red-400">{window.outOfSamplePerformance.maxDrawdown.toFixed(1)}%</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Best Parameters */}
                    <div className="mt-3 pt-3 border-t border-gray-700">
                      <span className="text-xs text-gray-400">Best Parameters: </span>
                      {Object.entries(window.bestParameters).map(([name, value], i) => (
                        <Badge key={name} variant="secondary" className="mr-1 bg-gray-700">
                          {name}={value}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
