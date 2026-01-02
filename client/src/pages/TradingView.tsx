import { Home, ExternalLink, Download, BarChart3, Zap, Code2, TrendingUp, LineChart, Bell } from 'lucide-react';
import { Link } from 'wouter';
import { useCanonical, usePageMeta } from '@/hooks/useCanonical';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';

const TRADINGVIEW_AFFILIATE_URL = 'https://www.tradingview.com/?aff_id=160052&aff_sub=MTMGBS&source=Tradehook';

const features = [
  {
    icon: LineChart,
    title: 'Advanced Charting',
    description: 'Professional-grade charts with 100+ indicators, 50+ drawing tools, and multi-timeframe analysis.',
  },
  {
    icon: Code2,
    title: 'Pine Script®',
    description: 'Create custom indicators and strategies with Pine Script, the most popular trading scripting language.',
  },
  {
    icon: Bell,
    title: 'Smart Alerts',
    description: 'Set alerts on any condition - price levels, indicator values, or custom Pine Script conditions.',
  },
  {
    icon: TrendingUp,
    title: 'Real-Time Data',
    description: 'Access real-time market data for stocks, forex, crypto, futures, and more from global exchanges.',
  },
  {
    icon: BarChart3,
    title: 'Strategy Tester',
    description: 'Backtest your trading strategies with historical data directly in the TradingView platform.',
  },
  {
    icon: Zap,
    title: 'Social Trading',
    description: 'Join 90+ million traders worldwide. Share ideas, follow experts, and learn from the community.',
  },
];

