import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Target, Activity, BarChart3, Clock, Zap, Award } from 'lucide-react';

interface PerformanceMetricsProps {
  metrics: {
    totalPnl: number;
    roi: number;
    totalTrades: number;
    winningTrades: number;
    losingTrades: number;
    winRate: number;
    grossProfit: number;
    grossLoss: number;
    profitFactor: number;
    averageWin: number;
    averageLoss: number;
    averageTrade: number;
    largestWin: number;
    largestLoss: number;
    maxDrawdown: number;
    maxDrawdownPercent: number;
    sharpeRatio: number;
    sortinoRatio: number;
    calmarRatio: number;
    longestWinStreak: number;
    longestLoseStreak: number;
    averageHoldingPeriod: number;
    expectancy: number;
    payoffRatio: number;
    recoveryFactor: number;
  };
}

export default function PerformanceMetrics({ metrics }: PerformanceMetricsProps) {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatPercent = (value: number) => `${value.toFixed(2)}%`;
  const formatNumber = (value: number) => value.toFixed(2);

  const sections = [
    {
      title: 'Returns',
      icon: TrendingUp,
      items: [
        { label: 'Total P&L', value: formatCurrency(metrics.totalPnl), color: metrics.totalPnl >= 0 ? 'text-green-500' : 'text-red-500' },
        { label: 'ROI', value: formatPercent(metrics.roi), color: metrics.roi >= 0 ? 'text-green-500' : 'text-red-500' },
        { label: 'Gross Profit', value: formatCurrency(metrics.grossProfit), color: 'text-green-500' },
        { label: 'Gross Loss', value: formatCurrency(-metrics.grossLoss), color: 'text-red-500' },
      ],
    },
    {
      title: 'Trade Statistics',
      icon: BarChart3,
      items: [
        { label: 'Total Trades', value: metrics.totalTrades.toString() },
        { label: 'Winning Trades', value: metrics.winningTrades.toString(), color: 'text-green-500' },
        { label: 'Losing Trades', value: metrics.losingTrades.toString(), color: 'text-red-500' },
        { label: 'Win Rate', value: formatPercent(metrics.winRate) },
      ],
    },
    {
      title: 'Averages',
      icon: Target,
      items: [
        { label: 'Average Win', value: formatCurrency(metrics.averageWin), color: 'text-green-500' },
        { label: 'Average Loss', value: formatCurrency(-metrics.averageLoss), color: 'text-red-500' },
        { label: 'Average Trade', value: formatCurrency(metrics.averageTrade), color: metrics.averageTrade >= 0 ? 'text-green-500' : 'text-red-500' },
        { label: 'Payoff Ratio', value: metrics.payoffRatio === Infinity ? '∞' : formatNumber(metrics.payoffRatio) },
      ],
    },
    {
      title: 'Extremes',
      icon: Zap,
      items: [
        { label: 'Largest Win', value: formatCurrency(metrics.largestWin), color: 'text-green-500' },
        { label: 'Largest Loss', value: formatCurrency(-metrics.largestLoss), color: 'text-red-500' },
        { label: 'Win Streak', value: metrics.longestWinStreak.toString(), color: 'text-green-500' },
        { label: 'Lose Streak', value: metrics.longestLoseStreak.toString(), color: 'text-red-500' },
      ],
    },
    {
      title: 'Risk Metrics',
      icon: Activity,
      items: [
        { label: 'Max Drawdown', value: formatCurrency(metrics.maxDrawdown), color: 'text-red-500' },
        { label: 'Max DD %', value: formatPercent(metrics.maxDrawdownPercent), color: 'text-red-500' },
        { label: 'Sharpe Ratio', value: formatNumber(metrics.sharpeRatio) },
        { label: 'Sortino Ratio', value: formatNumber(metrics.sortinoRatio) },
      ],
    },
    {
      title: 'Performance Ratios',
      icon: Award,
      items: [
        { label: 'Profit Factor', value: metrics.profitFactor === Infinity ? '∞' : formatNumber(metrics.profitFactor) },
        { label: 'Calmar Ratio', value: formatNumber(metrics.calmarRatio) },
        { label: 'Recovery Factor', value: formatNumber(metrics.recoveryFactor) },
        { label: 'Expectancy', value: formatCurrency(metrics.expectancy) },
      ],
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {sections.map((section) => (
        <Card key={section.title} className="bg-card">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-3">
              <section.icon className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-semibold text-sm text-foreground">{section.title}</h3>
            </div>
            <div className="space-y-2">
              {section.items.map((item) => (
                <div key={item.label} className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">{item.label}</span>
                  <span className={`text-sm font-medium ${item.color || 'text-foreground'}`}>
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
