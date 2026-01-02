import { useState, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';
import { 
  Play, 
  Loader2, 
  TrendingUp, 
  TrendingDown, 
  Award, 
  BarChart3, 
  Settings2,
  Dna,
  Grid3X3,
  Shuffle,
  Target,
  Download,
  Info,
  Zap,
  Shield
} from 'lucide-react';

interface OptimizationResult {
  parameters: Record<string, number>;
  totalPnl: number;
  roi: number;
  winRate: number;
  sharpeRatio: number;
  sortinoRatio: number;
  maxDrawdown: number;
  profitFactor: number;
  trades: number;
  fitness: number;
}

interface ParameterConfig {
  name: string;
  displayName: string;
  min: number;
  max: number;
  step: number;
  type: 'int' | 'float';
}

interface StrategyOptimizerProps {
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
  onApplyBest?: (parameters: Record<string, number>) => void;
}

type OptimizationMethod = 'grid' | 'random' | 'genetic';
type TargetMetric = 'roi' | 'sharpe' | 'sortino' | 'calmar' | 'profitFactor';

const METHOD_INFO: Record<OptimizationMethod, { icon: React.ReactNode; description: string }> = {
  grid: {
    icon: <Grid3X3 className="w-4 h-4" />,
    description: 'Tests all possible combinations. Best for small parameter spaces.'
  },
  random: {
    icon: <Shuffle className="w-4 h-4" />,
    description: 'Randomly samples parameter space. Good for large search spaces.'
  },
  genetic: {
    icon: <Dna className="w-4 h-4" />,
    description: 'Evolves optimal parameters over generations. Best for complex optimization.'
  }
};

const METRIC_INFO: Record<TargetMetric, { label: string; description: string }> = {
  roi: { label: 'ROI', description: 'Return on Investment - Total percentage return' },
  sharpe: { label: 'Sharpe Ratio', description: 'Risk-adjusted return (higher is better)' },
  sortino: { label: 'Sortino Ratio', description: 'Downside risk-adjusted return' },
  calmar: { label: 'Calmar Ratio', description: 'Return divided by max drawdown' },
  profitFactor: { label: 'Profit Factor', description: 'Gross profit / Gross loss' }
};

export default function StrategyOptimizer({
  code,
  symbol,
  startDate,
  endDate,
  scriptType = 'pine',
  config,
  onApplyBest,
}: StrategyOptimizerProps) {
  // Optimization settings
  const [method, setMethod] = useState<OptimizationMethod>('grid');
  const [targetMetric, setTargetMetric] = useState<TargetMetric>('sharpe');
  const [minimizeDrawdown, setMinimizeDrawdown] = useState(true);
  
  // Method-specific settings
  const [maxIterations, setMaxIterations] = useState(100);
  const [populationSize, setPopulationSize] = useState(30);
  const [generations, setGenerations] = useState(20);
  const [mutationRate, setMutationRate] = useState(0.1);
  const [crossoverRate, setCrossoverRate] = useState(0.7);
  
  // Parameter ranges
  const [parameters, setParameters] = useState<ParameterConfig[]>([
    { name: 'fastLength', displayName: 'Fast Length', min: 5, max: 20, step: 1, type: 'int' },
    { name: 'slowLength', displayName: 'Slow Length', min: 15, max: 50, step: 1, type: 'int' },
  ]);
  
  // State
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentGeneration, setCurrentGeneration] = useState(0);
  const [results, setResults] = useState<OptimizationResult[]>([]);
  const [convergenceHistory, setConvergenceHistory] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState('settings');
  const [estimatedTime, setEstimatedTime] = useState<string | null>(null);

  const backtestMutation = trpc.backtest.run.useMutation();
  const ninjaBacktestMutation = trpc.ninjascript.backtest.useMutation();

  // Calculate total combinations for grid search
  const totalCombinations = useMemo(() => {
    let count = 1;
    for (const param of parameters) {
      const steps = Math.floor((param.max - param.min) / param.step) + 1;
      count *= steps;
    }
    return count;
  }, [parameters]);

  // Estimate time based on method
  const estimateTime = useCallback(() => {
    const avgTimePerBacktest = 0.5; // seconds
    let iterations: number;
    
    switch (method) {
      case 'grid':
        iterations = totalCombinations;
        break;
      case 'random':
        iterations = maxIterations;
        break;
      case 'genetic':
        iterations = populationSize * generations;
        break;
    }
    
    const totalSeconds = iterations * avgTimePerBacktest;
    if (totalSeconds < 60) {
      return `~${Math.ceil(totalSeconds)} seconds`;
    } else if (totalSeconds < 3600) {
      return `~${Math.ceil(totalSeconds / 60)} minutes`;
    } else {
      return `~${(totalSeconds / 3600).toFixed(1)} hours`;
    }
  }, [method, totalCombinations, maxIterations, populationSize, generations]);

  // Generate parameter combinations based on method
  const generateCombinations = useCallback((
    params: ParameterConfig[],
    method: OptimizationMethod,
    count: number
  ): Record<string, number>[] => {
    const combinations: Record<string, number>[] = [];
    
    if (method === 'grid') {
      // Generate all combinations using iterative approach
      const recurse = (index: number, current: Record<string, number>): void => {
        if (index === params.length) {
          combinations.push({ ...current });
          return;
        }
        
        const param = params[index];
        for (let value = param.min; value <= param.max; value += param.step) {
          current[param.name] = param.type === 'int' ? Math.round(value) : value;
          recurse(index + 1, current);
        }
      };
      recurse(0, {});
    } else {
      // Random sampling
      for (let i = 0; i < count; i++) {
        const combo: Record<string, number> = {};
        for (const param of params) {
          const range = param.max - param.min;
          let value = param.min + Math.random() * range;
          value = Math.round(value / param.step) * param.step;
          value = Math.max(param.min, Math.min(param.max, value));
          combo[param.name] = param.type === 'int' ? Math.round(value) : value;
        }
        combinations.push(combo);
      }
    }
    
    return combinations;
  }, []);

  // Modify code with parameters
  const modifyCode = useCallback((baseCode: string, params: Record<string, number>): string => {
    let modifiedCode = baseCode;
    
    if (scriptType === 'pine') {
      for (const [name, value] of Object.entries(params)) {
        // Match input.int or input.float patterns
        const intPattern = new RegExp(`${name}\\s*=\\s*input\\.int\\(\\d+`, 'g');
        const floatPattern = new RegExp(`${name}\\s*=\\s*input\\.float\\([\\d.]+`, 'g');
        
        modifiedCode = modifiedCode.replace(intPattern, `${name} = input.int(${Math.round(value)}`);
        modifiedCode = modifiedCode.replace(floatPattern, `${name} = input.float(${value}`);
      }
    } else {
      // NinjaScript parameter modification
      for (const [name, value] of Object.entries(params)) {
        const pattern = new RegExp(`${name}\\s*=\\s*[\\d.]+`, 'g');
        modifiedCode = modifiedCode.replace(pattern, `${name} = ${value}`);
      }
    }
    
    return modifiedCode;
  }, [scriptType]);

  // Calculate fitness score
  const calculateFitness = useCallback((metrics: any): number => {
    let fitness: number;
    
    switch (targetMetric) {
      case 'roi':
        fitness = metrics.roi || 0;
        break;
      case 'sharpe':
        fitness = metrics.sharpeRatio || 0;
        break;
      case 'sortino':
        fitness = metrics.sortinoRatio || 0;
        break;
      case 'calmar':
        fitness = metrics.calmarRatio || 0;
        break;
      case 'profitFactor':
        fitness = metrics.profitFactor || 0;
        break;
      default:
        fitness = metrics.roi || 0;
    }
    
    // Penalize high drawdown
    if (minimizeDrawdown && metrics.maxDrawdownPercent > 0) {
      const penalty = Math.min(1, metrics.maxDrawdownPercent / 50);
      fitness *= (1 - penalty * 0.5);
    }
    
    // Penalize low trade count
    if (metrics.totalTrades < 10) {
      fitness *= metrics.totalTrades / 10;
    }
    
    return fitness;
  }, [targetMetric, minimizeDrawdown]);

  // Run backtest for a parameter set
  const runSingleBacktest = useCallback(async (params: Record<string, number>): Promise<OptimizationResult | null> => {
    const modifiedCode = modifyCode(code, params);
    
    try {
      let result;
      
      if (scriptType === 'pine') {
        result = await backtestMutation.mutateAsync({
          code: modifiedCode,
          symbol,
          startDate,
          endDate,
          config: {
            ...config,
            pyramiding: config.pyramiding || 1,
          },
          useSampleData: false,
        });
      } else {
        result = await ninjaBacktestMutation.mutateAsync({
          code: modifiedCode,
          symbol,
          startDate,
          endDate,
          config: {
            ...config,
            tickSize: config.tickSize || 0.25,
          },
          useSampleData: false,
        });
      }
      
      if (result.success && result.metrics) {
        const fitness = calculateFitness(result.metrics);
        return {
          parameters: params,
          totalPnl: result.metrics.totalPnl,
          roi: result.metrics.roi,
          winRate: result.metrics.winRate,
          sharpeRatio: result.metrics.sharpeRatio,
          sortinoRatio: result.metrics.sortinoRatio || 0,
          maxDrawdown: result.metrics.maxDrawdownPercent,
          profitFactor: result.metrics.profitFactor,
          trades: result.metrics.totalTrades,
          fitness,
        };
      }
    } catch (error) {
      console.error('Backtest failed for params:', params, error);
    }
    
    return null;
  }, [code, symbol, startDate, endDate, config, scriptType, modifyCode, calculateFitness, backtestMutation, ninjaBacktestMutation]);

  // Genetic algorithm helpers
  const tournamentSelect = useCallback((population: OptimizationResult[], tournamentSize: number = 3): OptimizationResult => {
    const tournament: OptimizationResult[] = [];
    for (let i = 0; i < tournamentSize; i++) {
      const idx = Math.floor(Math.random() * population.length);
      tournament.push(population[idx]);
    }
    return tournament.sort((a, b) => b.fitness - a.fitness)[0];
  }, []);

  const crossover = useCallback((parent1: Record<string, number>, parent2: Record<string, number>): Record<string, number> => {
    const child: Record<string, number> = {};
    for (const param of parameters) {
      child[param.name] = Math.random() < 0.5 ? parent1[param.name] : parent2[param.name];
    }
    return child;
  }, [parameters]);

  const mutate = useCallback((individual: Record<string, number>): Record<string, number> => {
    const mutated = { ...individual };
    for (const param of parameters) {
      if (Math.random() < mutationRate) {
        const range = param.max - param.min;
        const mutation = (Math.random() - 0.5) * range * 0.2;
        let newValue = mutated[param.name] + mutation;
        newValue = Math.round(newValue / param.step) * param.step;
        newValue = Math.max(param.min, Math.min(param.max, newValue));
        mutated[param.name] = param.type === 'int' ? Math.round(newValue) : newValue;
      }
    }
    return mutated;
  }, [parameters, mutationRate]);

  // Main optimization runner
  const runOptimization = useCallback(async () => {
    setIsOptimizing(true);
    setResults([]);
    setProgress(0);
    setCurrentGeneration(0);
    setConvergenceHistory([]);
    setEstimatedTime(estimateTime());

    const allResults: OptimizationResult[] = [];
    const history: number[] = [];

    try {
      if (method === 'grid' || method === 'random') {
        const iterations = method === 'grid' ? totalCombinations : maxIterations;
        
        if (iterations > 500) {
          toast.error(`Too many iterations (${iterations}). Please reduce parameter ranges or use genetic algorithm.`);
          setIsOptimizing(false);
          return;
        }

        const combinations = generateCombinations(
          parameters,
          method,
          method === 'random' ? maxIterations : 0
        );

        toast.info(`Testing ${combinations.length} parameter combinations using ${method} search...`);

        for (let i = 0; i < combinations.length; i++) {
          const result = await runSingleBacktest(combinations[i]);
          if (result) {
            allResults.push(result);
          }
          setProgress(((i + 1) / combinations.length) * 100);
        }

      } else if (method === 'genetic') {
        toast.info(`Running genetic algorithm: ${populationSize} population × ${generations} generations`);

        // Initialize population
        let population = generateCombinations(parameters, 'random', populationSize);
        
        for (let gen = 0; gen < generations; gen++) {
          setCurrentGeneration(gen + 1);
          
          // Evaluate population
          const genResults: OptimizationResult[] = [];
          for (let i = 0; i < population.length; i++) {
            const result = await runSingleBacktest(population[i]);
            if (result) {
              genResults.push(result);
              allResults.push(result);
            }
            setProgress(((gen * populationSize + i + 1) / (generations * populationSize)) * 100);
          }

          // Sort by fitness
          genResults.sort((a, b) => b.fitness - a.fitness);
          
          // Track convergence
          if (genResults.length > 0) {
            history.push(genResults[0].fitness);
            setConvergenceHistory([...history]);
          }

          // Generate next generation
          if (gen < generations - 1) {
            const nextGen: Record<string, number>[] = [];
            
            // Elitism: keep top 10%
            const eliteCount = Math.max(1, Math.floor(populationSize * 0.1));
            for (let i = 0; i < eliteCount && i < genResults.length; i++) {
              nextGen.push({ ...genResults[i].parameters });
            }

            // Generate rest through crossover and mutation
            while (nextGen.length < populationSize) {
              const parent1 = tournamentSelect(genResults);
              const parent2 = tournamentSelect(genResults);
              
              let child: Record<string, number>;
              if (Math.random() < crossoverRate) {
                child = crossover(parent1.parameters, parent2.parameters);
              } else {
                child = { ...parent1.parameters };
              }
              
              child = mutate(child);
              nextGen.push(child);
            }

            population = nextGen;
          }
        }
      }

      // Sort all results by fitness
      allResults.sort((a, b) => b.fitness - a.fitness);
      
      // Remove duplicates
      const uniqueResults = allResults.filter((result, index, self) =>
        index === self.findIndex(r => 
          JSON.stringify(r.parameters) === JSON.stringify(result.parameters)
        )
      );

      setResults(uniqueResults);
      setActiveTab('results');

      if (uniqueResults.length > 0) {
        const best = uniqueResults[0];
        toast.success(
          `Optimization complete! Best ${METRIC_INFO[targetMetric].label}: ${
            targetMetric === 'roi' ? best.roi.toFixed(2) + '%' : 
            best[targetMetric === 'sharpe' ? 'sharpeRatio' : 
                 targetMetric === 'sortino' ? 'sortinoRatio' : 
                 targetMetric === 'calmar' ? 'sharpeRatio' : 'profitFactor'].toFixed(2)
          }`
        );
      } else {
        toast.error('No valid results from optimization');
      }

    } catch (error) {
      console.error('Optimization error:', error);
      toast.error('Optimization failed');
    }

    setIsOptimizing(false);
  }, [
    method, parameters, totalCombinations, maxIterations, populationSize, generations,
    generateCombinations, runSingleBacktest, tournamentSelect, crossover, mutate,
    crossoverRate, targetMetric, estimateTime
  ]);

  // Export results to CSV
  const exportToCSV = useCallback(() => {
    if (results.length === 0) return;

    const headers = [
      ...parameters.map(p => p.displayName),
      'ROI (%)', 'Win Rate (%)', 'Sharpe Ratio', 'Sortino Ratio',
      'Max Drawdown (%)', 'Profit Factor', 'Trades', 'Fitness'
    ];

    const rows = results.map(r => [
      ...parameters.map(p => r.parameters[p.name]),
      r.roi.toFixed(2),
      r.winRate.toFixed(2),
      r.sharpeRatio.toFixed(3),
      r.sortinoRatio.toFixed(3),
      r.maxDrawdown.toFixed(2),
      r.profitFactor.toFixed(2),
      r.trades,
      r.fitness.toFixed(4)
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `optimization_results_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [results, parameters]);

  const bestResult = results[0];
  const worstResult = results[results.length - 1];

  // Add/remove parameter
  const addParameter = () => {
    setParameters([...parameters, {
      name: `param${parameters.length + 1}`,
      displayName: `Parameter ${parameters.length + 1}`,
      min: 1,
      max: 100,
      step: 1,
      type: 'int'
    }]);
  };

  const removeParameter = (index: number) => {
    setParameters(parameters.filter((_, i) => i !== index));
  };

  const updateParameter = (index: number, field: keyof ParameterConfig, value: any) => {
    const updated = [...parameters];
    updated[index] = { ...updated[index], [field]: value };
    setParameters(updated);
  };

  return (
    <Card className="border-border/50">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <BarChart3 className="w-5 h-5 text-primary" />
          Strategy Optimizer
        </CardTitle>
        <CardDescription>
          Find optimal parameters using advanced optimization algorithms
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid grid-cols-3 mb-4">
            <TabsTrigger value="settings">
              <Settings2 className="w-4 h-4 mr-2" />
              Settings
            </TabsTrigger>
            <TabsTrigger value="parameters">
              <Target className="w-4 h-4 mr-2" />
              Parameters
            </TabsTrigger>
            <TabsTrigger value="results" disabled={results.length === 0}>
              <Award className="w-4 h-4 mr-2" />
              Results ({results.length})
            </TabsTrigger>
          </TabsList>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-4">
            {/* Optimization Method */}
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-2">
                Optimization Method
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info className="w-3.5 h-3.5 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      <p>Choose the algorithm for finding optimal parameters</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </Label>
              <div className="grid grid-cols-3 gap-2">
                {(['grid', 'random', 'genetic'] as OptimizationMethod[]).map((m) => (
                  <Button
                    key={m}
                    variant={method === m ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setMethod(m)}
                    className="flex items-center gap-2"
                  >
                    {METHOD_INFO[m].icon}
                    <span className="capitalize">{m}</span>
                  </Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {METHOD_INFO[method].description}
              </p>
            </div>

            {/* Target Metric */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Target Metric</Label>
              <Select value={targetMetric} onValueChange={(v) => setTargetMetric(v as TargetMetric)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(METRIC_INFO).map(([key, info]) => (
                    <SelectItem key={key} value={key}>
                      <div className="flex flex-col">
                        <span>{info.label}</span>
                        <span className="text-xs text-muted-foreground">{info.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Minimize Drawdown Toggle */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  Penalize High Drawdown
                </Label>
                <p className="text-xs text-muted-foreground">
                  Reduce fitness score for strategies with high drawdown
                </p>
              </div>
              <Switch checked={minimizeDrawdown} onCheckedChange={setMinimizeDrawdown} />
            </div>

            {/* Method-specific settings */}
            {method === 'random' && (
              <div className="space-y-2">
                <Label className="text-sm font-medium">Max Iterations</Label>
                <Input
                  type="number"
                  value={maxIterations}
                  onChange={(e) => setMaxIterations(Number(e.target.value))}
                  min={10}
                  max={1000}
                />
              </div>
            )}

            {method === 'genetic' && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Population Size</Label>
                  <Input
                    type="number"
                    value={populationSize}
                    onChange={(e) => setPopulationSize(Number(e.target.value))}
                    min={10}
                    max={100}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Generations</Label>
                  <Input
                    type="number"
                    value={generations}
                    onChange={(e) => setGenerations(Number(e.target.value))}
                    min={5}
                    max={50}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Mutation Rate</Label>
                  <Input
                    type="number"
                    value={mutationRate}
                    onChange={(e) => setMutationRate(Number(e.target.value))}
                    min={0}
                    max={1}
                    step={0.05}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Crossover Rate</Label>
                  <Input
                    type="number"
                    value={crossoverRate}
                    onChange={(e) => setCrossoverRate(Number(e.target.value))}
                    min={0}
                    max={1}
                    step={0.05}
                  />
                </div>
              </div>
            )}

            {/* Estimated time */}
            <div className="p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Estimated time:</span>
                <span className="font-medium">{estimateTime()}</span>
              </div>
              <div className="flex items-center justify-between text-sm mt-1">
                <span className="text-muted-foreground">Total iterations:</span>
                <span className="font-medium">
                  {method === 'grid' ? totalCombinations : 
                   method === 'random' ? maxIterations : 
                   populationSize * generations}
                </span>
              </div>
            </div>
          </TabsContent>

          {/* Parameters Tab */}
          <TabsContent value="parameters" className="space-y-4">
            {parameters.map((param, index) => (
              <div key={index} className="p-3 border border-border/50 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <Input
                    value={param.displayName}
                    onChange={(e) => updateParameter(index, 'displayName', e.target.value)}
                    className="w-40 h-8 text-sm"
                    placeholder="Display Name"
                  />
                  <div className="flex items-center gap-2">
                    <Select 
                      value={param.type} 
                      onValueChange={(v) => updateParameter(index, 'type', v)}
                    >
                      <SelectTrigger className="w-20 h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="int">Int</SelectItem>
                        <SelectItem value="float">Float</SelectItem>
                      </SelectContent>
                    </Select>
                    {parameters.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => removeParameter(index)}
                      >
                        ×
                      </Button>
                    )}
                  </div>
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
                      onChange={(e) => updateParameter(index, 'min', Number(e.target.value))}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Max</Label>
                    <Input
                      type="number"
                      value={param.max}
                      onChange={(e) => updateParameter(index, 'max', Number(e.target.value))}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Step</Label>
                    <Input
                      type="number"
                      value={param.step}
                      onChange={(e) => updateParameter(index, 'step', Number(e.target.value))}
                      className="h-8 text-sm"
                      step={param.type === 'float' ? 0.1 : 1}
                    />
                  </div>
                </div>
              </div>
            ))}
            
            <Button variant="outline" size="sm" onClick={addParameter} className="w-full">
              + Add Parameter
            </Button>
          </TabsContent>

          {/* Results Tab */}
          <TabsContent value="results" className="space-y-4">
            {/* Best Result */}
            {bestResult && (
              <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-green-500" />
                    <span className="font-semibold text-green-500">Best Parameters</span>
                  </div>
                  {onApplyBest && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onApplyBest(bestResult.parameters)}
                      className="border-green-500/50 text-green-500 hover:bg-green-500/10"
                    >
                      <Zap className="w-4 h-4 mr-1" />
                      Apply
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {parameters.map(p => (
                    <div key={p.name}>
                      <span className="text-muted-foreground">{p.displayName}:</span>{' '}
                      <span className="font-medium">{bestResult.parameters[p.name]}</span>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-green-500/20">
                  <div>
                    <span className="text-xs text-muted-foreground">ROI</span>
                    <p className={`font-medium ${bestResult.roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                      {bestResult.roi.toFixed(2)}%
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Sharpe</span>
                    <p className="font-medium">{bestResult.sharpeRatio.toFixed(2)}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Win Rate</span>
                    <p className="font-medium">{bestResult.winRate.toFixed(1)}%</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Max DD</span>
                    <p className="font-medium text-red-500">{bestResult.maxDrawdown.toFixed(1)}%</p>
                  </div>
                </div>
              </div>
            )}

            {/* Convergence Chart for Genetic Algorithm */}
            {method === 'genetic' && convergenceHistory.length > 0 && (
              <div className="p-3 border border-border/50 rounded-lg">
                <Label className="text-sm font-medium mb-2 block">Convergence History</Label>
                <div className="h-20 flex items-end gap-1">
                  {convergenceHistory.map((fitness, i) => {
                    const max = Math.max(...convergenceHistory);
                    const min = Math.min(...convergenceHistory);
                    const range = max - min || 1;
                    const height = ((fitness - min) / range) * 100;
                    return (
                      <div
                        key={i}
                        className="flex-1 bg-primary/60 rounded-t"
                        style={{ height: `${Math.max(5, height)}%` }}
                        title={`Gen ${i + 1}: ${fitness.toFixed(4)}`}
                      />
                    );
                  })}
                </div>
                <div className="flex justify-between text-xs text-muted-foreground mt-1">
                  <span>Gen 1</span>
                  <span>Gen {convergenceHistory.length}</span>
                </div>
              </div>
            )}

            {/* Results Table */}
            <div className="border border-border/50 rounded-lg overflow-hidden">
              <div className="max-h-60 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 sticky top-0">
                    <tr>
                      <th className="text-left p-2 font-medium">#</th>
                      {parameters.map(p => (
                        <th key={p.name} className="text-left p-2 font-medium">{p.displayName}</th>
                      ))}
                      <th className="text-right p-2 font-medium">ROI</th>
                      <th className="text-right p-2 font-medium">Sharpe</th>
                      <th className="text-right p-2 font-medium">Fitness</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.slice(0, 20).map((result, i) => (
                      <tr key={i} className="border-t border-border/30 hover:bg-muted/30">
                        <td className="p-2">{i + 1}</td>
                        {parameters.map(p => (
                          <td key={p.name} className="p-2">{result.parameters[p.name]}</td>
                        ))}
                        <td className={`p-2 text-right ${result.roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                          {result.roi.toFixed(2)}%
                        </td>
                        <td className="p-2 text-right">{result.sharpeRatio.toFixed(2)}</td>
                        <td className="p-2 text-right">{result.fitness.toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Export Button */}
            <Button variant="outline" size="sm" onClick={exportToCSV} className="w-full">
              <Download className="w-4 h-4 mr-2" />
              Export Results to CSV
            </Button>
          </TabsContent>
        </Tabs>

        {/* Progress Bar */}
        {isOptimizing && (
          <div className="mt-4 space-y-2">
            <Progress value={progress} className="h-2" />
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>
                {method === 'genetic' && currentGeneration > 0 
                  ? `Generation ${currentGeneration}/${generations}` 
                  : `${progress.toFixed(0)}% complete`}
              </span>
              <span>{estimatedTime}</span>
            </div>
          </div>
        )}

        {/* Run Button */}
        {activeTab !== 'results' && (
          <Button
            onClick={runOptimization}
            disabled={isOptimizing}
            className="w-full mt-4"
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
        )}
      </CardContent>
    </Card>
  );
}
