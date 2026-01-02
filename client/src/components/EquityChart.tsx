import { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  ComposedChart,
  ReferenceLine,
} from 'recharts';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface EquityPoint {
  timestamp: number;
  equity: number;
  drawdown: number;
  drawdownPercent: number;
  position: number;
}

interface EquityChartProps {
  equityCurve: EquityPoint[];
  initialCapital: number;
}

export default function EquityChart({ equityCurve, initialCapital }: EquityChartProps) {
  const chartData = useMemo(() => {
    return equityCurve.map((point) => ({
      date: new Date(point.timestamp).toLocaleDateString(),
      timestamp: point.timestamp,
      equity: point.equity,
      drawdown: -point.drawdown,
      drawdownPercent: -point.drawdownPercent,
      position: point.position,
      pnl: point.equity - initialCapital,
      pnlPercent: ((point.equity - initialCapital) / initialCapital) * 100,
    }));
  }, [equityCurve, initialCapital]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatPercent = (value: number) => `${value.toFixed(2)}%`;

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-popover border border-border rounded-lg p-3 shadow-lg">
          <p className="text-sm font-medium text-foreground mb-2">{data.date}</p>
          <div className="space-y-1 text-sm">
            <p className="text-muted-foreground">
              Equity: <span className="text-foreground font-medium">{formatCurrency(data.equity)}</span>
            </p>
            <p className="text-muted-foreground">
              P&L: <span className={`font-medium ${data.pnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                {formatCurrency(data.pnl)} ({formatPercent(data.pnlPercent)})
              </span>
            </p>
            {data.drawdown !== 0 && (
              <p className="text-muted-foreground">
                Drawdown: <span className="text-red-500 font-medium">
                  {formatCurrency(data.drawdown)} ({formatPercent(data.drawdownPercent)})
                </span>
              </p>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <Tabs defaultValue="equity" className="w-full">
      <TabsList className="mb-4">
        <TabsTrigger value="equity">Equity Curve</TabsTrigger>
        <TabsTrigger value="drawdown">Drawdown</TabsTrigger>
        <TabsTrigger value="combined">Combined</TabsTrigger>
      </TabsList>

      <TabsContent value="equity">
        <div className="h-[400px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey="date" 
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                tickLine={{ stroke: 'hsl(var(--border))' }}
              />
              <YAxis 
                tickFormatter={formatCurrency}
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                tickLine={{ stroke: 'hsl(var(--border))' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine y={initialCapital} stroke="hsl(var(--muted-foreground))" strokeDasharray="5 5" />
              <Line 
                type="monotone" 
                dataKey="equity" 
                stroke="hsl(var(--primary))" 
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </TabsContent>

      <TabsContent value="drawdown">
        <div className="h-[400px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey="date" 
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                tickLine={{ stroke: 'hsl(var(--border))' }}
              />
              <YAxis 
                tickFormatter={formatCurrency}
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                tickLine={{ stroke: 'hsl(var(--border))' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" />
              <Area 
                type="monotone" 
                dataKey="drawdown" 
                fill="hsl(0 84.2% 60.2% / 0.3)" 
                stroke="hsl(0 84.2% 60.2%)"
                strokeWidth={2}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </TabsContent>

      <TabsContent value="combined">
        <div className="h-[400px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey="date" 
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                tickLine={{ stroke: 'hsl(var(--border))' }}
              />
              <YAxis 
                yAxisId="equity"
                tickFormatter={formatCurrency}
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                tickLine={{ stroke: 'hsl(var(--border))' }}
              />
              <YAxis 
                yAxisId="drawdown"
                orientation="right"
                tickFormatter={formatPercent}
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                tickLine={{ stroke: 'hsl(var(--border))' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine yAxisId="equity" y={initialCapital} stroke="hsl(var(--muted-foreground))" strokeDasharray="5 5" />
              <Line 
                yAxisId="equity"
                type="monotone" 
                dataKey="equity" 
                stroke="hsl(var(--primary))" 
                strokeWidth={2}
                dot={false}
              />
              <Area 
                yAxisId="drawdown"
                type="monotone" 
                dataKey="drawdownPercent" 
                fill="hsl(0 84.2% 60.2% / 0.2)" 
                stroke="hsl(0 84.2% 60.2%)"
                strokeWidth={1}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </TabsContent>
    </Tabs>
  );
}
