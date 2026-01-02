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
  Sliders,
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  CheckCircle,
  BarChart3,
  Settings,
  Play,
  Plus,
  Trash2,
  Target,
  Info,
  Download,
  Grid3X3,
  Activity
} from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';

interface SensitivityAnalysisProps {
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

interface ParameterConfig {
  name: string;
  displayName: string;
  baseValue: number;
  range: number; // percentage deviation from base
  steps: number;
}

interface SensitivityResult {
  parameterName: string;
  displayName: string;
  baseValue: number;
  results: {
    value: number;
    deviation: number;
    roi: number;
    sharpeRatio: number;
    maxDrawdown: number;
    winRate: number;
    profitFactor: number;
    totalTrades: number;
  }[];
  sensitivity: {
    roiSensitivity: number;
    sharpeSensitivity: number;
    drawdownSensitivity: number;
    stabilityScore: number;
  };
  optimalValue: number;
  optimalRoi: number;
}

interface AnalysisResult {
  parameters: SensitivityResult[];
  correlationMatrix: { param1: string; param2: string; correlation: number }[];
  overallStability: number;
  recommendations: string[];
  executionTimeMs: number;
}

type AnalysisType = 'individual' | 'pairwise' | 'tornado';

export function SensitivityAnalysis({ 
  code, 
  symbol, 
  startDate, 
  endDate, 
  scriptType = 'pine',
  config 
}: SensitivityAnalysisProps) {
  // Analysis settings
  const [analysisType, setAnalysisType] = useState<AnalysisType>('individual');
  const [parameters, setParameters] = useState<ParameterConfig[]>([
    { name: 'fastLength', displayName: 'Fast Length', baseValue: 10, range: 50, steps: 5 },
    { name: 'slowLength', displayName: 'Slow Length', baseValue: 30, range: 50, steps: 5 },
  ]);
  const [targetMetric, setTargetMetric] = useState<'roi' | 'sharpe' | 'drawdown'>('roi');
  
  // State
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState('config');
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);

  const backtestMutation = trpc.backtest.run.useMutation();
  const ninjaBacktestMutation = trpc.ninjascript.backtest.useMutation();

  // Calculate total tests
  const totalTests = useMemo(() => {
    if (analysisType === 'individual') {
      return parameters.reduce((sum, p) => sum + p.steps, 0);
    } else if (analysisType === 'pairwise') {
      const pairs = (parameters.length * (parameters.length - 1)) / 2;
      return pairs * parameters[0]?.steps * parameters[0]?.steps || 0;
    }
    return parameters.reduce((sum, p) => sum + p.steps, 0);
  }, [parameters, analysisType]);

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

