import { Link } from 'wouter';
import { useAuth } from '@/_core/hooks/useAuth';
import { useCanonical, usePageMeta } from '@/hooks/useCanonical';
import { getLoginUrl } from '@/const';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Play, 
  Code, 
  BarChart3, 
  TrendingUp, 
  Zap, 
  Shield, 
  Clock, 
  ChevronRight,
  LineChart,
  Target,
  Rocket,
  FileCode,
  History,
  Settings,
  ExternalLink
} from 'lucide-react';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';

export default function Home() {
  const { user, loading } = useAuth();
  
  // SEO: Set canonical URL and page meta
  useCanonical('/');
  usePageMeta({
    title: 'Pine Script Strategy Backtester',
    description: 'Backtest Pine Script and NinjaScript trading strategies with historical data. Get performance metrics, equity curves, and deploy to TradeHook for live trading.',
    keywords: 'Pine Script, backtesting, TradingView, NinjaScript, NinjaTrader, trading strategy, backtest, algorithmic trading, TradeHook, futures trading'
  });

  const features = [
    {
      icon: Code,
      title: 'Pine Script Editor',
      description: 'Full-featured Monaco editor with Pine Script syntax highlighting, autocomplete, and validation.',
    },
    {
      icon: BarChart3,
      title: 'Historical Data',
      description: 'Access historical OHLCV data for major futures contracts including ES, NQ, CL, GC, and more.',
    },
    {
      icon: TrendingUp,
      title: 'Performance Metrics',
      description: 'Comprehensive metrics including P&L, ROI, Sharpe ratio, max drawdown, and win rate analysis.',
    },
    {
      icon: LineChart,
      title: 'Interactive Charts',
      description: 'Visualize equity curves, drawdowns, trade distributions, and monthly returns heatmaps.',
    },
    {
      icon: Target,
      title: 'Realistic Simulation',
      description: 'Account for commissions, slippage, and position sizing for accurate backtest results.',
    },
    {
      icon: Rocket,
      title: 'TradeHook Integration',
      description: 'Deploy strategies directly to TradeHook for live trading with automated webhook generation.',
    },
  ];

  const sampleStrategies = [
    { name: 'SMA Crossover', description: 'Classic moving average crossover strategy' },
    { name: 'RSI Overbought/Oversold', description: 'Mean reversion using RSI levels' },
    { name: 'MACD Signal Cross', description: 'Momentum-based MACD crossover' },
    { name: 'Bollinger Breakout', description: 'Volatility breakout strategy' },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary/60 rounded-lg flex items-center justify-center">
                <LineChart className="w-6 h-6 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold text-foreground">Pine Backtester</span>
            </div>
            <nav className="hidden md:flex items-center gap-6">
              <Link href="/backtest" className="text-muted-foreground hover:text-foreground transition-colors">
                Backtester
              </Link>
              <Link href="/strategies" className="text-muted-foreground hover:text-foreground transition-colors">
                Strategies
              </Link>
              <Link href="/history" className="text-muted-foreground hover:text-foreground transition-colors">
                History
              </Link>
              <a 
                href="https://pinemart.manus.space" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
              >
                PineMart
                <ExternalLink className="w-3 h-3" />
              </a>
              <a 
                href="https://tradehook.org" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
              >
                TradeHook
                <ExternalLink className="w-3 h-3" />
              </a>
            </nav>
            <div className="flex items-center gap-3">
              {loading ? (
                <div className="w-8 h-8 rounded-full bg-muted animate-pulse" />
              ) : user ? (
                <div className="flex items-center gap-3">
                  <Link href="/profile">
                    <Button variant="ghost" size="sm" className="gap-2">
                      <Settings className="w-4 h-4" />
                      <span className="hidden sm:inline">{user.name}</span>
                    </Button>
                  </Link>
                  <Link href="/backtest">
                    <Button>
                      <Play className="w-4 h-4 mr-2" />
                      Open Backtester
                    </Button>
                  </Link>
                </div>
              ) : (
                <a href={getLoginUrl()}>
                  <Button variant="outline">Sign In</Button>
                </a>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/10" />
        <div className="container py-20 md:py-32 relative">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full text-primary text-sm font-medium mb-6">
              <Zap className="w-4 h-4" />
              Powered by TradingView Pine Script
            </div>
            <h1 className="text-4xl md:text-6xl font-bold text-foreground mb-6 leading-tight">
              Backtest Your Trading Strategies with Confidence
            </h1>
            <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              Validate, test, and deploy TradingView Pine Script strategies with comprehensive 
              historical data, performance metrics, and seamless TradeHook integration.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/backtest">
                <Button size="lg" className="w-full sm:w-auto">
                  <Play className="w-5 h-5 mr-2" />
                  Start Backtesting
                </Button>
              </Link>
              <Link href="/strategies">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  <FileCode className="w-5 h-5 mr-2" />
                  View Sample Strategies
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 bg-muted/30">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-foreground mb-4">
              Everything You Need for Strategy Testing
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Professional-grade backtesting tools designed for serious traders and developers.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature) => (
              <Card key={feature.title} className="bg-card hover:border-primary/50 transition-colors">
                <CardHeader>
                  <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                    <feature.icon className="w-6 h-6 text-primary" />
                  </div>
                  <CardTitle className="text-lg">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-muted-foreground">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Sample Strategies */}
      <section className="py-20">
        <div className="container">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl font-bold text-foreground mb-4">
                Get Started with Sample Strategies
              </h2>
              <p className="text-muted-foreground mb-8">
                Learn from pre-built strategies covering popular trading approaches. 
                Each strategy is fully documented and ready to customize.
              </p>
              <div className="space-y-4">
                {sampleStrategies.map((strategy) => (
                  <div 
                    key={strategy.name}
                    className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg hover:bg-muted transition-colors"
                  >
                    <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Code className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-foreground">{strategy.name}</h3>
                      <p className="text-sm text-muted-foreground">{strategy.description}</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground" />
                  </div>
                ))}
              </div>
              <Link href="/backtest">
                <Button className="mt-6">
                  Try Sample Strategies
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </div>
            <div className="bg-muted/30 rounded-2xl p-6 border border-border">
              <div className="bg-card rounded-lg overflow-hidden border border-border">
                <div className="flex items-center gap-2 px-4 py-3 bg-muted/50 border-b border-border">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500" />
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                  <span className="text-xs text-muted-foreground ml-2">strategy.pine</span>
                </div>
                <pre className="p-4 text-sm overflow-x-auto">
                  <code className="text-muted-foreground">
{`//@version=5
strategy("SMA Crossover", overlay=true)

// Inputs
fastLength = input.int(10, "Fast SMA")
slowLength = input.int(20, "Slow SMA")

// Calculate SMAs
fastSMA = ta.sma(close, fastLength)
slowSMA = ta.sma(close, slowLength)

// Entry conditions
longCondition = ta.crossover(fastSMA, slowSMA)

if (longCondition)
    strategy.entry("Long", strategy.long)`}
                  </code>
                </pre>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-20 bg-muted/30">
        <div className="container">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="text-center">
              <div className="text-4xl font-bold text-foreground mb-2">6+</div>
              <div className="text-muted-foreground">Futures Contracts</div>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-foreground mb-2">20+</div>
              <div className="text-muted-foreground">Performance Metrics</div>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-foreground mb-2">4</div>
              <div className="text-muted-foreground">Sample Strategies</div>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-foreground mb-2">1-Click</div>
              <div className="text-muted-foreground">TradeHook Deploy</div>
            </div>
          </div>
        </div>
      </section>

      {/* Partner Platforms Section */}
      <section className="py-16 bg-gradient-to-b from-background to-gray-900/50">
        <div className="container">
          <div className="text-center mb-10">
            <p className="text-sm text-muted-foreground uppercase tracking-wider mb-2">Our Partner Platforms</p>
            <h2 className="text-2xl font-bold text-foreground">Powered by Industry Leaders</h2>
          </div>
          <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
            {/* TradingView Partner */}
            <div className="bg-card/30 rounded-xl p-6 border border-border hover:border-blue-500/30 transition-colors">
              <div className="flex items-center gap-4 mb-4">
                <a 
                  href="https://www.tradingview.com/?aff_id=160052&aff_sub=MTMGBS&source=Tradehook" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="hover:opacity-80 transition-opacity"
                >
                  <img 
                    src="/partners/tradingview-logo.png" 
                    alt="TradingView" 
                    className="h-10 w-auto"
                  />
                </a>
              </div>
              <p className="text-muted-foreground text-sm mb-4">
                The world's most popular charting platform. Our backtester is powered by Pine Script®, 
                TradingView's proprietary scripting language.
              </p>
              <div className="flex flex-wrap gap-2">
                <a 
                  href="https://www.tradingview.com/?aff_id=160052&aff_sub=MTMGBS&source=Tradehook" 
                  target="_blank" 
                  rel="noopener noreferrer"
                >
                  <Button variant="outline" size="sm" className="gap-1 border-blue-500/30 hover:bg-blue-500/10">
                    Try TradingView
                    <ExternalLink className="w-3 h-3" />
                  </Button>
                </a>
                <Link href="/tradingview">
                  <Button variant="ghost" size="sm" className="gap-1">
                    Learn More
                    <ChevronRight className="w-3 h-3" />
                  </Button>
                </Link>
              </div>
            </div>
            {/* NinjaTrader Partner */}
            <div className="bg-card/30 rounded-xl p-6 border border-border hover:border-primary/30 transition-colors">
              <div className="flex items-center gap-4 mb-4">
                <a 
                  href="https://ninjatraderus.pxf.io/MA4jPM" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="hover:opacity-80 transition-opacity"
                >
                  <img 
                    src="/partners/ninjatrader-ecosystem-orange.svg" 
                    alt="NinjaTrader Ecosystem Partner" 
                    className="h-10 w-auto"
                  />
                </a>
              </div>
              <p className="text-muted-foreground text-sm mb-4">
                Our #1 recommended trading platform for futures. Our backtester fully supports 
                NinjaScript (C#) strategies for seamless integration.
              </p>
              <div className="flex flex-wrap gap-2">
                <a 
                  href="https://ninjatraderus.pxf.io/MA4jPM" 
                  target="_blank" 
                  rel="noopener noreferrer"
                >
                  <Button variant="outline" size="sm" className="gap-1">
                    Get NinjaTrader
                    <ExternalLink className="w-3 h-3" />
                  </Button>
                </a>
                <Link href="/ninjatrader">
                  <Button variant="ghost" size="sm" className="gap-1">
                    Learn More
                    <ChevronRight className="w-3 h-3" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20">
        <div className="container">
          <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
            <CardContent className="py-12">
              <div className="max-w-2xl mx-auto text-center">
                <h2 className="text-3xl font-bold text-foreground mb-4">
                  Ready to Test Your Strategy?
                </h2>
                <p className="text-muted-foreground mb-8">
                  Start backtesting your Pine Script strategies today. No credit card required.
                </p>
                <Link href="/backtest">
                  <Button size="lg">
                    <Play className="w-5 h-5 mr-2" />
                    Launch Backtester
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="container">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-br from-primary to-primary/60 rounded-lg flex items-center justify-center">
                <LineChart className="w-4 h-4 text-primary-foreground" />
              </div>
              <span className="font-semibold text-foreground">Pine Backtester</span>
            </div>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <Link href="/backtest" className="hover:text-foreground transition-colors">
                Backtester
              </Link>
              <Link href="/strategies" className="hover:text-foreground transition-colors">
                Strategies
              </Link>
              <Link href="/history" className="hover:text-foreground transition-colors">
                History
              </Link>
              <a 
                href="https://pinemart.manus.space" 
                target="_blank" 
                rel="noopener noreferrer"
                className="hover:text-foreground transition-colors flex items-center gap-1"
              >
                PineMart
                <ExternalLink className="w-3 h-3" />
              </a>
              <a 
                href="https://tradehook.org" 
                target="_blank" 
                rel="noopener noreferrer"
                className="hover:text-foreground transition-colors flex items-center gap-1"
              >
                TradeHook
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="text-sm text-muted-foreground">
              Powered by <a href="https://tradehook.org" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">TradeHook</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Risk Disclosure Footer */}
      <RiskDisclosureFooter />
    </div>
  );
}
