import { useState, useCallback, useMemo } from 'react';
import { useAuth } from '@/_core/hooks/useAuth';
import { getLoginUrl } from '@/const';
import { trpc } from '@/lib/trpc';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Play, Save, Download, Rocket, Loader2, AlertCircle, CheckCircle2, TrendingUp, TrendingDown, Home, ExternalLink, Database, Cloud, TestTube } from 'lucide-react';
import { Link } from 'wouter';
import PineEditor from '@/components/PineEditor';
import PerformanceMetrics from '@/components/PerformanceMetrics';
import EquityChart from '@/components/EquityChart';
import TradeTable from '@/components/TradeTable';
import MonthlyHeatmap from '@/components/MonthlyHeatmap';
import YearlyBreakdown from '@/components/YearlyBreakdown';
import TradeDistributionChart from '@/components/TradeDistributionChart';
import ExportButtons from '@/components/ExportButtons';
import StrategyOptimizer from '@/components/StrategyOptimizer';
import { WalkForwardOptimizer } from '@/components/WalkForwardOptimizer';
import { MonteCarloSimulator } from '@/components/MonteCarloSimulator';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';
import { TradeHookDeployment } from '@/components/TradeHookDeployment';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

const DEFAULT_CODE = `//@version=5
strategy("My Strategy", overlay=true, default_qty_type=strategy.percent_of_equity, default_qty_value=100)

// Inputs
fastLength = input.int(10, "Fast SMA Length", minval=1)
slowLength = input.int(20, "Slow SMA Length", minval=1)

// Calculate SMAs
fastSMA = ta.sma(close, fastLength)
slowSMA = ta.sma(close, slowLength)

// Plot SMAs
plot(fastSMA, "Fast SMA", color=color.blue)
plot(slowSMA, "Slow SMA", color=color.red)

// Entry conditions
longCondition = ta.crossover(fastSMA, slowSMA)
shortCondition = ta.crossunder(fastSMA, slowSMA)

// Execute trades
if (longCondition)
    strategy.entry("Long", strategy.long)

if (shortCondition)
    strategy.close("Long")
`;

interface BacktestConfig {
  initialCapital: number;
  positionSize: number;
  positionSizeType: 'percent' | 'fixed';
  commission: number;
  slippage: number;
  pyramiding: number;
}

