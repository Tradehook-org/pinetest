import { BarChart3 } from 'lucide-react';

interface TradeDistribution {
  range: string;
  count: number;
  percentage: number;
}

interface TradeDistributionChartProps {
  distribution: TradeDistribution[];
}

export default function TradeDistributionChart({ distribution }: TradeDistributionChartProps) {
  if (!distribution || distribution.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <BarChart3 className="w-12 h-12 mx-auto mb-2 opacity-50" />
        <p>No trade distribution data available</p>
      </div>
    );
  }

  const maxCount = Math.max(...distribution.map(d => d.count));
  const totalTrades = distribution.reduce((sum, d) => sum + d.count, 0);

  // Determine if range is positive or negative based on first number
  const getRangeColor = (range: string): string => {
    const match = range.match(/\$(-?\d+)/);
    if (match) {
      const value = parseInt(match[1]);
      if (value >= 0) return 'bg-green-500';
      return 'bg-red-500';
    }
    return 'bg-primary';
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium">P&L Distribution</h4>
        <span className="text-xs text-muted-foreground">{totalTrades} total trades</span>
      </div>

      <div className="space-y-2">
        {distribution.map((bucket, index) => {
          const barWidth = maxCount > 0 ? (bucket.count / maxCount) * 100 : 0;
          
          return (
            <div key={index} className="flex items-center gap-3">
              <span className="w-32 text-xs font-mono text-muted-foreground truncate" title={bucket.range}>
                {bucket.range}
              </span>
              <div className="flex-1 h-6 bg-muted rounded overflow-hidden relative">
                <div
                  className={`h-full ${getRangeColor(bucket.range)} transition-all duration-300`}
                  style={{ width: `${barWidth}%` }}
                />
                {bucket.count > 0 && (
                  <span className="absolute inset-0 flex items-center justify-center text-xs font-medium text-white mix-blend-difference">
                    {bucket.count}
                  </span>
                )}
              </div>
              <span className="w-12 text-right text-xs font-mono text-muted-foreground">
                {bucket.percentage.toFixed(1)}%
              </span>
            </div>
          );
        })}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
        <div className="text-center">
          <div className="text-lg font-bold text-green-500">
            {distribution.filter(d => d.range.includes('-') === false || d.range.startsWith('$0')).reduce((sum, d) => sum + d.count, 0)}
          </div>
          <div className="text-xs text-muted-foreground">Winning Trades</div>
        </div>
        <div className="text-center">
          <div className="text-lg font-bold text-red-500">
            {distribution.filter(d => d.range.includes('-$') && !d.range.startsWith('$0')).reduce((sum, d) => sum + d.count, 0)}
          </div>
          <div className="text-xs text-muted-foreground">Losing Trades</div>
        </div>
        <div className="text-center">
          <div className="text-lg font-bold text-foreground">
            {distribution.length}
          </div>
          <div className="text-xs text-muted-foreground">P&L Buckets</div>
        </div>
      </div>
    </div>
  );
}
