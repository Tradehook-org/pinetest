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
  Target,
  Info,
  Calendar,
  Layers,
  ArrowRight,
  Download,
  RefreshCw
} from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';

interface ParameterRange {
  name: string;
  displayName: string;
  min: number;
  max: number;
  step: number;
}

interface WalkForwardOptimizerProps {
  code: string;
  symbol: string;
  startDate: string;
  endDate: string;
  scriptType?: 'pine' | 'ninjascript';
  config: {
    initialCapital: number;
    positionSize: number;
    positionSizeType: 'percent' | 'fixed';
    commission: number;
    slippage: number;
    pyramiding?: number;
    tickSize?: number;
  };
}

interface WindowResult {
  windowIndex: number;
  inSampleStart: string;
  inSampleEnd: string;
  inSampleBars: number;
  outOfSampleStart: string;
  outOfSampleEnd: string;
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
  degradation: number;
}

interface WalkForwardResult {
  windows: WindowResult[];
  summary: {
    avgEfficiencyRatio: number;
    stdEfficiencyRatio: number;
    outOfSampleWinRate: number;
    combinedOutOfSampleRoi: number;
    parameterStability: Record<string, { mean: number; std: number; cv: number }>;
    robustnessScore: number;
    overfittingRisk: 'low' | 'medium' | 'high';
    avgDegradation: number;
    consistencyScore: number;
  };
  totalCombinationsTested: number;
  executionTimeMs: number;
  analysisMode: string;
}

type AnalysisMode = 'rolling' | 'anchored' | 'expanding';
type WindowUnit = 'days' | 'weeks' | 'months';

const MODE_INFO: Record<AnalysisMode, { description: string; icon: React.ReactNode }> = {
  rolling: {
    description: 'Fixed-size windows that roll forward through time. Best for detecting regime changes.',
    icon: <RefreshCw className="w-4 h-4" />
  },
  anchored: {
    description: 'Fixed start date with expanding in-sample period. Best for cumulative learning.',
    icon: <Target className="w-4 h-4" />
  },
  expanding: {
    description: 'Both in-sample and out-of-sample expand over time. Best for growing datasets.',
    icon: <Layers className="w-4 h-4" />
  }
};

