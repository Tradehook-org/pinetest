import { useMemo } from 'react';

interface MonthlyReturn {
  year: number;
  month: number;
  pnl: number;
  pnlPercent: number;
  trades: number;
}

interface MonthlyHeatmapProps {
  monthlyReturns: MonthlyReturn[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function MonthlyHeatmap({ monthlyReturns }: MonthlyHeatmapProps) {
  const { years, data, yearlyTotals, maxAbsReturn } = useMemo(() => {
    const yearSet = new Set<number>();
    const dataMap = new Map<string, MonthlyReturn>();
    const yearlyMap = new Map<number, { pnl: number; pnlPercent: number; trades: number }>();

    monthlyReturns.forEach(mr => {
      yearSet.add(mr.year);
      dataMap.set(`${mr.year}-${mr.month}`, mr);
      
      const yearly = yearlyMap.get(mr.year) || { pnl: 0, pnlPercent: 0, trades: 0 };
      yearly.pnl += mr.pnl;
      yearly.pnlPercent += mr.pnlPercent;
      yearly.trades += mr.trades;
      yearlyMap.set(mr.year, yearly);
    });

    const years = Array.from(yearSet).sort((a, b) => b - a);
    
    let maxAbs = 0;
    monthlyReturns.forEach(mr => {
      maxAbs = Math.max(maxAbs, Math.abs(mr.pnlPercent));
    });

    return {
      years,
      data: dataMap,
      yearlyTotals: yearlyMap,
      maxAbsReturn: maxAbs || 1,
    };
  }, [monthlyReturns]);

  const getColorIntensity = (pnlPercent: number) => {
    const normalized = Math.min(Math.abs(pnlPercent) / maxAbsReturn, 1);
    const intensity = Math.round(normalized * 100);
    
    if (pnlPercent > 0) {
      return `rgba(34, 197, 94, ${0.2 + normalized * 0.6})`; // Green
    } else if (pnlPercent < 0) {
      return `rgba(239, 68, 68, ${0.2 + normalized * 0.6})`; // Red
    }
    return 'transparent';
  };

  const formatCurrency = (value: number) => {
    if (Math.abs(value) >= 1000) {
      return `$${(value / 1000).toFixed(1)}k`;
    }
    return `$${value.toFixed(0)}`;
  };

  const formatPercent = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;

  return (
    <div className="space-y-6">
      {/* Heatmap Grid */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="p-2 text-left text-sm font-medium text-muted-foreground">Year</th>
              {MONTHS.map(month => (
                <th key={month} className="p-2 text-center text-sm font-medium text-muted-foreground">
                  {month}
                </th>
              ))}
              <th className="p-2 text-center text-sm font-medium text-muted-foreground">Total</th>
            </tr>
          </thead>
          <tbody>
            {years.map(year => {
              const yearTotal = yearlyTotals.get(year);
              return (
                <tr key={year}>
                  <td className="p-2 text-sm font-medium text-foreground">{year}</td>
                  {MONTHS.map((_, monthIndex) => {
                    const monthData = data.get(`${year}-${monthIndex + 1}`);
                    if (!monthData) {
                      return (
                        <td key={monthIndex} className="p-1">
                          <div className="w-full h-14 rounded bg-muted/30 flex items-center justify-center">
                            <span className="text-xs text-muted-foreground">-</span>
                          </div>
                        </td>
                      );
                    }
                    return (
                      <td key={monthIndex} className="p-1">
                        <div 
                          className="w-full h-14 rounded flex flex-col items-center justify-center cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all"
                          style={{ backgroundColor: getColorIntensity(monthData.pnlPercent) }}
                          title={`${MONTHS[monthIndex]} ${year}: ${formatCurrency(monthData.pnl)} (${monthData.trades} trades)`}
                        >
                          <span className={`text-xs font-medium ${monthData.pnlPercent >= 0 ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}`}>
                            {formatPercent(monthData.pnlPercent)}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {monthData.trades} trades
                          </span>
                        </div>
                      </td>
                    );
                  })}
                  <td className="p-1">
                    <div 
                      className="w-full h-14 rounded flex flex-col items-center justify-center font-medium"
                      style={{ backgroundColor: yearTotal ? getColorIntensity(yearTotal.pnlPercent) : 'transparent' }}
                    >
                      {yearTotal && (
                        <>
                          <span className={`text-xs font-bold ${yearTotal.pnlPercent >= 0 ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}`}>
                            {formatPercent(yearTotal.pnlPercent)}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {formatCurrency(yearTotal.pnl)}
                          </span>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-muted/50 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-green-500">
            {monthlyReturns.filter(m => m.pnl > 0).length}
          </div>
          <div className="text-sm text-muted-foreground">Winning Months</div>
        </div>
        <div className="bg-muted/50 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-red-500">
            {monthlyReturns.filter(m => m.pnl < 0).length}
          </div>
          <div className="text-sm text-muted-foreground">Losing Months</div>
        </div>
        <div className="bg-muted/50 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-green-500">
            {formatPercent(Math.max(...monthlyReturns.map(m => m.pnlPercent), 0))}
          </div>
          <div className="text-sm text-muted-foreground">Best Month</div>
        </div>
        <div className="bg-muted/50 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-red-500">
            {formatPercent(Math.min(...monthlyReturns.map(m => m.pnlPercent), 0))}
          </div>
          <div className="text-sm text-muted-foreground">Worst Month</div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 text-sm">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded" style={{ backgroundColor: 'rgba(239, 68, 68, 0.8)' }} />
          <span className="text-muted-foreground">Loss</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-muted" />
          <span className="text-muted-foreground">Break-even</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded" style={{ backgroundColor: 'rgba(34, 197, 94, 0.8)' }} />
          <span className="text-muted-foreground">Profit</span>
        </div>
      </div>
    </div>
  );
}
