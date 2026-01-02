import { Link } from 'wouter';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { getLoginUrl } from '@/const';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ArrowLeft, Loader2, TrendingUp, TrendingDown, Calendar, DollarSign, Home, ExternalLink } from 'lucide-react';

export default function History() {
  const { user, loading: authLoading } = useAuth();

  const { data: backtests, isLoading } = trpc.backtest.list.useQuery(undefined, {
    enabled: !!user,
  });

  const formatCurrency = (value: string | number) => {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b border-border bg-card">
          <div className="container py-4">
            <div className="flex items-center gap-4">
              <Link href="/">
                <Button variant="ghost" size="sm">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
              </Link>
              <h1 className="text-2xl font-bold text-foreground">Backtest History</h1>
            </div>
          </div>
        </header>
        <div className="container py-12">
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>Sign In Required</CardTitle>
              <CardDescription>
                Please sign in to view your backtest history.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <a href={getLoginUrl()}>
                <Button>Sign In</Button>
              </a>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="container py-4">
          <div className="flex items-center gap-4">
            <Link href="/">
              <button className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
                <Home className="w-5 h-5" />
              </button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Backtest History</h1>
              <p className="text-sm text-muted-foreground">View your past backtest results</p>
            </div>
            <nav className="hidden md:flex items-center gap-4 ml-8">
              <a 
                href="https://pinemart.manus.space" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
              >
                PineMart
                <ExternalLink className="w-3 h-3" />
              </a>
              <a 
                href="https://tradehook.org" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
              >
                TradeHook
                <ExternalLink className="w-3 h-3" />
              </a>
            </nav>
          </div>
        </div>
      </header>

      <div className="container py-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : backtests && backtests.length > 0 ? (
          <Card>
            <CardContent className="pt-6">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Symbol</TableHead>
                      <TableHead>Period</TableHead>
                      <TableHead className="text-right">Capital</TableHead>
                      <TableHead className="text-right">P&L</TableHead>
                      <TableHead className="text-right">ROI</TableHead>
                      <TableHead className="text-right">Win Rate</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {backtests.map((backtest) => {
                      const metrics = backtest.metrics as any;
                      const pnl = metrics?.totalPnl || 0;
                      const roi = metrics?.roi || 0;
                      const winRate = metrics?.winRate || 0;
                      
                      return (
                        <TableRow key={backtest.id}>
                          <TableCell className="font-medium">
                            {new Date(backtest.createdAt).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            <span className="px-2 py-1 bg-muted rounded text-sm font-mono">
                              {backtest.symbol}
                            </span>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {new Date(backtest.startDate).toLocaleDateString()} - {new Date(backtest.endDate).toLocaleDateString()}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {formatCurrency(backtest.initialCapital)}
                          </TableCell>
                          <TableCell className={`text-right font-mono font-medium ${pnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {formatCurrency(pnl)}
                          </TableCell>
                          <TableCell className={`text-right font-mono ${roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {roi.toFixed(2)}%
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {winRate.toFixed(1)}%
                          </TableCell>
                          <TableCell>
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              backtest.status === 'completed' 
                                ? 'bg-green-500/20 text-green-500' 
                                : backtest.status === 'failed'
                                ? 'bg-red-500/20 text-red-500'
                                : 'bg-yellow-500/20 text-yellow-500'
                            }`}>
                              {backtest.status}
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>No Backtests Yet</CardTitle>
              <CardDescription>
                Run your first backtest to see results here.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Link href="/backtest">
                <Button>
                  <TrendingUp className="w-4 h-4 mr-2" />
                  Run Backtest
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