  // Run single backtest
  const runBacktest = async (params: Record<string, number>): Promise<{
    roi: number;
    sharpeRatio: number;
    maxDrawdown: number;
    winRate: number;
    profitFactor: number;
    totalTrades: number;
  } | null> => {
    const modifiedCode = modifyCode(code, params);
    
    try {
      let result;
      if (scriptType === 'pine') {
        result = await backtestMutation.mutateAsync({
          code: modifiedCode,
          symbol,
          startDate,
          endDate,
          config: { ...config, pyramiding: config.pyramiding || 1 },
          useSampleData: false,
        });
      } else {
        result = await ninjaBacktestMutation.mutateAsync({
          code: modifiedCode,
          symbol,
          startDate,
          endDate,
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
          profitFactor: result.metrics.profitFactor,
          totalTrades: result.metrics.totalTrades,
        };
      }
    } catch (error) {
      console.error('Backtest failed:', error);
    }
    return null;
  };

  // Generate parameter values for sensitivity test
  const generateValues = (param: ParameterConfig): number[] => {
    const values: number[] = [];
    const minValue = param.baseValue * (1 - param.range / 100);
    const maxValue = param.baseValue * (1 + param.range / 100);
    const step = (maxValue - minValue) / (param.steps - 1);
    
    for (let i = 0; i < param.steps; i++) {
      values.push(Math.round(minValue + i * step));
    }
    
    return values;
  };

  // Calculate sensitivity metrics
  const calculateSensitivity = (results: SensitivityResult['results']): SensitivityResult['sensitivity'] => {
    if (results.length < 2) {
      return { roiSensitivity: 0, sharpeSensitivity: 0, drawdownSensitivity: 0, stabilityScore: 100 };
    }

    const rois = results.map(r => r.roi);
    const sharpes = results.map(r => r.sharpeRatio);
    const drawdowns = results.map(r => r.maxDrawdown);
    const deviations = results.map(r => Math.abs(r.deviation));

    // Calculate sensitivity as change in metric per unit change in parameter
    const roiRange = Math.max(...rois) - Math.min(...rois);
    const sharpeRange = Math.max(...sharpes) - Math.min(...sharpes);
    const ddRange = Math.max(...drawdowns) - Math.min(...drawdowns);
    const devRange = Math.max(...deviations) - Math.min(...deviations);

    const roiSensitivity = devRange > 0 ? roiRange / devRange : 0;
    const sharpeSensitivity = devRange > 0 ? sharpeRange / devRange : 0;
    const drawdownSensitivity = devRange > 0 ? ddRange / devRange : 0;

    // Stability score: lower sensitivity = higher stability
    const avgSensitivity = (roiSensitivity + sharpeSensitivity * 10 + drawdownSensitivity) / 3;
    const stabilityScore = Math.max(0, 100 - avgSensitivity * 2);

    return {
      roiSensitivity,
      sharpeSensitivity,
      drawdownSensitivity,
      stabilityScore,
    };
  };

  // Run sensitivity analysis
  const runAnalysis = async () => {
    if (parameters.length === 0) {
      toast.error('Please add at least one parameter');
      return;
    }

    setIsRunning(true);
    setProgress(0);

    const startTime = Date.now();
    const paramResults: SensitivityResult[] = [];
    let testCount = 0;

    toast.info(`Running ${analysisType} sensitivity analysis...`);

    try {
      // Individual parameter analysis
      for (const param of parameters) {
        const values = generateValues(param);
        const results: SensitivityResult['results'] = [];

        for (const value of values) {
          const params: Record<string, number> = {};
          
          // Set all parameters to base values
          for (const p of parameters) {
            params[p.name] = p.baseValue;
          }
          
          // Override current parameter
          params[param.name] = value;

          const backtest = await runBacktest(params);
          
          if (backtest) {
            results.push({
              value,
              deviation: ((value - param.baseValue) / param.baseValue) * 100,
              ...backtest,
            });
          }

          testCount++;
          setProgress((testCount / totalTests) * 100);
        }

        const sensitivity = calculateSensitivity(results);
        
        // Find optimal value
        let optimalIdx = 0;
        let optimalMetric = -Infinity;
        
        results.forEach((r, idx) => {
          const metric = targetMetric === 'roi' ? r.roi : 
                        targetMetric === 'sharpe' ? r.sharpeRatio : 
                        -r.maxDrawdown;
          if (metric > optimalMetric) {
            optimalMetric = metric;
            optimalIdx = idx;
          }
        });

        paramResults.push({
          parameterName: param.name,
          displayName: param.displayName,
          baseValue: param.baseValue,
          results,
          sensitivity,
          optimalValue: results[optimalIdx]?.value || param.baseValue,
          optimalRoi: results[optimalIdx]?.roi || 0,
        });
      }

      // Calculate correlation matrix (simplified)
      const correlations: AnalysisResult['correlationMatrix'] = [];
      for (let i = 0; i < paramResults.length; i++) {
        for (let j = i + 1; j < paramResults.length; j++) {
          // Simple correlation based on ROI sensitivity direction
          const sens1 = paramResults[i].sensitivity.roiSensitivity;
          const sens2 = paramResults[j].sensitivity.roiSensitivity;
          const correlation = sens1 * sens2 > 0 ? 0.5 : -0.5; // Simplified
          
          correlations.push({
            param1: paramResults[i].displayName,
            param2: paramResults[j].displayName,
            correlation,
          });
        }
      }

      // Overall stability
      const avgStability = paramResults.reduce((sum, p) => sum + p.sensitivity.stabilityScore, 0) / paramResults.length;

      // Generate recommendations
      const recommendations: string[] = [];
      
      for (const param of paramResults) {
        if (param.sensitivity.stabilityScore < 50) {
          recommendations.push(`⚠️ ${param.displayName} is highly sensitive - small changes significantly impact performance`);
        }
        if (param.optimalValue !== param.baseValue) {
          const diff = ((param.optimalValue - param.baseValue) / param.baseValue * 100).toFixed(0);
          recommendations.push(`💡 Consider adjusting ${param.displayName} from ${param.baseValue} to ${param.optimalValue} (${diff}% change)`);
        }
      }

      if (avgStability > 70) {
        recommendations.push('✅ Strategy shows good parameter stability overall');
      } else if (avgStability < 40) {
        recommendations.push('⚠️ Strategy is highly parameter-dependent - consider simplifying');
      }

      setResult({
        parameters: paramResults,
        correlationMatrix: correlations,
        overallStability: avgStability,
        recommendations,
        executionTimeMs: Date.now() - startTime,
      });

      setActiveTab('results');
      toast.success(`Analysis complete! Overall stability: ${avgStability.toFixed(0)}%`);

    } catch (error) {
      console.error('Sensitivity analysis error:', error);
      toast.error('Sensitivity analysis failed');
    }

    setIsRunning(false);
  };

  // Parameter management
  const addParameter = () => {
    setParameters([...parameters, {
      name: `param${parameters.length + 1}`,
      displayName: `Parameter ${parameters.length + 1}`,
      baseValue: 10,
      range: 50,
      steps: 5,
    }]);
  };

  const removeParameter = (index: number) => {
    setParameters(parameters.filter((_, i) => i !== index));
  };

  const updateParameter = (index: number, field: keyof ParameterConfig, value: string | number) => {
    const updated = [...parameters];
    updated[index] = { 
      ...updated[index], 
      [field]: field === 'name' || field === 'displayName' ? value : Number(value) 
    };
    setParameters(updated);
  };

  // Export results
  const exportResults = () => {
    if (!result) return;
    
    const csv: string[] = ['Parameter,Value,Deviation%,ROI,Sharpe,MaxDD,WinRate,ProfitFactor'];
    
    for (const param of result.parameters) {
      for (const r of param.results) {
        csv.push([
          param.displayName,
          r.value,
          r.deviation.toFixed(1),
          r.roi.toFixed(2),
          r.sharpeRatio.toFixed(2),
          r.maxDrawdown.toFixed(2),
          r.winRate.toFixed(1),
          r.profitFactor.toFixed(2),
        ].join(','));
      }
    }

    const blob = new Blob([csv.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sensitivity_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="border-border/50">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sliders className="w-5 h-5 text-primary" />
          Sensitivity Analysis
        </CardTitle>
        <CardDescription>
          Analyze how parameter changes affect strategy performance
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
            <TabsTrigger value="tornado" disabled={!result}>
              <Activity className="w-4 h-4 mr-2" />
              Tornado
            </TabsTrigger>
          </TabsList>

          {/* Configuration Tab */}
          <TabsContent value="config" className="space-y-4">
            {/* Analysis Type */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Analysis Type</Label>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant={analysisType === 'individual' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setAnalysisType('individual')}
                >
                  <Sliders className="w-4 h-4 mr-2" />
                  Individual
                </Button>
                <Button
                  variant={analysisType === 'pairwise' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setAnalysisType('pairwise')}
                  disabled
                >
                  <Grid3X3 className="w-4 h-4 mr-2" />
                  Pairwise
                </Button>
                <Button
                  variant={analysisType === 'tornado' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setAnalysisType('tornado')}
                >
                  <Activity className="w-4 h-4 mr-2" />
                  Tornado
                </Button>
              </div>
            </div>

            {/* Target Metric */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Optimization Target</Label>
              <Select value={targetMetric} onValueChange={(v) => setTargetMetric(v as typeof targetMetric)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="roi">Return on Investment (ROI)</SelectItem>
                  <SelectItem value="sharpe">Sharpe Ratio</SelectItem>
                  <SelectItem value="drawdown">Minimum Drawdown</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Test Summary */}
            <div className="p-3 bg-muted/50 rounded-lg">
              <Label className="text-sm font-medium mb-2 block">Analysis Summary</Label>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Parameters:</span>{' '}
                  <span className="font-medium">{parameters.length}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Total tests:</span>{' '}
                  <span className="font-medium">{totalTests}</span>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Parameters Tab */}
          <TabsContent value="parameters" className="space-y-4">
            {parameters.map((param, index) => (
              <div key={index} className="p-3 border border-border/50 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <Input
                    value={param.displayName}
                    onChange={(e) => updateParameter(index, 'displayName', e.target.value)}
                    className="w-40 h-8 text-sm"
                    placeholder="Display Name"
                  />
                  {parameters.length > 1 && (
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
                    <Label className="text-xs text-muted-foreground">Base Value</Label>
                    <Input
                      type="number"
                      value={param.baseValue}
                      onChange={(e) => updateParameter(index, 'baseValue', e.target.value)}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Range (%)</Label>
                    <Input
                      type="number"
                      value={param.range}
                      onChange={(e) => updateParameter(index, 'range', e.target.value)}
                      className="h-8 text-sm"
                      min={10}
                      max={100}
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Steps</Label>
                    <Input
                      type="number"
                      value={param.steps}
                      onChange={(e) => updateParameter(index, 'steps', e.target.value)}
                      className="h-8 text-sm"
                      min={3}
                      max={20}
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Testing range: {Math.round(param.baseValue * (1 - param.range / 100))} to {Math.round(param.baseValue * (1 + param.range / 100))}
                </p>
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
                {/* Overall Stability */}
                <div className="p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Overall Stability Score</Label>
                      <p className="text-xs text-muted-foreground">Higher is better (less sensitive to parameter changes)</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-2xl font-bold ${
                        result.overallStability >= 70 ? 'text-green-500' : 
                        result.overallStability >= 40 ? 'text-yellow-500' : 'text-red-500'
                      }`}>
                        {result.overallStability.toFixed(0)}%
                      </p>
                    </div>
                  </div>
                </div>

                {/* Parameter Results */}
                {result.parameters.map((param, idx) => (
                  <div key={idx} className="p-3 border border-border/50 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <Label className="text-sm font-medium">{param.displayName}</Label>
                      <Badge variant={param.sensitivity.stabilityScore >= 60 ? 'default' : 'destructive'}>
                        Stability: {param.sensitivity.stabilityScore.toFixed(0)}%
                      </Badge>
                    </div>
                    
                    {/* Mini chart */}
                    <div className="h-16 flex items-end gap-0.5 mb-2">
                      {param.results.map((r, i) => {
                        const maxRoi = Math.max(...param.results.map(x => Math.abs(x.roi)));
                        const height = maxRoi > 0 ? (Math.abs(r.roi) / maxRoi) * 100 : 50;
                        const isOptimal = r.value === param.optimalValue;
                        return (
                          <div
                            key={i}
                            className={`flex-1 rounded-t transition-colors ${
                              r.roi >= 0 ? 'bg-green-500/60' : 'bg-red-500/60'
                            } ${isOptimal ? 'ring-2 ring-primary' : ''}`}
                            style={{ height: `${Math.max(4, height)}%` }}
                            title={`${r.value}: ${r.roi.toFixed(2)}% ROI`}
                          />
                        );
                      })}
                    </div>
                    
                    <div className="grid grid-cols-4 gap-2 text-xs">
                      <div>
                        <span className="text-muted-foreground">Base:</span>{' '}
                        <span className="font-medium">{param.baseValue}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Optimal:</span>{' '}
                        <span className="font-medium text-primary">{param.optimalValue}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Best ROI:</span>{' '}
                        <span className="font-medium text-green-500">{param.optimalRoi.toFixed(1)}%</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">ROI Sens:</span>{' '}
                        <span className="font-medium">{param.sensitivity.roiSensitivity.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Recommendations */}
                {result.recommendations.length > 0 && (
                  <div className="p-3 border border-border/50 rounded-lg">
                    <Label className="text-sm font-medium mb-2 block">Recommendations</Label>
                    <ul className="space-y-1 text-sm">
                      {result.recommendations.map((rec, idx) => (
                        <li key={idx}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Export Button */}
                <Button variant="outline" size="sm" onClick={exportResults} className="w-full">
                  <Download className="w-4 h-4 mr-2" />
                  Export Results to CSV
                </Button>
              </>
            )}
          </TabsContent>

          {/* Tornado Tab */}
          <TabsContent value="tornado" className="space-y-4">
            {result && (
              <div className="p-3 border border-border/50 rounded-lg">
                <Label className="text-sm font-medium mb-4 block">Tornado Chart - ROI Impact</Label>
                <div className="space-y-3">
                  {result.parameters
                    .sort((a, b) => {
                      const aRange = Math.max(...a.results.map(r => r.roi)) - Math.min(...a.results.map(r => r.roi));
                      const bRange = Math.max(...b.results.map(r => r.roi)) - Math.min(...b.results.map(r => r.roi));
                      return bRange - aRange;
                    })
                    .map((param, idx) => {
                      const minRoi = Math.min(...param.results.map(r => r.roi));
                      const maxRoi = Math.max(...param.results.map(r => r.roi));
                      const baseRoi = param.results.find(r => r.value === param.baseValue)?.roi || 0;
                      const maxAbsRoi = Math.max(Math.abs(minRoi), Math.abs(maxRoi));
                      
                      const leftWidth = maxAbsRoi > 0 ? (Math.abs(minRoi - baseRoi) / (2 * maxAbsRoi)) * 100 : 0;
                      const rightWidth = maxAbsRoi > 0 ? (Math.abs(maxRoi - baseRoi) / (2 * maxAbsRoi)) * 100 : 0;
                      
                      return (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="w-24 text-sm text-right truncate">{param.displayName}</span>
                          <div className="flex-1 flex items-center h-6">
                            <div className="w-1/2 flex justify-end">
                              <div 
                                className="h-full bg-red-500/60 rounded-l"
                                style={{ width: `${leftWidth}%` }}
                              />
                            </div>
                            <div className="w-px h-full bg-border" />
                            <div className="w-1/2">
                              <div 
                                className="h-full bg-green-500/60 rounded-r"
                                style={{ width: `${rightWidth}%` }}
                              />
                            </div>
                          </div>
                          <span className="w-20 text-xs text-muted-foreground">
                            {minRoi.toFixed(1)}% to {maxRoi.toFixed(1)}%
                          </span>
                        </div>
                      );
                    })}
                </div>
                <div className="flex justify-center mt-2 text-xs text-muted-foreground">
                  <span>← Negative Impact</span>
                  <span className="mx-4">|</span>
                  <span>Positive Impact →</span>
                </div>
              </div>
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
        {(activeTab === 'config' || activeTab === 'parameters') && (
          <Button
            onClick={runAnalysis}
            disabled={isRunning || parameters.length === 0}
            className="w-full mt-4"
          >
            {isRunning ? (
              <>
                <Sliders className="w-4 h-4 mr-2 animate-pulse" />
                Running Analysis...
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-2" />
                Run Sensitivity Analysis
              </>
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export default SensitivityAnalysis;
