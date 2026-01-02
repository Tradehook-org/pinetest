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
import { Play, Save, Download, Rocket, Loader2, AlertCircle, CheckCircle2, TrendingUp, TrendingDown, Home, ExternalLink, Database, Cloud, TestTube, Code2 } from 'lucide-react';
import { Link } from 'wouter';
import { useCanonical, usePageMeta } from '@/hooks/useCanonical';
import StrategyEditor, { ScriptType } from '@/components/StrategyEditor';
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
import { ninjaScriptSamples, defaultNinjaScriptTemplate } from '@/lib/ninjaScriptSamples';

const DEFAULT_PINE_CODE = `//@version=5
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
  tickSize?: number;
}

export default function Backtester() {
  // SEO: Set canonical URL and page meta
  useCanonical('/backtest');
  usePageMeta({
    title: 'Strategy Backtester',
    description: 'Backtest your Pine Script and NinjaScript trading strategies with historical futures data. Analyze performance metrics and optimize parameters.',
    keywords: 'backtest, Pine Script, NinjaScript, strategy testing, trading simulator, futures backtesting'
  });

  const [scriptType, setScriptType] = useState<ScriptType>('pine');
  const [code, setCode] = useState(DEFAULT_PINE_CODE);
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
    tickSize: 0.25,
  });
  const [activeTab, setActiveTab] = useState('results');
  const [backtestResult, setBacktestResult] = useState<any>(null);
  const [isSaved, setIsSaved] = useState(false);

  const { user } = useAuth();
  const { data: symbols } = trpc.data.getSymbols.useQuery();
  const { data: samples } = trpc.samples.list.useQuery();

  // Pine Script mutations
  const validatePineMutation = trpc.pine.validate.useMutation();
  const backtestPineMutation = trpc.backtest.run.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        setBacktestResult(data);
        setActiveTab('results');
        setIsSaved(false);
        toast.success('Backtest completed successfully!');
      } else {
        toast.error(data.error || 'Backtest failed');
      }
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  // NinjaScript mutations
  const validateNinjaMutation = trpc.ninjascript.validate.useMutation();
  const backtestNinjaMutation = trpc.ninjascript.backtest.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        setBacktestResult(data);
        setActiveTab('results');
        setIsSaved(false);
        toast.success('NinjaScript backtest completed!');
      } else {
        toast.error(data.error || 'Backtest failed');
      }
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const saveMutation = trpc.backtest.save.useMutation({
    onSuccess: () => {
      setIsSaved(true);
      toast.success('Backtest saved to history!');
    },
    onError: (error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });

  const handleValidate = useCallback(async () => {
    if (scriptType === 'pine') {
      const result = await validatePineMutation.mutateAsync({ code });
      if (result.isValid) {
        toast.success('Pine Script is valid!');
      } else {
        toast.error(`Validation errors: ${result.errors.join(', ')}`);
      }
    } else {
      const result = await validateNinjaMutation.mutateAsync({ code });
      if (result.isValid) {
        toast.success('NinjaScript is valid!');
        if (result.warnings.length > 0) {
          toast.warning(`Warnings: ${result.warnings.join(', ')}`);
        }
      } else {
        toast.error(`Validation errors: ${result.errors.join(', ')}`);
      }
    }
  }, [code, scriptType, validatePineMutation, validateNinjaMutation]);

  const handleRunBacktest = useCallback(() => {
    if (scriptType === 'pine') {
      backtestPineMutation.mutate({
        code,
        symbol,
        startDate,
        endDate,
        config,
        useSampleData: false,
      });
    } else {
      backtestNinjaMutation.mutate({
        code,
        symbol,
        startDate,
        endDate,
        config: {
          initialCapital: config.initialCapital,
          positionSize: config.positionSize,
          positionSizeType: config.positionSizeType,
          commission: config.commission,
          slippage: config.slippage,
          tickSize: config.tickSize,
        },
        useSampleData: false,
      });
    }
  }, [code, symbol, startDate, endDate, config, scriptType, backtestPineMutation, backtestNinjaMutation]);

  const handleLoadSample = useCallback((sampleCode: string) => {
    setCode(sampleCode);
    toast.success('Sample strategy loaded');
  }, []);

  const handleScriptTypeChange = useCallback((newType: ScriptType) => {
    setScriptType(newType);
    setBacktestResult(null);
    if (newType === 'pine') {
      setCode(DEFAULT_PINE_CODE);
    } else {
      setCode(defaultNinjaScriptTemplate);
    }
    toast.info(`Switched to ${newType === 'pine' ? 'Pine Script' : 'NinjaScript'} mode`);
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
    let strategyName = 'Unnamed Strategy';
    if (scriptType === 'pine') {
      const nameMatch = code.match(/strategy\(["']([^"']+)["']/);
      strategyName = nameMatch ? nameMatch[1] : 'Unnamed Strategy';
    } else {
      const nameMatch = code.match(/Name\s*=\s*["']([^"']+)["']/);
      strategyName = nameMatch ? nameMatch[1] : 'Unnamed NinjaScript Strategy';
    }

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
  }, [backtestResult, user, code, symbol, startDate, endDate, config, saveMutation, scriptType]);

  const isLoading = backtestPineMutation.isPending || backtestNinjaMutation.isPending;
  const isValidating = validatePineMutation.isPending || validateNinjaMutation.isPending;
  const isSaving = saveMutation.isPending;

  // Get appropriate samples based on script type
  const currentSamples = scriptType === 'pine' ? samples : ninjaScriptSamples;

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
                <h1 className="text-2xl font-bold text-foreground">
                  {scriptType === 'pine' ? 'Pine Script' : 'NinjaScript'} Backtester
                </h1>
                <p className="text-sm text-muted-foreground">
                  Test and validate your {scriptType === 'pine' ? 'TradingView' : 'NinjaTrader'} strategies
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleValidate} disabled={isValidating}>
                {isValidating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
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
              
              {/* Deploy to TradeHook Button - only for Pine Script */}
              {scriptType === 'pine' && (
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
              )}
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
                  <div className="flex items-center gap-4">
                    <CardTitle className="text-lg">Strategy Code</CardTitle>
                    {/* Script Type Toggle */}
                    <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
                      <Button
                        variant={scriptType === 'pine' ? 'default' : 'ghost'}
                        size="sm"
                        className="h-7 px-3 text-xs"
                        onClick={() => handleScriptTypeChange('pine')}
                      >
                        <Code2 className="w-3 h-3 mr-1" />
                        Pine Script
                      </Button>
                      <Button
                        variant={scriptType === 'ninjascript' ? 'default' : 'ghost'}
                        size="sm"
                        className="h-7 px-3 text-xs"
                        onClick={() => handleScriptTypeChange('ninjascript')}
                      >
                        <Code2 className="w-3 h-3 mr-1" />
                        NinjaScript
                      </Button>
                    </div>
                    {/* TradingView Badge for Pine Script */}
                    {scriptType === 'pine' && (
                      <a 
                        href="https://www.tradingview.com/?aff_id=160052&aff_sub=MTMGBS&source=Tradehook" 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 hover:opacity-80 transition-opacity"
                        title="Powered by TradingView Pine Script®"
                      >
                        <img 
                          src="/partners/tradingview-icon.png" 
                          alt="TradingView" 
                          className="h-6 w-auto"
                        />
                      </a>
                    )}
                    {/* NinjaTrader Ecosystem Badge */}
                    {scriptType === 'ninjascript' && (
                      <a 
                        href="https://ninjatraderus.pxf.io/MA4jPM" 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 hover:opacity-80 transition-opacity"
                        title="NinjaTrader Ecosystem Partner"
                      >
                        <img 
                          src="/partners/ninjatrader-ecosystem-orange.svg" 
                          alt="NinjaTrader Ecosystem" 
                          className="h-6 w-auto"
                        />
                      </a>
                    )}
                  </div>
                  <Select onValueChange={(id) => {
                    if (scriptType === 'pine') {
                      const sample = samples?.find(s => s.id === id);
                      if (sample) handleLoadSample(sample.code);
                    } else {
                      const sample = ninjaScriptSamples.find(s => s.name === id);
                      if (sample) handleLoadSample(sample.code);
                    }
                  }}>
                    <SelectTrigger className="w-[200px]">
                      <SelectValue placeholder="Load sample..." />
                    </SelectTrigger>
                    <SelectContent>
                      {scriptType === 'pine' ? (
                        samples?.map(sample => (
                          <SelectItem key={sample.id} value={sample.id}>
                            {sample.name}
                          </SelectItem>
                        ))
                      ) : (
                        ninjaScriptSamples.map(sample => (
                          <SelectItem key={sample.name} value={sample.name}>
                            {sample.name}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                <StrategyEditor 
                  value={code} 
                  onChange={setCode} 
                  scriptType={scriptType}
                  height="400px" 
                />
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
                <CardTitle className="text-lg">Market Data</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Symbol</Label>
                  <Select value={symbol} onValueChange={setSymbol}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {symbols?.map(sym => (
                        <SelectItem key={sym.symbol} value={sym.symbol}>
                          {sym.symbol} - {sym.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Start Date</Label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>End Date</Label>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Backtest Configuration */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Configuration</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Initial Capital ($)</Label>
                  <Input
                    type="number"
                    value={config.initialCapital}
                    onChange={(e) => updateConfig('initialCapital', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Position Size</Label>
                    <Input
                      type="number"
                      value={config.positionSize}
                      onChange={(e) => updateConfig('positionSize', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Size Type</Label>
                    <Select 
                      value={config.positionSizeType} 
                      onValueChange={(v) => updateConfig('positionSizeType', v)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percent">% of Equity</SelectItem>
                        <SelectItem value="fixed">Fixed Contracts</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Commission ($)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={config.commission}
                      onChange={(e) => updateConfig('commission', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Slippage (pts)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={config.slippage}
                      onChange={(e) => updateConfig('slippage', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                </div>
                {scriptType === 'ninjascript' && (
                  <div className="space-y-2">
                    <Label>Tick Size</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={config.tickSize}
                      onChange={(e) => updateConfig('tickSize', parseFloat(e.target.value) || 0.25)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Minimum price movement (e.g., 0.25 for ES, 0.01 for stocks)
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Advanced Tools - only for Pine Script for now */}
            {scriptType === 'pine' && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">Advanced Tools</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" className="w-full justify-start">
                        <TrendingUp className="w-4 h-4 mr-2" />
                        Parameter Optimizer
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>Strategy Optimizer</DialogTitle>
                        <DialogDescription>
                          Find optimal parameter values for your strategy
                        </DialogDescription>
                      </DialogHeader>
                      <StrategyOptimizer
                        code={code}
                        symbol={symbol}
                        startDate={startDate}
                        endDate={endDate}
                        config={config}
                      />
                    </DialogContent>
                  </Dialog>

                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" className="w-full justify-start">
                        <TrendingDown className="w-4 h-4 mr-2" />
                        Walk-Forward Analysis
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>Walk-Forward Optimization</DialogTitle>
                        <DialogDescription>
                          Test strategy robustness with rolling optimization windows
                        </DialogDescription>
                      </DialogHeader>
                      <WalkForwardOptimizer
                        code={code}
                        symbol={symbol}
                        startDate={startDate}
                        endDate={endDate}
                        config={config}
                      />
                    </DialogContent>
                  </Dialog>

                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" className="w-full justify-start">
                        <AlertCircle className="w-4 h-4 mr-2" />
                        Monte Carlo Simulation
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>Monte Carlo Simulation</DialogTitle>
                        <DialogDescription>
                          Analyze risk and potential outcomes through randomized trade sequences
                        </DialogDescription>
                      </DialogHeader>
                      <MonteCarloSimulator
                        trades={backtestResult?.result?.trades || []}
                        initialCapital={config.initialCapital}
                      />
                    </DialogContent>
                  </Dialog>
                </CardContent>
              </Card>
            )}

            {/* Quick Stats */}
            {backtestResult && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">Quick Stats</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-muted-foreground">Total P&L</p>
                      <p className={`font-bold ${backtestResult.metrics.totalPnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        ${backtestResult.metrics.totalPnl?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">ROI</p>
                      <p className={`font-bold ${backtestResult.metrics.roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        {backtestResult.metrics.roi?.toFixed(2)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Win Rate</p>
                      <p className="font-bold">{backtestResult.metrics.winRate?.toFixed(1)}%</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Max Drawdown</p>
                      <p className="font-bold text-red-500">
                        {backtestResult.metrics.maxDrawdownPercent?.toFixed(2)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Sharpe Ratio</p>
                      <p className="font-bold">{backtestResult.metrics.sharpeRatio?.toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Total Trades</p>
                      <p className="font-bold">{backtestResult.metrics.totalTrades}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Sign In Prompt */}
            {!user && (
              <Card className="border-dashed">
                <CardContent className="pt-6 text-center">
                  <p className="text-sm text-muted-foreground mb-3">
                    Sign in to save backtests and access your history
                  </p>
                  <Button asChild size="sm">
                    <a href={getLoginUrl()}>Sign In</a>
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      <RiskDisclosureFooter />
    </div>
  );
}
