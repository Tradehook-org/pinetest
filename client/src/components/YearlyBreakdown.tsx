import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TrendingUp, TrendingDown, Calendar } from 'lucide-react';

interface YearlyReturn {
  year: number;
  pnl: number;
  pnlPercent: number;
  trades: number;
  winRate: number;
  maxDrawdown: number;
}

interface YearlyBreakdownProps {
  yearlyReturns: YearlyReturn[];
}

export default function YearlyBreakdown({ yearlyReturns }: YearlyBreakdownProps) {
  if (!yearlyReturns || yearlyReturns.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Calendar className="w-12 h-12 mx-auto mb-2 opacity-50" />
        <p>No yearly data available</p>
      </div>
    );
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  // Calculate totals
  const totalPnl = yearlyReturns.reduce((sum, y) => sum + y.pnl, 0);
  const totalTrades = yearlyReturns.reduce((sum, y) => sum + y.trades, 0);
  const avgWinRate = yearlyReturns.length > 0 
    ? yearlyReturns.reduce((sum, y) => sum + y.winRate, 0) / yearlyReturns.length 
    : 0;
  const maxDD = Math.max(...yearlyReturns.map(y => y.maxDrawdown));

  // Find best and worst years
  const bestYear = yearlyReturns.reduce((best, y) => y.pnl > best.pnl ? y : best, yearlyReturns[0]);
  const worstYear = yearlyReturns.reduce((worst, y) => y.pnl < worst.pnl ? y : worst, yearlyReturns[0]);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 bg-muted rounded-lg text-center">
          <div className={`text-xl font-bold ${totalPnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
            {formatCurrency(totalPnl)}
          </div>
          <div className="text-xs text-muted-foreground">Total P&L</div>
        </div>
        <div className="p-4 bg-muted rounded-lg text-center">
          <div className="text-xl font-bold text-foreground">{totalTrades}</div>
          <div className="text-xs text-muted-foreground">Total Trades</div>
        </div>
        <div className="p-4 bg-green-500/10 rounded-lg text-center">
          <div className="flex items-center justify-center gap-1">
            <TrendingUp className="w-4 h-4 text-green-500" />
            <span className="text-xl font-bold text-green-500">{bestYear.year}</span>
          </div>
          <div className="text-xs text-muted-foreground">Best Year ({formatCurrency(bestYear.pnl)})</div>
        </div>
        <div className="p-4 bg-red-500/10 rounded-lg text-center">
          <div className="flex items-center justify-center gap-1">
            <TrendingDown className="w-4 h-4 text-red-500" />
            <span className="text-xl font-bold text-red-500">{worstYear.year}</span>
          </div>
          <div className="text-xs text-muted-foreground">Worst Year ({formatCurrency(worstYear.pnl)})</div>
        </div>
      </div>

      {/* Yearly Table */}
      <div className="border border-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Year</TableHead>
              <TableHead className="text-right">P&L</TableHead>
              <TableHead className="text-right">Return %</TableHead>
              <TableHead className="text-right">Trades</TableHead>
              <TableHead className="text-right">Win Rate</TableHead>
              <TableHead className="text-right">Max DD</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {yearlyReturns.map((year) => (
              <TableRow key={year.year} className="hover:bg-muted/30">
                <TableCell className="font-medium">{year.year}</TableCell>
                <TableCell className={`text-right font-mono ${year.pnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {formatCurrency(year.pnl)}
                </TableCell>
                <TableCell className={`text-right font-mono ${year.pnlPercent >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {year.pnlPercent.toFixed(2)}%
                </TableCell>
                <TableCell className="text-right font-mono">{year.trades}</TableCell>
                <TableCell className="text-right font-mono">{year.winRate.toFixed(1)}%</TableCell>
                <TableCell className="text-right font-mono text-red-500">-{year.maxDrawdown.toFixed(1)}%</TableCell>
              </TableRow>
            ))}
            {/* Totals Row */}
            <TableRow className="bg-muted/50 font-medium">
              <TableCell>Total/Avg</TableCell>
              <TableCell className={`text-right font-mono ${totalPnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                {formatCurrency(totalPnl)}
              </TableCell>
              <TableCell className="text-right font-mono">-</TableCell>
              <TableCell className="text-right font-mono">{totalTrades}</TableCell>
              <TableCell className="text-right font-mono">{avgWinRate.toFixed(1)}%</TableCell>
              <TableCell className="text-right font-mono text-red-500">-{maxDD.toFixed(1)}%</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      {/* Year-over-Year Bar Chart */}
      <div className="space-y-2">
        <h4 className="text-sm font-medium text-muted-foreground">Year-over-Year Performance</h4>
        <div className="space-y-2">
          {yearlyReturns.map((year) => {
            const maxAbsPnl = Math.max(...yearlyReturns.map(y => Math.abs(y.pnl)));
            const barWidth = maxAbsPnl > 0 ? (Math.abs(year.pnl) / maxAbsPnl) * 100 : 0;
            
            return (
              <div key={year.year} className="flex items-center gap-3">
                <span className="w-12 text-sm font-mono text-muted-foreground">{year.year}</span>
                <div className="flex-1 h-6 bg-muted rounded overflow-hidden relative">
                  <div
                    className={`h-full ${year.pnl >= 0 ? 'bg-green-500' : 'bg-red-500'}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <span className={`w-24 text-right text-sm font-mono ${year.pnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {formatCurrency(year.pnl)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