export function WalkForwardOptimizer({ 
  code, 
  symbol, 
  startDate, 
  endDate, 
  scriptType = 'pine',
  config 
}: WalkForwardOptimizerProps) {
  // Analysis settings
  const [analysisMode, setAnalysisMode] = useState<AnalysisMode>('rolling');
  const [numWindows, setNumWindows] = useState(4);
  const [inSampleRatio, setInSampleRatio] = useState(0.7);
  const [windowSize, setWindowSize] = useState(90);
  const [windowUnit, setWindowUnit] = useState<WindowUnit>('days');
  const [stepSize, setStepSize] = useState(30);
  
  // Parameter ranges
  const [parameterRanges, setParameterRanges] = useState<ParameterRange[]>([
    { name: 'fastLength', displayName: 'Fast Length', min: 5, max: 20, step: 5 },
    { name: 'slowLength', displayName: 'Slow Length', min: 20, max: 50, step: 10 },
  ]);
  
  // State
  const [result, setResult] = useState<WalkForwardResult | null>(null);
  const [activeTab, setActiveTab] = useState('config');
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentWindow, setCurrentWindow] = useState(0);

  const walkForwardMutation = trpc.backtest.walkForward.useMutation();
  const backtestMutation = trpc.backtest.run.useMutation();
  const ninjaBacktestMutation = trpc.ninjascript.backtest.useMutation();

  // Calculate total combinations
  const totalCombinations = useMemo(() => {
    return parameterRanges.reduce((acc, p) => {
      if (!p.name) return acc;
      const steps = Math.floor((p.max - p.min) / p.step) + 1;
      return acc * steps;
    }, 1);
  }, [parameterRanges]);

  // Generate windows based on mode
  const generateWindows = useMemo(() => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const totalDays = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    
    const windowDays = windowUnit === 'days' ? windowSize : 
                       windowUnit === 'weeks' ? windowSize * 7 : 
                       windowSize * 30;
    
    const windows: { inSampleStart: Date; inSampleEnd: Date; outOfSampleStart: Date; outOfSampleEnd: Date }[] = [];
    
    if (analysisMode === 'rolling') {
      // Rolling windows
      const inSampleDays = Math.floor(windowDays * inSampleRatio);
      const outOfSampleDays = windowDays - inSampleDays;
      
      let currentStart = new Date(start);
      while (currentStart.getTime() + windowDays * 24 * 60 * 60 * 1000 <= end.getTime()) {
        const inSampleEnd = new Date(currentStart.getTime() + inSampleDays * 24 * 60 * 60 * 1000);
        const outOfSampleEnd = new Date(currentStart.getTime() + windowDays * 24 * 60 * 60 * 1000);
        
        windows.push({
          inSampleStart: new Date(currentStart),
          inSampleEnd,
          outOfSampleStart: new Date(inSampleEnd),
          outOfSampleEnd
        });
        
        currentStart = new Date(currentStart.getTime() + stepSize * 24 * 60 * 60 * 1000);
        
        if (windows.length >= 20) break; // Limit windows
      }
    } else if (analysisMode === 'anchored') {
      // Anchored - fixed start, expanding in-sample
      const segmentSize = Math.floor(totalDays / numWindows);
      
      for (let i = 0; i < numWindows; i++) {
        const inSampleEnd = new Date(start.getTime() + (i + 1) * segmentSize * inSampleRatio * 24 * 60 * 60 * 1000);
        const outOfSampleStart = new Date(inSampleEnd);
        const outOfSampleEnd = new Date(Math.min(
          inSampleEnd.getTime() + segmentSize * (1 - inSampleRatio) * 24 * 60 * 60 * 1000,
          end.getTime()
        ));
        
        if (outOfSampleEnd > inSampleEnd) {
          windows.push({
            inSampleStart: new Date(start),
            inSampleEnd,
            outOfSampleStart,
            outOfSampleEnd
          });
        }
      }
    } else {
      // Expanding - both expand
      const segmentSize = Math.floor(totalDays / (numWindows + 1));
      
      for (let i = 0; i < numWindows; i++) {
        const inSampleStart = new Date(start);
        const inSampleEnd = new Date(start.getTime() + (i + 1) * segmentSize * 24 * 60 * 60 * 1000);
        const outOfSampleStart = new Date(inSampleEnd);
        const outOfSampleEnd = new Date(Math.min(
          inSampleEnd.getTime() + segmentSize * 24 * 60 * 60 * 1000,
          end.getTime()
        ));
        
        if (outOfSampleEnd > outOfSampleStart) {
          windows.push({
            inSampleStart,
            inSampleEnd,
            outOfSampleStart,
            outOfSampleEnd
          });
        }
      }
    }
    
    return windows;
  }, [startDate, endDate, analysisMode, numWindows, inSampleRatio, windowSize, windowUnit, stepSize]);

  // Modify code with parameters
  const modifyCode = (baseCode: string, params: Record<string, number>): string => {
    let modifiedCode = baseCode;
    
    if (scriptType === 'pine') {
      for (const [name, value] of Object.entries(params)) {
        const intPattern = new RegExp(`${name}\\s*=\\s*input\\.int\\(\\d+`, 'g');
        const floatPattern = new RegExp(`${name}\\s*=\\s*input\\.float\\([\\d.]+`, 'g');
        modifiedCode = modifiedCode.replace(intPattern, `${name} = input.int(${Math.round(value)}`);
        modifiedCode = modifiedCode.replace(floatPattern, `${name} = input.float(${value}`);
      }
    } else {
      for (const [name, value] of Object.entries(params)) {
        const pattern = new RegExp(`${name}\\s*=\\s*[\\d.]+`, 'g');
        modifiedCode = modifiedCode.replace(pattern, `${name} = ${value}`);
      }
    }
    
    return modifiedCode;
  };

  // Generate all parameter combinations
  const generateCombinations = (): Record<string, number>[] => {
    const combinations: Record<string, number>[] = [];
    const validParams = parameterRanges.filter(p => p.name.trim() !== '');
    
    const recurse = (index: number, current: Record<string, number>): void => {
      if (index === validParams.length) {
        combinations.push({ ...current });
        return;
      }
      
      const param = validParams[index];
      for (let value = param.min; value <= param.max; value += param.step) {
        current[param.name] = Math.round(value);
        recurse(index + 1, current);
      }
    };
    
    recurse(0, {});
    return combinations;
  };

  // Run single backtest
  const runBacktestForPeriod = async (
    params: Record<string, number>,
    periodStart: string,
    periodEnd: string
  ): Promise<{ roi: number; sharpeRatio: number; maxDrawdown: number; winRate: number; totalTrades: number; profitFactor: number } | null> => {
    const modifiedCode = modifyCode(code, params);
    
    try {
      let result;
      if (scriptType === 'pine') {
        result = await backtestMutation.mutateAsync({
          code: modifiedCode,
          symbol,
          startDate: periodStart,
          endDate: periodEnd,
          config: { ...config, pyramiding: config.pyramiding || 1 },
          useSampleData: false,
        });
      } else {
        result = await ninjaBacktestMutation.mutateAsync({
          code: modifiedCode,
          symbol,
          startDate: periodStart,
          endDate: periodEnd,
          config: { ...config, tickSize: config.tickSize || 0.25 },
          useSampleData: false,
        });
      }
      
      if (result.success && result.metrics) {
        return {
          roi: result.metrics.roi,
          sharpeRatio: result.metrics.sharpeRatio,
          maxDrawdown: result.metrics.maxDrawdownPercent,
          winRate: result.metrics.winRate,
          totalTrades: result.metrics.totalTrades,
          profitFactor: result.metrics.profitFactor,
        };
      }
    } catch (error) {
      console.error('Backtest failed:', error);
    }
    return null;
  };

  // Run walk-forward analysis
  const runWalkForward = async () => {
    const validRanges = parameterRanges.filter(p => p.name.trim() !== '');
    if (validRanges.length === 0) {
      toast.error('Please add at least one parameter range');
      return;
    }

    const windows = generateWindows;
    if (windows.length === 0) {
      toast.error('No valid windows could be generated. Adjust your settings.');
      return;
    }

    setIsRunning(true);
    setProgress(0);
    setCurrentWindow(0);

    const combinations = generateCombinations();
    const windowResults: WindowResult[] = [];
    
    toast.info(`Running ${analysisMode} walk-forward analysis with ${windows.length} windows...`);

    try {
      for (let w = 0; w < windows.length; w++) {
        setCurrentWindow(w + 1);
        const window = windows[w];
        
        // Find best parameters on in-sample period
        let bestParams: Record<string, number> = combinations[0];
        let bestSharpe = -Infinity;
        let bestInSamplePerf: any = null;
        
        for (let c = 0; c < combinations.length; c++) {
          const params = combinations[c];
          const perf = await runBacktestForPeriod(
            params,
            window.inSampleStart.toISOString().split('T')[0],
            window.inSampleEnd.toISOString().split('T')[0]
          );
          
          if (perf && perf.sharpeRatio > bestSharpe) {
            bestSharpe = perf.sharpeRatio;
            bestParams = params;
            bestInSamplePerf = perf;
          }
          
          setProgress(((w * combinations.length + c + 1) / (windows.length * combinations.length)) * 100);
        }
        
        // Test best parameters on out-of-sample period
        const outOfSamplePerf = await runBacktestForPeriod(
          bestParams,
          window.outOfSampleStart.toISOString().split('T')[0],
          window.outOfSampleEnd.toISOString().split('T')[0]
        );
        
        if (bestInSamplePerf && outOfSamplePerf) {
          const efficiencyRatio = bestInSamplePerf.roi !== 0 
            ? outOfSamplePerf.roi / bestInSamplePerf.roi 
            : 0;
          
          const degradation = bestInSamplePerf.roi - outOfSamplePerf.roi;
          
          windowResults.push({
            windowIndex: w + 1,
            inSampleStart: window.inSampleStart.toISOString().split('T')[0],
            inSampleEnd: window.inSampleEnd.toISOString().split('T')[0],
            inSampleBars: Math.floor((window.inSampleEnd.getTime() - window.inSampleStart.getTime()) / (1000 * 60 * 60 * 24)),
            outOfSampleStart: window.outOfSampleStart.toISOString().split('T')[0],
            outOfSampleEnd: window.outOfSampleEnd.toISOString().split('T')[0],
            outOfSampleBars: Math.floor((window.outOfSampleEnd.getTime() - window.outOfSampleStart.getTime()) / (1000 * 60 * 60 * 24)),
            bestParameters: bestParams,
            inSamplePerformance: bestInSamplePerf,
            outOfSamplePerformance: outOfSamplePerf,
            efficiencyRatio,
            degradation,
          });
        }
      }

      // Calculate summary statistics
      const efficiencyRatios = windowResults.map(w => w.efficiencyRatio);
      const avgEfficiency = efficiencyRatios.reduce((a, b) => a + b, 0) / efficiencyRatios.length;
      const stdEfficiency = Math.sqrt(
        efficiencyRatios.reduce((sum, e) => sum + Math.pow(e - avgEfficiency, 2), 0) / efficiencyRatios.length
      );
      
      const oosWinRate = windowResults.filter(w => w.outOfSamplePerformance.roi > 0).length / windowResults.length * 100;
      const combinedOosRoi = windowResults.reduce((sum, w) => sum + w.outOfSamplePerformance.roi, 0);
      const avgDegradation = windowResults.reduce((sum, w) => sum + w.degradation, 0) / windowResults.length;
      
      // Parameter stability
      const paramStability: Record<string, { mean: number; std: number; cv: number }> = {};
      for (const param of validRanges) {
        const values = windowResults.map(w => w.bestParameters[param.name]);
        const mean = values.reduce((a, b) => a + b, 0) / values.length;
        const std = Math.sqrt(values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length);
        const cv = mean !== 0 ? (std / Math.abs(mean)) * 100 : 0;
        paramStability[param.name] = { mean, std, cv };
      }
      
      // Robustness score (0-100)
      const robustnessScore = Math.max(0, Math.min(100,
        (avgEfficiency * 30) + 
        (oosWinRate * 0.3) + 
        (100 - Math.min(100, avgDegradation * 2)) * 0.2 +
        (100 - Math.min(100, Object.values(paramStability).reduce((sum, p) => sum + p.cv, 0) / validRanges.length)) * 0.2
      ));
      
      // Overfitting risk
      let overfittingRisk: 'low' | 'medium' | 'high' = 'low';
      if (avgEfficiency < 0.3 || avgDegradation > 20) {
        overfittingRisk = 'high';
      } else if (avgEfficiency < 0.6 || avgDegradation > 10) {
        overfittingRisk = 'medium';
      }
      
      // Consistency score
      const consistencyScore = Math.max(0, 100 - stdEfficiency * 50);

      setResult({
        windows: windowResults,
        summary: {
          avgEfficiencyRatio: avgEfficiency,
          stdEfficiencyRatio: stdEfficiency,
          outOfSampleWinRate: oosWinRate,
          combinedOutOfSampleRoi: combinedOosRoi,
          parameterStability: paramStability,
          robustnessScore,
          overfittingRisk,
          avgDegradation,
          consistencyScore,
        },
        totalCombinationsTested: combinations.length * windows.length,
        executionTimeMs: 0,
        analysisMode,
      });
      
      setActiveTab('results');
      toast.success(`Walk-forward analysis complete! Robustness: ${robustnessScore.toFixed(0)}%`);
      
    } catch (error) {
      console.error('Walk-forward error:', error);
      toast.error('Walk-forward analysis failed');
    }

    setIsRunning(false);
  };

  // Parameter management
  const addParameter = () => {
    setParameterRanges([...parameterRanges, { 
      name: `param${parameterRanges.length + 1}`, 
      displayName: `Parameter ${parameterRanges.length + 1}`,
      min: 1, 
      max: 10, 
      step: 1 
    }]);
  };

  const removeParameter = (index: number) => {
    setParameterRanges(parameterRanges.filter((_, i) => i !== index));
  };

  const updateParameter = (index: number, field: keyof ParameterRange, value: string | number) => {
    const updated = [...parameterRanges];
    updated[index] = { ...updated[index], [field]: field === 'name' || field === 'displayName' ? value : Number(value) };
    setParameterRanges(updated);
  };

  // Export results
  const exportResults = () => {
    if (!result) return;
    
    const headers = ['Window', 'IS Start', 'IS End', 'OOS Start', 'OOS End', 
      ...parameterRanges.map(p => p.displayName),
      'IS ROI', 'OOS ROI', 'Efficiency', 'Degradation'];
    
    const rows = result.windows.map(w => [
      w.windowIndex,
      w.inSampleStart,
      w.inSampleEnd,
      w.outOfSampleStart,
      w.outOfSampleEnd,
      ...parameterRanges.map(p => w.bestParameters[p.name]),
      w.inSamplePerformance.roi.toFixed(2),
      w.outOfSamplePerformance.roi.toFixed(2),
      w.efficiencyRatio.toFixed(2),
      w.degradation.toFixed(2),
    ]);
    
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `walkforward_${analysisMode}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'low': return 'text-green-500';
      case 'medium': return 'text-yellow-500';
      case 'high': return 'text-red-500';
      default: return 'text-muted-foreground';
    }
  };

  const getRiskIcon = (risk: string) => {
    switch (risk) {
      case 'low': return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'medium': return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'high': return <XCircle className="w-5 h-5 text-red-500" />;
      default: return null;
    }
  };

  return (
    <Card className="border-border/50">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Shield className="w-5 h-5 text-primary" />
          Walk-Forward Analysis
        </CardTitle>
        <CardDescription>
          Validate strategy robustness and detect overfitting using out-of-sample testing
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid grid-cols-4 mb-4">
            <TabsTrigger value="config">
              <Settings className="w-4 h-4 mr-2" />
              Config
            </TabsTrigger>
            <TabsTrigger value="parameters">
              <Target className="w-4 h-4 mr-2" />
              Params
            </TabsTrigger>
            <TabsTrigger value="results" disabled={!result}>
              <BarChart3 className="w-4 h-4 mr-2" />
              Results
            </TabsTrigger>
            <TabsTrigger value="windows" disabled={!result}>
              <Layers className="w-4 h-4 mr-2" />
              Windows
            </TabsTrigger>
          </TabsList>

          {/* Configuration Tab */}
          <TabsContent value="config" className="space-y-4">
            {/* Analysis Mode */}
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-2">
                Analysis Mode
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info className="w-3.5 h-3.5 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      <p>Choose how windows are structured for the analysis</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </Label>
              <div className="grid grid-cols-3 gap-2">
                {(['rolling', 'anchored', 'expanding'] as AnalysisMode[]).map((mode) => (
                  <Button
                    key={mode}
                    variant={analysisMode === mode ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setAnalysisMode(mode)}
                    className="flex items-center gap-2"
                  >
                    {MODE_INFO[mode].icon}
                    <span className="capitalize">{mode}</span>
                  </Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {MODE_INFO[analysisMode].description}
              </p>
            </div>

            {/* Mode-specific settings */}
            {analysisMode === 'rolling' ? (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm">Window Size</Label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      value={windowSize}
                      onChange={(e) => setWindowSize(Number(e.target.value))}
                      min={7}
                      className="flex-1"
                    />
                    <Select value={windowUnit} onValueChange={(v) => setWindowUnit(v as WindowUnit)}>
                      <SelectTrigger className="w-24">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="days">Days</SelectItem>
                        <SelectItem value="weeks">Weeks</SelectItem>
                        <SelectItem value="months">Months</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Step Size (days)</Label>
                  <Input
                    type="number"
                    value={stepSize}
                    onChange={(e) => setStepSize(Number(e.target.value))}
                    min={1}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <Label className="text-sm">Number of Windows</Label>
                <Input
                  type="number"
                  value={numWindows}
                  onChange={(e) => setNumWindows(Number(e.target.value))}
                  min={2}
                  max={10}
                />
              </div>
            )}

            {/* In-Sample Ratio */}
            <div className="space-y-2">
              <Label className="text-sm">In-Sample Ratio</Label>
              <Input
                type="number"
                value={inSampleRatio}
                onChange={(e) => setInSampleRatio(Number(e.target.value))}
                min={0.5}
                max={0.9}
                step={0.05}
              />
              <p className="text-xs text-muted-foreground">
                {Math.round(inSampleRatio * 100)}% training, {Math.round((1 - inSampleRatio) * 100)}% testing per window
              </p>
            </div>

            {/* Window Preview */}
            <div className="p-3 bg-muted/50 rounded-lg">
              <Label className="text-sm font-medium mb-2 block">Window Preview</Label>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total windows:</span>
                  <span className="font-medium">{generateWindows.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Combinations per window:</span>
                  <span className="font-medium">{totalCombinations}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total backtests:</span>
                  <span className="font-medium">{generateWindows.length * totalCombinations}</span>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Parameters Tab */}
          <TabsContent value="parameters" className="space-y-4">
            {parameterRanges.map((param, index) => (
              <div key={index} className="p-3 border border-border/50 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <Input
                    value={param.displayName}
                    onChange={(e) => updateParameter(index, 'displayName', e.target.value)}
                    className="w-40 h-8 text-sm"
                    placeholder="Display Name"
                  />
                  {parameterRanges.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => removeParameter(index)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <Label className="text-xs text-muted-foreground">Name</Label>
                    <Input
                      value={param.name}
                      onChange={(e) => updateParameter(index, 'name', e.target.value)}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Min</Label>
                    <Input
                      type="number"
                      value={param.min}
                      onChange={(e) => updateParameter(index, 'min', e.target.value)}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Max</Label>
                    <Input
                      type="number"
                      value={param.max}
                      onChange={(e) => updateParameter(index, 'max', e.target.value)}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Step</Label>
                    <Input
                      type="number"
                      value={param.step}
                      onChange={(e) => updateParameter(index, 'step', e.target.value)}
                      className="h-8 text-sm"
                    />
                  </div>
                </div>
              </div>
            ))}
            
            <Button variant="outline" size="sm" onClick={addParameter} className="w-full">
              <Plus className="w-4 h-4 mr-2" />
              Add Parameter
            </Button>
          </TabsContent>

          {/* Results Tab */}
          <TabsContent value="results" className="space-y-4">
            {result && (
              <>
                {/* Summary Cards */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      {getRiskIcon(result.summary.overfittingRisk)}
                      <span className="text-sm font-medium">Overfitting Risk</span>
                    </div>
                    <p className={`text-2xl font-bold capitalize ${getRiskColor(result.summary.overfittingRisk)}`}>
                      {result.summary.overfittingRisk}
                    </p>
                  </div>
                  <div className="p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Shield className="w-5 h-5 text-primary" />
                      <span className="text-sm font-medium">Robustness Score</span>
                    </div>
                    <p className="text-2xl font-bold">{result.summary.robustnessScore.toFixed(0)}%</p>
                  </div>
                </div>

                {/* Key Metrics */}
                <div className="grid grid-cols-4 gap-3">
                  <div className="p-3 border border-border/50 rounded-lg text-center">
                    <p className="text-xs text-muted-foreground">Avg Efficiency</p>
                    <p className={`text-lg font-bold ${result.summary.avgEfficiencyRatio >= 0.5 ? 'text-green-500' : 'text-red-500'}`}>
                      {(result.summary.avgEfficiencyRatio * 100).toFixed(0)}%
                    </p>
                  </div>
                  <div className="p-3 border border-border/50 rounded-lg text-center">
                    <p className="text-xs text-muted-foreground">OOS Win Rate</p>
                    <p className={`text-lg font-bold ${result.summary.outOfSampleWinRate >= 50 ? 'text-green-500' : 'text-red-500'}`}>
                      {result.summary.outOfSampleWinRate.toFixed(0)}%
                    </p>
                  </div>
                  <div className="p-3 border border-border/50 rounded-lg text-center">
                    <p className="text-xs text-muted-foreground">Combined OOS ROI</p>
                    <p className={`text-lg font-bold ${result.summary.combinedOutOfSampleRoi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                      {result.summary.combinedOutOfSampleRoi.toFixed(1)}%
                    </p>
                  </div>
                  <div className="p-3 border border-border/50 rounded-lg text-center">
                    <p className="text-xs text-muted-foreground">Avg Degradation</p>
                    <p className={`text-lg font-bold ${result.summary.avgDegradation <= 10 ? 'text-green-500' : 'text-red-500'}`}>
                      {result.summary.avgDegradation.toFixed(1)}%
                    </p>
                  </div>
                </div>

                {/* Parameter Stability */}
                <div className="p-3 border border-border/50 rounded-lg">
                  <Label className="text-sm font-medium mb-2 block">Parameter Stability</Label>
                  <div className="space-y-2">
                    {Object.entries(result.summary.parameterStability).map(([param, stats]) => (
                      <div key={param} className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">{param}</span>
                        <div className="flex items-center gap-4">
                          <span>Mean: {stats.mean.toFixed(1)}</span>
                          <span>Std: {stats.std.toFixed(2)}</span>
                          <Badge variant={stats.cv < 20 ? 'default' : stats.cv < 40 ? 'secondary' : 'destructive'}>
                            CV: {stats.cv.toFixed(0)}%
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Export Button */}
                <Button variant="outline" size="sm" onClick={exportResults} className="w-full">
                  <Download className="w-4 h-4 mr-2" />
                  Export Results to CSV
                </Button>
              </>
            )}
          </TabsContent>

          {/* Windows Tab */}
          <TabsContent value="windows" className="space-y-4">
            {result && (
              <div className="border border-border/50 rounded-lg overflow-hidden">
                <div className="max-h-80 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 sticky top-0">
                      <tr>
                        <th className="text-left p-2 font-medium">#</th>
                        <th className="text-left p-2 font-medium">Period</th>
                        <th className="text-right p-2 font-medium">IS ROI</th>
                        <th className="text-right p-2 font-medium">OOS ROI</th>
                        <th className="text-right p-2 font-medium">Efficiency</th>
                        <th className="text-center p-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.windows.map((window) => (
                        <tr key={window.windowIndex} className="border-t border-border/30 hover:bg-muted/30">
                          <td className="p-2">{window.windowIndex}</td>
                          <td className="p-2 text-xs">
                            <div>{window.inSampleStart} → {window.inSampleEnd}</div>
                            <div className="text-muted-foreground">{window.outOfSampleStart} → {window.outOfSampleEnd}</div>
                          </td>
                          <td className={`p-2 text-right ${window.inSamplePerformance.roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {window.inSamplePerformance.roi.toFixed(2)}%
                          </td>
                          <td className={`p-2 text-right ${window.outOfSamplePerformance.roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {window.outOfSamplePerformance.roi.toFixed(2)}%
                          </td>
                          <td className="p-2 text-right">
                            {(window.efficiencyRatio * 100).toFixed(0)}%
                          </td>
                          <td className="p-2 text-center">
                            {window.efficiencyRatio >= 0.5 ? (
                              <CheckCircle className="w-4 h-4 text-green-500 mx-auto" />
                            ) : window.efficiencyRatio >= 0.2 ? (
                              <AlertTriangle className="w-4 h-4 text-yellow-500 mx-auto" />
                            ) : (
                              <XCircle className="w-4 h-4 text-red-500 mx-auto" />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Progress Bar */}
        {isRunning && (
          <div className="mt-4 space-y-2">
            <Progress value={progress} className="h-2" />
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Window {currentWindow}/{generateWindows.length}</span>
              <span>{progress.toFixed(0)}% complete</span>
            </div>
          </div>
        )}

        {/* Run Button */}
        {(activeTab === 'config' || activeTab === 'parameters') && (
          <Button
            onClick={runWalkForward}
            disabled={isRunning || parameterRanges.filter(p => p.name).length === 0}
            className="w-full mt-4"
          >
            {isRunning ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                Running Analysis...
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-2" />
                Run Walk-Forward Analysis
              </>
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export default WalkForwardOptimizer;