export default function Backtester() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [symbol, setSymbol] = useState('ES');
  const [startDate, setStartDate] = useState(() => {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 1);
    return date.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [config, setConfig] = useState<BacktestConfig>({
    initialCapital: 100000,
    positionSize: 100,
    positionSizeType: 'percent',
    commission: 2.5,
    slippage: 0.5,
    pyramiding: 1,
  });
  const [activeTab, setActiveTab] = useState('results');
  const [backtestResult, setBacktestResult] = useState<any>(null);
  const [isSaved, setIsSaved] = useState(false);

  const { user } = useAuth();
  const { data: symbols } = trpc.data.getSymbols.useQuery();
  const { data: samples } = trpc.samples.list.useQuery();

  const validateMutation = trpc.pine.validate.useMutation();
  const saveMutation = trpc.backtest.save.useMutation({
    onSuccess: () => {
      setIsSaved(true);
      toast.success('Backtest saved to history!');
    },
    onError: (error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });
  const backtestMutation = trpc.backtest.run.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        setBacktestResult(data);
        setActiveTab('results');
        setIsSaved(false); // Reset saved state for new backtest
        toast.success('Backtest completed successfully!');
      } else {
        toast.error(data.error || 'Backtest failed');
      }
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleValidate = useCallback(async () => {
    const result = await validateMutation.mutateAsync({ code });
    if (result.isValid) {
      toast.success('Pine Script is valid!');
    } else {
      toast.error(`Validation errors: ${result.errors.join(', ')}`);
    }
  }, [code, validateMutation]);

  const handleRunBacktest = useCallback(() => {
    backtestMutation.mutate({
      code,
      symbol,
      startDate,
      endDate,
      config,
      useSampleData: false, // Use real market data
    });
  }, [code, symbol, startDate, endDate, config, backtestMutation]);

  const handleLoadSample = useCallback((sampleCode: string) => {
    setCode(sampleCode);
    toast.success('Sample strategy loaded');
  }, []);

  const updateConfig = useCallback((key: keyof BacktestConfig, value: number | string) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  }, []);

  const handleSaveBacktest = useCallback(() => {
    if (!backtestResult || !user) {
      if (!user) {
        toast.error('Please sign in to save backtests');
      }
      return;
    }

    // Extract strategy name from code
    const nameMatch = code.match(/strategy\(["']([^"']+)["']/);
    const strategyName = nameMatch ? nameMatch[1] : 'Unnamed Strategy';

    saveMutation.mutate({
      strategyName,
      code,
      symbol,
      startDate,
      endDate,
      config,
      result: backtestResult.result,
      metrics: backtestResult.metrics,
    });
  }, [backtestResult, user, code, symbol, startDate, endDate, config, saveMutation]);

  const isLoading = backtestMutation.isPending;
  const isSaving = saveMutation.isPending;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/">
                <button className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
                  <Home className="w-5 h-5" />
                </button>
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-foreground">Pine Script Backtester</h1>
                <p className="text-sm text-muted-foreground">Test and validate your TradingView strategies</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleValidate} disabled={validateMutation.isPending}>
                {validateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                Validate
              </Button>
              <Button size="sm" onClick={handleRunBacktest} disabled={isLoading}>
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Play className="w-4 h-4 mr-2" />}
                Run Backtest
              </Button>
              {backtestResult && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleSaveBacktest} 
                  disabled={isSaving || isSaved || !user}
                  title={!user ? 'Sign in to save backtests' : isSaved ? 'Already saved' : 'Save to history'}
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : isSaved ? (
                    <CheckCircle2 className="w-4 h-4 mr-2 text-green-500" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  {isSaved ? 'Saved' : 'Save'}
                </Button>
              )}
              
              {/* Deploy to TradeHook Button */}
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    <Rocket className="w-4 h-4" />
                    Deploy
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Rocket className="w-5 h-5 text-primary" />
                      Deploy to TradeHook
                    </DialogTitle>
                    <DialogDescription>
                      Generate webhook URLs and TradingView alert templates for live trading
                    </DialogDescription>
                  </DialogHeader>
                  <TradeHookDeployment strategyCode={code} symbol={symbol} />
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
      </header>

      <div className="container py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Panel - Code Editor */}
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Strategy Code</CardTitle>
                  <Select onValueChange={(id) => {
                    const sample = samples?.find(s => s.id === id);
                    if (sample) handleLoadSample(sample.code);
                  }}>
                    <SelectTrigger className="w-[200px]">
                      <SelectValue placeholder="Load sample..." />
                    </SelectTrigger>
                    <SelectContent>
                      {samples?.map(sample => (
                        <SelectItem key={sample.id} value={sample.id}>
                          {sample.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                <PineEditor value={code} onChange={setCode} height="400px" />
              </CardContent>
            </Card>

            {/* Results Tabs */}
            {backtestResult && (
              <Card>
                <CardContent className="pt-6">
                  <Tabs value={activeTab} onValueChange={setActiveTab}>
                    {/* Data Source Indicator */}
                    {backtestResult.dataSource && (
                      <div className="mb-4 flex items-center gap-2 text-sm">
                        {backtestResult.dataSource.includes('Yahoo Finance') ? (
                          <Cloud className="w-4 h-4 text-blue-500" />
                        ) : backtestResult.dataSource.includes('Cache') ? (
                          <Database className="w-4 h-4 text-green-500" />
                        ) : (
                          <TestTube className="w-4 h-4 text-yellow-500" />
                        )}
                        <span className="text-muted-foreground">Data Source:</span>
                        <span className={`font-medium ${
                          backtestResult.dataSource.includes('Yahoo Finance') ? 'text-blue-500' :
                          backtestResult.dataSource.includes('Cache') ? 'text-green-500' :
                          'text-yellow-500'
                        }`}>
                          {backtestResult.dataSource}
                        </span>
                        {backtestResult.result?.equityCurve && (
                          <span className="text-muted-foreground ml-2">
                            ({backtestResult.result.equityCurve.length} data points)
                          </span>
                        )}
                      </div>
                    )}
                    <div className="flex items-center justify-between mb-4">
                      <TabsList className="grid grid-cols-6">
                      <TabsTrigger value="results">Results</TabsTrigger>
                      <TabsTrigger value="equity">Equity Curve</TabsTrigger>
                      <TabsTrigger value="trades">Trades</TabsTrigger>
                        <TabsTrigger value="monthly">Monthly</TabsTrigger>
                        <TabsTrigger value="yearly">Yearly</TabsTrigger>
                        <TabsTrigger value="distribution">Distribution</TabsTrigger>
                      </TabsList>
                      <ExportButtons 
                        metrics={backtestResult.metrics} 
                        trades={backtestResult.result.trades}
                        symbol={symbol}
                        startDate={startDate}
                        endDate={endDate}
                      />
                    </div>
                    <TabsContent value="results" className="mt-4">
                      <PerformanceMetrics metrics={backtestResult.metrics} />
                    </TabsContent>
                    <TabsContent value="equity" className="mt-4">
                      <EquityChart 
                        equityCurve={backtestResult.result.equityCurve} 
                        initialCapital={config.initialCapital}
                      />
                    </TabsContent>
                    <TabsContent value="trades" className="mt-4">
                      <TradeTable trades={backtestResult.result.trades} />
                    </TabsContent>
                    <TabsContent value="monthly" className="mt-4">
                      <MonthlyHeatmap monthlyReturns={backtestResult.metrics.monthlyReturns} />
                    </TabsContent>
                    <TabsContent value="yearly" className="mt-4">
                      <YearlyBreakdown yearlyReturns={backtestResult.metrics.yearlyReturns} />
                    </TabsContent>
                    <TabsContent value="distribution" className="mt-4">
                      <TradeDistributionChart distribution={backtestResult.distribution} />
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Panel - Configuration */}
          <div className="space-y-4">
            {/* Symbol & Date Range */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Backtest Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Symbol</Label>
                  <Select value={symbol} onValueChange={setSymbol}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {symbols?.map(s => (
                        <SelectItem key={s.symbol} value={s.symbol}>
                          {s.symbol} - {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Start Date</Label>
                    <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>End Date</Label>
                    <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Capital & Position */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Capital & Position</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Initial Capital ($)</Label>
                  <Input 
                    type="number" 
                    value={config.initialCapital} 
                    onChange={e => updateConfig('initialCapital', Number(e.target.value))}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Position Size</Label>
                  <div className="flex gap-2">
                    <Input 
                      type="number" 
                      value={config.positionSize} 
                      onChange={e => updateConfig('positionSize', Number(e.target.value))}
                      className="flex-1"
                    />
                    <Select 
                      value={config.positionSizeType} 
                      onValueChange={v => updateConfig('positionSizeType', v)}
                    >
                      <SelectTrigger className="w-[100px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percent">%</SelectItem>
                        <SelectItem value="fixed">Fixed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Pyramiding (max positions)</Label>
                  <Input 
                    type="number" 
                    value={config.pyramiding} 
                    onChange={e => updateConfig('pyramiding', Number(e.target.value))}
                    min={1}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Costs */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Trading Costs</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Commission ($ per trade)</Label>
                  <Input 
                    type="number" 
                    step="0.01"
                    value={config.commission} 
                    onChange={e => updateConfig('commission', Number(e.target.value))}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Slippage (ticks)</Label>
                  <Input 
                    type="number" 
                    step="0.1"
                    value={config.slippage} 
                    onChange={e => updateConfig('slippage', Number(e.target.value))}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Strategy Optimizer */}
            <StrategyOptimizer
              code={code}
              symbol={symbol}
              startDate={startDate}
              endDate={endDate}
              config={config}
              onApplyBest={(fast, slow) => {
                const newCode = code
                  .replace(/fastLength\s*=\s*input\.int\(\d+/, `fastLength = input.int(${fast}`)
                  .replace(/slowLength\s*=\s*input\.int\(\d+/, `slowLength = input.int(${slow}`);
                setCode(newCode);
                toast.success(`Applied: Fast SMA = ${fast}, Slow SMA = ${slow}`);
              }}
            />

            {/* Walk-Forward Optimization */}
            <WalkForwardOptimizer
              code={code}
              symbol={symbol}
              startDate={startDate}
              endDate={endDate}
              config={config}
            />

            {/* Monte Carlo Simulation */}
            {backtestResult && backtestResult.result.trades.length > 0 && (
              <MonteCarloSimulator
                trades={backtestResult.result.trades.map((t: any) => ({
                  pnl: t.pnl,
                  entryTime: t.entryTime,
                  exitTime: t.exitTime,
                  side: t.side || 'long',
                }))}
                initialCapital={config.initialCapital}
              />
            )}

            {/* Quick Stats */}
            {backtestResult && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">Quick Stats</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className={`text-2xl font-bold ${backtestResult.metrics.totalPnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        ${backtestResult.metrics.totalPnl.toFixed(0)}
                      </div>
                      <div className="text-xs text-muted-foreground">Total P&L</div>
                    </div>
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-2xl font-bold text-foreground">
                        {backtestResult.metrics.winRate.toFixed(1)}%
                      </div>
                      <div className="text-xs text-muted-foreground">Win Rate</div>
                    </div>
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-2xl font-bold text-foreground">
                        {backtestResult.metrics.profitFactor === Infinity ? '∞' : backtestResult.metrics.profitFactor.toFixed(2)}
                      </div>
                      <div className="text-xs text-muted-foreground">Profit Factor</div>
                    </div>
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-2xl font-bold text-red-500">
                        -{backtestResult.metrics.maxDrawdownPercent.toFixed(1)}%
                      </div>
                      <div className="text-xs text-muted-foreground">Max Drawdown</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Risk Disclosure Footer */}
      <RiskDisclosureFooter />
    </div>
  );
}
