import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TrendingUp, TrendingDown, BarChart3, Activity, Target } from 'lucide-react';

interface BacktestData {
  id: number;
  symbol: string;
  startDate: Date | string;
  endDate: Date | string;
  initialCapital: string | number;
  metrics: unknown;
  equityCurve?: unknown;
  tradesCount?: number | null;
  winningTrades?: number | null;
  losingTrades?: number | null;
  createdAt: Date | string;
}

interface BacktestComparisonProps {
  backtests: BacktestData[];
}

// Color palette for different backtests
const COLORS = [
  '#14b8a6', // teal
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#84cc16', // lime
];

export default function BacktestComparison({ backtests }: BacktestComparisonProps) {
  const formatCurrency = (value: string | number) => {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatPercent = (value: number) => {
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  const formatNumber = (value: number, decimals: number = 2) => {
    return value.toFixed(decimals);
  };

  // Extract metrics for comparison
  const comparisonData = useMemo(() => {
    return backtests.map((bt, index) => {
      const metrics = (bt.metrics || {}) as any;
      return {
        id: bt.id,
        color: COLORS[index % COLORS.length],
        label: `${bt.symbol} (${new Date(bt.createdAt).toLocaleDateString()})`,
        symbol: bt.symbol,
        period: `${new Date(bt.startDate).toLocaleDateString()} - ${new Date(bt.endDate).toLocaleDateString()}`,
        initialCapital: parseFloat(String(bt.initialCapital)),
        totalPnl: metrics.totalPnl || 0,
        roi: metrics.roi || 0,
        totalTrades: bt.tradesCount || metrics.totalTrades || 0,
        winningTrades: bt.winningTrades || metrics.winningTrades || 0,
        losingTrades: bt.losingTrades || metrics.losingTrades || 0,
        winRate: metrics.winRate || 0,
        maxDrawdown: metrics.maxDrawdown || 0,
        maxDrawdownPercent: metrics.maxDrawdownPercent || 0,
        sharpeRatio: metrics.sharpeRatio || 0,
        sortinoRatio: metrics.sortinoRatio || 0,
        profitFactor: metrics.profitFactor || 0,
        calmarRatio: metrics.calmarRatio || 0,
        recoveryFactor: metrics.recoveryFactor || 0,
        expectancy: metrics.expectancy || 0,
        avgWin: metrics.avgWin || 0,
        avgLoss: metrics.avgLoss || 0,
        largestWin: metrics.largestWin || 0,
        largestLoss: metrics.largestLoss || 0,
        equityCurve: (bt.equityCurve as any[]) || [],
      };
    });
  }, [backtests]);

  // Find best/worst for each metric
  const getBestWorst = (key: string, higherIsBetter: boolean = true) => {
    const values = comparisonData.map(d => ({ id: d.id, value: d[key as keyof typeof d] as number }));
    const sorted = [...values].sort((a, b) => higherIsBetter ? b.value - a.value : a.value - b.value);
    return {
      best: sorted[0]?.id,
      worst: sorted[sorted.length - 1]?.id,
    };
  };

  // Metrics to compare
  const metricsConfig = [
    { key: 'totalPnl', label: 'Total P&L', format: formatCurrency, higherIsBetter: true },
    { key: 'roi', label: 'ROI', format: formatPercent, higherIsBetter: true },
    { key: 'totalTrades', label: 'Total Trades', format: (v: number) => v.toString(), higherIsBetter: null },
    { key: 'winRate', label: 'Win Rate', format: (v: number) => `${v.toFixed(1)}%`, higherIsBetter: true },
    { key: 'profitFactor', label: 'Profit Factor', format: (v: number) => formatNumber(v), higherIsBetter: true },
    { key: 'maxDrawdownPercent', label: 'Max Drawdown', format: (v: number) => `${v.toFixed(2)}%`, higherIsBetter: false },
    { key: 'sharpeRatio', label: 'Sharpe Ratio', format: (v: number) => formatNumber(v), higherIsBetter: true },
    { key: 'sortinoRatio', label: 'Sortino Ratio', format: (v: number) => formatNumber(v), higherIsBetter: true },
    { key: 'calmarRatio', label: 'Calmar Ratio', format: (v: number) => formatNumber(v), higherIsBetter: true },
    { key: 'recoveryFactor', label: 'Recovery Factor', format: (v: number) => formatNumber(v), higherIsBetter: true },
    { key: 'expectancy', label: 'Expectancy', format: formatCurrency, higherIsBetter: true },
    { key: 'avgWin', label: 'Avg Win', format: formatCurrency, higherIsBetter: true },
    { key: 'avgLoss', label: 'Avg Loss', format: formatCurrency, higherIsBetter: false },
    { key: 'largestWin', label: 'Largest Win', format: formatCurrency, higherIsBetter: true },
    { key: 'largestLoss', label: 'Largest Loss', format: formatCurrency, higherIsBetter: false },
  ];

  // Calculate bar chart data for visual comparison
  const getBarWidth = (value: number, allValues: number[]) => {
    const max = Math.max(...allValues.map(Math.abs));
    if (max === 0) return 0;
    return (Math.abs(value) / max) * 100;
  };

  return (
    <div className="space-y-6">
      {/* Legend */}
      <div className="flex flex-wrap gap-4 p-4 bg-muted/30 rounded-lg">
        {comparisonData.map((data) => (
          <div key={data.id} className="flex items-center gap-2">
            <div 
              className="w-4 h-4 rounded-full" 
              style={{ backgroundColor: data.color }}
            />
            <span className="text-sm font-medium">{data.label}</span>
          </div>
        ))}
      </div>

      <Tabs defaultValue="table" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="table">Metrics Table</TabsTrigger>
          <TabsTrigger value="charts">Visual Comparison</TabsTrigger>
          <TabsTrigger value="summary">Summary</TabsTrigger>
        </TabsList>

        {/* Metrics Table */}
        <TabsContent value="table" className="mt-4">
          <Card>
            <CardContent className="pt-6">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-40">Metric</TableHead>
                      {comparisonData.map((data) => (
                        <TableHead key={data.id} className="text-center min-w-32">
                          <div className="flex items-center justify-center gap-2">
                            <div 
                              className="w-3 h-3 rounded-full" 
                              style={{ backgroundColor: data.color }}
                            />
                            <span>{data.symbol}</span>
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow className="bg-muted/30">
                      <TableCell className="font-medium">Period</TableCell>
                      {comparisonData.map((data) => (
                        <TableCell key={data.id} className="text-center text-sm text-muted-foreground">
                          {data.period}
                        </TableCell>
                      ))}
                    </TableRow>
                    <TableRow className="bg-muted/30">
                      <TableCell className="font-medium">Initial Capital</TableCell>
                      {comparisonData.map((data) => (
                        <TableCell key={data.id} className="text-center font-mono">
                          {formatCurrency(data.initialCapital)}
                        </TableCell>
                      ))}
                    </TableRow>
                    {metricsConfig.map((metric) => {
                      const bestWorst = metric.higherIsBetter !== null 
                        ? getBestWorst(metric.key, metric.higherIsBetter)
                        : { best: null, worst: null };
                      
                      return (
                        <TableRow key={metric.key}>
                          <TableCell className="font-medium">{metric.label}</TableCell>
                          {comparisonData.map((data) => {
                            const value = data[metric.key as keyof typeof data] as number;
                            const isBest = bestWorst.best === data.id && comparisonData.length > 1;
                            const isWorst = bestWorst.worst === data.id && comparisonData.length > 1;
                            
                            return (
                              <TableCell 
                                key={data.id} 
                                className={`text-center font-mono ${
                                  isBest ? 'text-green-500 font-bold' : 
                                  isWorst ? 'text-red-500' : ''
                                }`}
                              >
                                <div className="flex items-center justify-center gap-1">
                                  {metric.format(value)}
                                  {isBest && <TrendingUp className="w-3 h-3" />}
                                  {isWorst && <TrendingDown className="w-3 h-3" />}
                                </div>
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Visual Comparison */}
        <TabsContent value="charts" className="mt-4 space-y-6">
          {/* ROI Comparison */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Return on Investment (ROI)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {comparisonData.map((data) => (
                  <div key={data.id} className="flex items-center gap-3">
                    <div className="w-20 text-sm font-medium truncate">{data.symbol}</div>
                    <div className="flex-1 h-8 bg-muted rounded-full overflow-hidden relative">
                      <div 
                        className="h-full rounded-full transition-all duration-500"
                        style={{ 
                          width: `${getBarWidth(data.roi, comparisonData.map(d => d.roi))}%`,
                          backgroundColor: data.color,
                          opacity: 0.8,
                        }}
                      />
                    </div>
                    <div className={`w-20 text-right font-mono text-sm ${data.roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                      {formatPercent(data.roi)}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Win Rate Comparison */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <Target className="w-5 h-5" />
                Win Rate
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {comparisonData.map((data) => (
                  <div key={data.id} className="flex items-center gap-3">
                    <div className="w-20 text-sm font-medium truncate">{data.symbol}</div>
                    <div className="flex-1 h-8 bg-muted rounded-full overflow-hidden relative">
                      <div 
                        className="h-full rounded-full transition-all duration-500"
                        style={{ 
                          width: `${data.winRate}%`,
                          backgroundColor: data.color,
                          opacity: 0.8,
                        }}
                      />
                    </div>
                    <div className="w-20 text-right font-mono text-sm">
                      {data.winRate.toFixed(1)}%
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Sharpe Ratio Comparison */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                Sharpe Ratio
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {comparisonData.map((data) => (
                  <div key={data.id} className="flex items-center gap-3">
                    <div className="w-20 text-sm font-medium truncate">{data.symbol}</div>
                    <div className="flex-1 h-8 bg-muted rounded-full overflow-hidden relative">
                      <div 
                        className="h-full rounded-full transition-all duration-500"
                        style={{ 
                          width: `${getBarWidth(data.sharpeRatio, comparisonData.map(d => d.sharpeRatio))}%`,
                          backgroundColor: data.color,
                          opacity: 0.8,
                        }}
                      />
                    </div>
                    <div className={`w-20 text-right font-mono text-sm ${data.sharpeRatio >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                      {formatNumber(data.sharpeRatio)}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Max Drawdown Comparison */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <Activity className="w-5 h-5" />
                Max Drawdown
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {comparisonData.map((data) => (
                  <div key={data.id} className="flex items-center gap-3">
                    <div className="w-20 text-sm font-medium truncate">{data.symbol}</div>
                    <div className="flex-1 h-8 bg-muted rounded-full overflow-hidden relative">
                      <div 
                        className="h-full rounded-full transition-all duration-500"
                        style={{ 
                          width: `${Math.min(Math.abs(data.maxDrawdownPercent), 100)}%`,
                          backgroundColor: '#ef4444',
                          opacity: 0.8,
                        }}
                      />
                    </div>
                    <div className="w-20 text-right font-mono text-sm text-red-500">
                      {data.maxDrawdownPercent.toFixed(2)}%
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Summary */}
        <TabsContent value="summary" className="mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {comparisonData.map((data) => (
              <Card key={data.id} className="border-2" style={{ borderColor: data.color }}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <div 
                      className="w-4 h-4 rounded-full" 
                      style={{ backgroundColor: data.color }}
                    />
                    {data.label}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Total P&L</p>
                      <p className={`text-xl font-bold font-mono ${data.totalPnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        {formatCurrency(data.totalPnl)}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">ROI</p>
                      <p className={`text-xl font-bold font-mono ${data.roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        {formatPercent(data.roi)}
                      </p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 bg-muted rounded">
                      <p className="text-xs text-muted-foreground">Trades</p>
                      <p className="font-mono font-medium">{data.totalTrades}</p>
                    </div>
                    <div className="p-2 bg-muted rounded">
                      <p className="text-xs text-muted-foreground">Win Rate</p>
                      <p className="font-mono font-medium">{data.winRate.toFixed(1)}%</p>
                    </div>
                    <div className="p-2 bg-muted rounded">
                      <p className="text-xs text-muted-foreground">Sharpe</p>
                      <p className="font-mono font-medium">{formatNumber(data.sharpeRatio)}</p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-border">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Max Drawdown</span>
                      <span className="font-mono text-red-500">{data.maxDrawdownPercent.toFixed(2)}%</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Profit Factor</span>
                      <span className="font-mono">{formatNumber(data.profitFactor)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Expectancy</span>
                      <span className="font-mono">{formatCurrency(data.expectancy)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