export default function TradingView() {
  // SEO: Set canonical URL and page meta
  useCanonical('/tradingview');
  usePageMeta({
    title: 'TradingView Partnership',
    description: 'Our backtester is powered by Pine Script, TradingView\'s scripting language. Get free access to advanced charts and join 90+ million traders.',
    keywords: 'TradingView, Pine Script, charting platform, trading charts, technical analysis, stock charts'
  });

  return (
    <div className="min-h-screen bg-background flex flex-col">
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
                <h1 className="text-2xl font-bold text-foreground">TradingView Partnership</h1>
                <p className="text-sm text-muted-foreground">The World's Leading Charting Platform</p>
              </div>
            </div>
            <a href={TRADINGVIEW_AFFILIATE_URL} target="_blank" rel="noopener noreferrer">
              <Button className="gap-2">
                <Download className="w-4 h-4" />
                Get Started Free
              </Button>
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="py-16 bg-gradient-to-b from-blue-950 to-background">
          <div className="container">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div>
                <div className="mb-6">
                  <img 
                    src="/partners/tradingview-logo.png" 
                    alt="TradingView" 
                    className="h-12 w-auto"
                  />
                </div>
                <h2 className="text-4xl font-bold text-foreground mb-4">
                  The World's Most Popular Charting Platform
                </h2>
                <p className="text-lg text-muted-foreground mb-6">
                  TradingView is where 90+ million traders and investors chart, chat, and trade the markets. 
                  Our backtester is powered by Pine Script®, TradingView's proprietary scripting language.
                </p>
                <div className="flex flex-wrap gap-4">
                  <a href={TRADINGVIEW_AFFILIATE_URL} target="_blank" rel="noopener noreferrer">
                    <Button size="lg" className="gap-2 bg-blue-600 hover:bg-blue-700">
                      <Download className="w-5 h-5" />
                      Try TradingView Free
                      <ExternalLink className="w-4 h-4" />
                    </Button>
                  </a>
                  <Link href="/backtest">
                    <Button variant="outline" size="lg" className="gap-2">
                      <Code2 className="w-5 h-5" />
                      Open Pine Script Backtester
                    </Button>
                  </Link>
                </div>
              </div>
              <div className="flex justify-center">
                <div className="bg-gray-900 rounded-lg p-4 border border-gray-700 shadow-2xl">
                  <div className="flex items-center gap-2 mb-3">
                    <img 
                      src="/partners/tradingview-icon.png" 
                      alt="TradingView" 
                      className="h-8 w-8"
                    />
                    <span className="text-white font-semibold">TradingView</span>
                  </div>
                  <div className="bg-gray-950 rounded p-4 font-mono text-sm">
                    <div className="text-gray-500 mb-2">// Pine Script® Strategy</div>
                    <pre className="text-gray-300 whitespace-pre-wrap text-xs">
{`//@version=5
strategy("My Strategy", overlay=true)

// Calculate indicators
fast = ta.sma(close, 10)
slow = ta.sma(close, 20)

// Entry conditions
if ta.crossover(fast, slow)
    strategy.entry("Long", strategy.long)

if ta.crossunder(fast, slow)
    strategy.close("Long")`}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-16">
          <div className="container">
            <div className="text-center mb-12">
              <h3 className="text-3xl font-bold text-foreground mb-4">Why Choose TradingView?</h3>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                TradingView combines powerful charting tools, real-time data, and a vibrant community 
                of traders to help you make better trading decisions.
              </p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feature, index) => (
                <Card key={index} className="bg-card/50 border-border hover:border-blue-500/50 transition-colors">
                  <CardHeader>
                    <div className="w-12 h-12 rounded-lg bg-blue-500/10 flex items-center justify-center mb-4">
                      <feature.icon className="w-6 h-6 text-blue-500" />
                    </div>
                    <CardTitle className="text-lg">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription>{feature.description}</CardDescription>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 bg-blue-950/30">
          <div className="container">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div>
                <h3 className="text-3xl font-bold text-foreground mb-4">Pine Script® Integration</h3>
                <p className="text-muted-foreground mb-6">
                  Our backtester fully supports Pine Script® v5, the same language used by millions of traders 
                  on TradingView. Write your strategy once and test it here or on TradingView.
                </p>
                <ul className="space-y-3 mb-6">
                  <li className="flex items-center gap-3 text-muted-foreground">
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                    Full Pine Script v5 syntax support
                  </li>
                  <li className="flex items-center gap-3 text-muted-foreground">
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                    Built-in indicators: SMA, EMA, RSI, MACD, Bollinger Bands
                  </li>
                  <li className="flex items-center gap-3 text-muted-foreground">
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                    Strategy functions: entry, exit, close, order management
                  </li>
                  <li className="flex items-center gap-3 text-muted-foreground">
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                    Input parameters for strategy optimization
                  </li>
                  <li className="flex items-center gap-3 text-muted-foreground">
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                    Export to TradeHook for live trading automation
                  </li>
                </ul>
                <Link href="/backtest">
                  <Button className="gap-2 bg-blue-600 hover:bg-blue-700">
                    <Code2 className="w-4 h-4" />
                    Open Pine Script Backtester
                  </Button>
                </Link>
              </div>
              <div className="space-y-4">
                <Card className="bg-card/50 border-blue-500/20">
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                        <span className="text-blue-500 font-bold">1</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-foreground">Write Your Strategy</h4>
                        <p className="text-sm text-muted-foreground">Use Pine Script in our editor or copy from TradingView</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-card/50 border-blue-500/20">
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                        <span className="text-blue-500 font-bold">2</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-foreground">Backtest & Optimize</h4>
                        <p className="text-sm text-muted-foreground">Run backtests with historical futures data</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-card/50 border-blue-500/20">
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                        <span className="text-blue-500 font-bold">3</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-foreground">Deploy to TradeHook</h4>
                        <p className="text-sm text-muted-foreground">Go live with automated webhook trading</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        <section className="py-16">
          <div className="container">
            <Card className="bg-gradient-to-r from-blue-600/10 to-blue-500/5 border-blue-500/20">
              <CardContent className="py-12 text-center">
                <h3 className="text-3xl font-bold text-foreground mb-4">Ready to Start Charting?</h3>
                <p className="text-muted-foreground max-w-2xl mx-auto mb-8">
                  Join 90+ million traders on TradingView. Get free access to advanced charts, 
                  real-time data, and the world's largest trading community.
                </p>
                <a href={TRADINGVIEW_AFFILIATE_URL} target="_blank" rel="noopener noreferrer">
                  <Button size="lg" className="gap-2 bg-blue-600 hover:bg-blue-700">
                    <Download className="w-5 h-5" />
                    Get Started for FREE
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                </a>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      <RiskDisclosureFooter />
    </div>
  );
}
