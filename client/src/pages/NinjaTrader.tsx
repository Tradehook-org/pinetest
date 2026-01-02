import { Home, ExternalLink, Download, BarChart3, Zap, Shield, Code2, TrendingUp } from 'lucide-react';
import { Link } from 'wouter';
import { useCanonical, usePageMeta } from '@/hooks/useCanonical';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';

const NINJATRADER_AFFILIATE_URL = 'https://ninjatraderus.pxf.io/MA4jPM';

const features = [
  {
    icon: BarChart3,
    title: 'Advanced Charting',
    description: 'Professional-grade charting with 100+ built-in indicators and drawing tools.',
  },
  {
    icon: Zap,
    title: 'Fast Order Execution',
    description: 'Lightning-fast execution with advanced order types including OCO and brackets.',
  },
  {
    icon: Code2,
    title: 'Strategy Development',
    description: 'Build and backtest automated strategies using NinjaScript (C#) programming.',
  },
  {
    icon: Shield,
    title: 'Trade Simulator',
    description: 'Practice trading risk-free with real-time market data simulation.',
  },
  {
    icon: TrendingUp,
    title: 'Market Analytics',
    description: 'Access real-time data, Level II quotes, and advanced analytics tools.',
  },
  {
    icon: Download,
    title: 'Free Platform',
    description: 'Download and use NinjaTrader for free with simulated trading.',
  },
];

export default function NinjaTrader() {
  // SEO: Set canonical URL and page meta
  useCanonical('/ninjatrader');
  usePageMeta({
    title: 'NinjaTrader Partnership',
    description: 'Our backtester supports NinjaScript (C#) strategies for seamless NinjaTrader integration. Download the free platform and start trading.',
    keywords: 'NinjaTrader, NinjaScript, futures trading, trading platform, strategy development, automated trading'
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
                <h1 className="text-2xl font-bold text-foreground">NinjaTrader Partnership</h1>
                <p className="text-sm text-muted-foreground">Our Recommended Trading Platform</p>
              </div>
            </div>
            <a href={NINJATRADER_AFFILIATE_URL} target="_blank" rel="noopener noreferrer">
              <Button className="gap-2">
                <Download className="w-4 h-4" />
                Get Started Free
              </Button>
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="py-16 bg-gradient-to-b from-gray-900 to-background">
          <div className="container">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div>
                <div className="mb-6">
                  <img 
                    src="/partners/ninjatrader-ecosystem-orange.svg" 
                    alt="NinjaTrader Ecosystem Partner" 
                    className="h-16 w-auto"
                  />
                </div>
                <h2 className="text-4xl font-bold text-foreground mb-4">
                  Our #1 Recommended Trading Platform
                </h2>
                <p className="text-lg text-muted-foreground mb-6">
                  NinjaTrader® is our preferred trading platform, trusted by traders worldwide for advanced 
                  market analysis, professional charting, and fast order execution. Used by over 1.9 million traders.
                </p>
                <div className="flex flex-wrap gap-4">
                  <a href={NINJATRADER_AFFILIATE_URL} target="_blank" rel="noopener noreferrer">
                    <Button size="lg" className="gap-2">
                      <Download className="w-5 h-5" />
                      Download NinjaTrader
                      <ExternalLink className="w-4 h-4" />
                    </Button>
                  </a>
                  <Link href="/backtest">
                    <Button variant="outline" size="lg" className="gap-2">
                      <Code2 className="w-5 h-5" />
                      Try NinjaScript Backtester
                    </Button>
                  </Link>
                </div>
              </div>
              <div className="flex justify-center">
                <img 
                  src="/partners/ninjatrader-monitor.png" 
                  alt="NinjaTrader Platform" 
                  className="max-w-full h-auto rounded-lg shadow-2xl"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="py-16">
          <div className="container">
            <div className="text-center mb-12">
              <h3 className="text-3xl font-bold text-foreground mb-4">Why Choose NinjaTrader?</h3>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Award-winning trading platform consistently voted an industry leader. 
                Featuring 1000s of Apps & Add-Ons for unlimited customization.
              </p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feature, index) => (
                <Card key={index} className="bg-card/50 border-border hover:border-primary/50 transition-colors">
                  <CardHeader>
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                      <feature.icon className="w-6 h-6 text-primary" />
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

        <section className="py-16 bg-gray-900/50">
          <div className="container">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div>
                <h3 className="text-3xl font-bold text-foreground mb-4">NinjaScript Integration</h3>
                <p className="text-muted-foreground mb-6">
                  Our backtester fully supports NinjaScript (C#) strategies. Write, validate, and backtest 
                  your NinjaTrader strategies directly in our platform.
                </p>
                <ul className="space-y-3 mb-6">
                  <li className="flex items-center gap-3 text-muted-foreground">
                    <div className="w-2 h-2 rounded-full bg-primary" />
                    Full C# syntax highlighting and autocomplete
                  </li>
                  <li className="flex items-center gap-3 text-muted-foreground">
                    <div className="w-2 h-2 rounded-full bg-primary" />
                    OnStateChange and OnBarUpdate patterns
                  </li>
                  <li className="flex items-center gap-3 text-muted-foreground">
                    <div className="w-2 h-2 rounded-full bg-primary" />
                    Built-in indicators: SMA, EMA, RSI, MACD, ATR
                  </li>
                  <li className="flex items-center gap-3 text-muted-foreground">
                    <div className="w-2 h-2 rounded-full bg-primary" />
                    Entry/Exit: EnterLong, EnterShort, ExitLong, ExitShort
                  </li>
                </ul>
                <Link href="/backtest">
                  <Button className="gap-2">
                    <Code2 className="w-4 h-4" />
                    Open NinjaScript Backtester
                  </Button>
                </Link>
              </div>
              <div className="bg-gray-950 rounded-lg p-6 font-mono text-sm overflow-x-auto">
                <div className="text-gray-500 mb-2">// Sample NinjaScript Strategy</div>
                <pre className="text-gray-300 whitespace-pre-wrap">
{`public class SMACrossover : Strategy
{
    private SMA fastSMA;
    private SMA slowSMA;

    protected override void OnStateChange()
    {
        if (State == State.SetDefaults)
        {
            Name = "SMA Crossover";
            FastPeriod = 10;
            SlowPeriod = 20;
        }
    }

    protected override void OnBarUpdate()
    {
        if (CrossAbove(fastSMA, slowSMA, 1))
            EnterLong();
        if (CrossBelow(fastSMA, slowSMA, 1))
            ExitLong();
    }
}`}
                </pre>
              </div>
            </div>
          </div>
        </section>

        <section className="py-16">
          <div className="container">
            <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
              <CardContent className="py-12 text-center">
                <h3 className="text-3xl font-bold text-foreground mb-4">Ready to Start Trading?</h3>
                <p className="text-muted-foreground max-w-2xl mx-auto mb-8">
                  Download NinjaTrader for free and get immediate access to real-time futures data, 
                  advanced charting, trade simulator, and strategy development tools.
                </p>
                <a href={NINJATRADER_AFFILIATE_URL} target="_blank" rel="noopener noreferrer">
                  <Button size="lg" className="gap-2">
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
