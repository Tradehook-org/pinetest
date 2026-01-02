import { useState } from 'react';
import { Link } from 'wouter';
import { useCanonical, usePageMeta } from '@/hooks/useCanonical';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';
import { 
  Home, 
  BookOpen, 
  Code2, 
  TrendingUp, 
  Settings, 
  BarChart3, 
  Target,
  Zap,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Play
} from 'lucide-react';

const TRADINGVIEW_AFFILIATE_URL = 'https://www.tradingview.com/?aff_id=160052&aff_sub=MTMGBS&source=Tradehook';

interface Article {
  id: string;
  title: string;
  description: string;
  category: 'basics' | 'backtesting' | 'optimization' | 'advanced';
  readTime: string;
  icon: React.ElementType;
}

const articles: Article[] = [
  {
    id: 'pine-script-basics',
    title: 'Pine Script Basics: Getting Started',
    description: 'Learn the fundamentals of Pine Script, TradingView\'s powerful scripting language for creating custom indicators and strategies.',
    category: 'basics',
    readTime: '8 min read',
    icon: Code2,
  },
  {
    id: 'strategy-vs-indicator',
    title: 'Strategy vs Indicator: Understanding the Difference',
    description: 'Discover when to use a strategy script versus an indicator script, and how they interact with the backtester.',
    category: 'basics',
    readTime: '5 min read',
    icon: BookOpen,
  },
  {
    id: 'backtesting-fundamentals',
    title: 'Backtesting Fundamentals: What Every Trader Should Know',
    description: 'Understand the core concepts of backtesting, including historical data, slippage, commission, and why past performance doesn\'t guarantee future results.',
    category: 'backtesting',
    readTime: '10 min read',
    icon: BarChart3,
  },
  {
    id: 'avoiding-curve-fitting',
    title: 'Avoiding Curve Fitting: The Silent Strategy Killer',
    description: 'Learn how to identify and prevent over-optimization that leads to strategies that work perfectly in backtests but fail in live trading.',
    category: 'backtesting',
    readTime: '12 min read',
    icon: AlertTriangle,
  },
  {
    id: 'walk-forward-analysis',
    title: 'Walk-Forward Analysis: Testing Strategy Robustness',
    description: 'Master the walk-forward optimization technique to validate your strategy across multiple time periods and market conditions.',
    category: 'optimization',
    readTime: '15 min read',
    icon: TrendingUp,
  },
  {
    id: 'parameter-optimization',
    title: 'Parameter Optimization: Finding the Sweet Spot',
    description: 'Explore different optimization methods including grid search, random search, and genetic algorithms to find optimal strategy parameters.',
    category: 'optimization',
    readTime: '12 min read',
    icon: Settings,
  },
  {
    id: 'monte-carlo-simulation',
    title: 'Monte Carlo Simulation for Trading Strategies',
    description: 'Use statistical simulation to understand the range of possible outcomes and assess the risk of your trading strategy.',
    category: 'advanced',
    readTime: '14 min read',
    icon: Target,
  },
  {
    id: 'risk-management',
    title: 'Risk Management: Position Sizing and Drawdown Control',
    description: 'Implement proper risk management techniques including position sizing, stop losses, and maximum drawdown limits.',
    category: 'advanced',
    readTime: '11 min read',
    icon: Zap,
  },
];

const articleContent: Record<string, React.ReactNode> = {
  'pine-script-basics': (
    <div className="prose prose-invert max-w-none">
      <h2 className="text-2xl font-bold text-foreground mb-4">Pine Script Basics: Getting Started</h2>
      
      <p className="text-muted-foreground mb-6">
        Pine Script is TradingView's proprietary programming language designed specifically for creating custom technical indicators and trading strategies. 
        It's beginner-friendly yet powerful enough for advanced algorithmic trading concepts.
      </p>

      <h3 className="text-xl font-semibold text-foreground mt-8 mb-4">What is Pine Script?</h3>
      <p className="text-muted-foreground mb-4">
        Pine Script is a domain-specific language (DSL) that runs on TradingView's servers. Unlike general-purpose languages like Python or JavaScript, 
        Pine Script is optimized for financial data analysis and chart visualization. The current version is Pine Script v5, which introduced significant 
        improvements in syntax and functionality.
      </p>

      <h3 className="text-xl font-semibold text-foreground mt-8 mb-4">Basic Script Structure</h3>
      <p className="text-muted-foreground mb-4">Every Pine Script starts with a version declaration and either an indicator() or strategy() function:</p>
      
      <pre className="bg-card border border-border rounded-lg p-4 overflow-x-auto mb-6">
        <code className="text-sm text-emerald-400">{`//@version=5
strategy("My First Strategy", overlay=true)

// Define inputs
fastLength = input.int(10, "Fast MA Length")
slowLength = input.int(20, "Slow MA Length")

// Calculate indicators
fastMA = ta.sma(close, fastLength)
slowMA = ta.sma(close, slowLength)

// Plot on chart
plot(fastMA, color=color.blue, title="Fast MA")
plot(slowMA, color=color.red, title="Slow MA")

// Trading logic
if ta.crossover(fastMA, slowMA)
    strategy.entry("Long", strategy.long)
if ta.crossunder(fastMA, slowMA)
    strategy.close("Long")`}</code>
      </pre>

      <h3 className="text-xl font-semibold text-foreground mt-8 mb-4">Key Concepts</h3>
      <ul className="list-disc list-inside text-muted-foreground space-y-2 mb-6">
        <li><strong className="text-foreground">Series:</strong> Most values in Pine Script are series - arrays of values, one for each bar on the chart</li>
        <li><strong className="text-foreground">Built-in Variables:</strong> open, high, low, close, volume, time are available for every bar</li>
        <li><strong className="text-foreground">Historical Reference:</strong> Use square brackets to access previous values: close[1] is yesterday's close</li>
        <li><strong className="text-foreground">Built-in Functions:</strong> ta.sma(), ta.ema(), ta.rsi() and hundreds more for technical analysis</li>
      </ul>

      <h3 className="text-xl font-semibold text-foreground mt-8 mb-4">Next Steps</h3>
      <p className="text-muted-foreground mb-4">
        Now that you understand the basics, try creating your first strategy in our backtester. Start with a simple moving average crossover 
        and experiment with different parameters to see how they affect performance.
      </p>
    </div>
  ),
  'backtesting-fundamentals': (
    <div className="prose prose-invert max-w-none">
      <h2 className="text-2xl font-bold text-foreground mb-4">Backtesting Fundamentals: What Every Trader Should Know</h2>
      
      <p className="text-muted-foreground mb-6">
        Backtesting is the process of testing a trading strategy using historical data to see how it would have performed in the past. 
        While it's an essential tool for strategy development, it comes with important limitations that every trader must understand.
      </p>

      <h3 className="text-xl font-semibold text-foreground mt-8 mb-4">Why Backtest?</h3>
      <p className="text-muted-foreground mb-4">
        Backtesting serves several critical purposes in strategy development:
      </p>
      <ul className="list-disc list-inside text-muted-foreground space-y-2 mb-6">
        <li>Validate your trading hypothesis before risking real capital</li>
        <li>Understand the risk/reward characteristics of your strategy</li>
        <li>Identify potential weaknesses and edge cases</li>
        <li>Compare different parameter settings objectively</li>
        <li>Build confidence in your trading approach</li>
      </ul>

      <h3 className="text-xl font-semibold text-foreground mt-8 mb-4">Key Metrics to Analyze</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="bg-card border border-border rounded-lg p-4">
          <h4 className="font-semibold text-foreground mb-2">Return Metrics</h4>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Total Return / ROI</li>
            <li>• Annualized Return</li>
            <li>• Risk-Adjusted Return (Sharpe)</li>
          </ul>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <h4 className="font-semibold text-foreground mb-2">Risk Metrics</h4>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Maximum Drawdown</li>
            <li>• Volatility</li>
            <li>• Value at Risk (VaR)</li>
          </ul>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <h4 className="font-semibold text-foreground mb-2">Trade Statistics</h4>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Win Rate</li>
            <li>• Profit Factor</li>
            <li>• Average Win/Loss</li>
          </ul>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <h4 className="font-semibold text-foreground mb-2">Consistency</h4>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Monthly Returns</li>
            <li>• Winning Months %</li>
            <li>• Longest Drawdown</li>
          </ul>
        </div>
      </div>

      <h3 className="text-xl font-semibold text-foreground mt-8 mb-4">Common Pitfalls</h3>
      <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 mb-6">
        <h4 className="font-semibold text-destructive mb-2 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" />
          Warning: Past Performance ≠ Future Results
        </h4>
        <p className="text-sm text-muted-foreground">
          The most important thing to remember: a strategy that performed well in backtesting may not perform the same way in live trading. 
          Market conditions change, and historical patterns may not repeat.
        </p>
      </div>

      <ul className="list-disc list-inside text-muted-foreground space-y-2 mb-6">
        <li><strong className="text-foreground">Look-Ahead Bias:</strong> Using future information that wouldn't be available at trade time</li>
        <li><strong className="text-foreground">Survivorship Bias:</strong> Only testing on assets that still exist today</li>
        <li><strong className="text-foreground">Ignoring Costs:</strong> Not accounting for commissions, slippage, and spread</li>
        <li><strong className="text-foreground">Over-Optimization:</strong> Fitting parameters too closely to historical data</li>
      </ul>

      <h3 className="text-xl font-semibold text-foreground mt-8 mb-4">Best Practices</h3>
      <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 mb-6">
        <ul className="text-sm text-muted-foreground space-y-2">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
            <span>Use out-of-sample testing: Reserve 20-30% of data for validation</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
            <span>Include realistic transaction costs and slippage</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
            <span>Test across multiple market conditions (bull, bear, sideways)</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
            <span>Use walk-forward analysis to validate robustness</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
            <span>Start with paper trading before risking real capital</span>
          </li>
        </ul>
      </div>
    </div>
  ),
  'avoiding-curve-fitting': (
    <div className="prose prose-invert max-w-none">
      <h2 className="text-2xl font-bold text-foreground mb-4">Avoiding Curve Fitting: The Silent Strategy Killer</h2>
      
      <p className="text-muted-foreground mb-6">
        Curve fitting (also called over-optimization or data mining) is one of the most dangerous traps in strategy development. 
        It occurs when you optimize a strategy so precisely to historical data that it loses its predictive power for future markets.
      </p>

      <h3 className="text-xl font-semibold text-foreground mt-8 mb-4">What is Curve Fitting?</h3>
      <p className="text-muted-foreground mb-4">
        Imagine you're trying to draw a line through a scatter plot of data points. A simple straight line might not pass through every point, 
        but it captures the general trend. A complex curve that passes through every single point looks perfect on the historical data, 
        but it's essentially memorizing noise rather than learning patterns.
      </p>

      <div className="bg-card border border-border rounded-lg p-4 mb-6">
        <h4 className="font-semibold text-foreground mb-2">Signs of Curve Fitting</h4>
        <ul className="text-sm text-muted-foreground space-y-2">
          <li>• Exceptional backtest results (100%+ annual returns with low drawdown)</li>
          <li>• Many parameters with very specific values (e.g., 13-period MA, not 10 or 15)</li>
          <li>• Strategy only works on one specific symbol or timeframe</li>
          <li>• Performance degrades significantly with small parameter changes</li>
          <li>• Out-of-sample results are much worse than in-sample</li>
        </ul>
      </div>

      <h3 className="text-xl font-semibold text-foreground mt-8 mb-4">How to Prevent Curve Fitting</h3>
      
      <h4 className="text-lg font-semibold text-foreground mt-6 mb-3">1. Keep It Simple</h4>
      <p className="text-muted-foreground mb-4">
        The more parameters your strategy has, the easier it is to overfit. A strategy with 2-3 parameters is much more likely to be robust 
        than one with 10+ parameters. Each parameter should have a clear logical reason for existing.
      </p>

      <h4 className="text-lg font-semibold text-foreground mt-6 mb-3">2. Use Out-of-Sample Testing</h4>
      <p className="text-muted-foreground mb-4">
        Split your data into training (in-sample) and testing (out-of-sample) periods. Optimize on the training data, then validate on data 
        the strategy has never seen. A 70/30 or 80/20 split is common.
      </p>

      <h4 className="text-lg font-semibold text-foreground mt-6 mb-3">3. Walk-Forward Analysis</h4>
      <p className="text-muted-foreground mb-4">
        This advanced technique repeatedly optimizes on a rolling window of data and tests on the next period. It simulates how your strategy 
        would perform if you re-optimized periodically in real trading.
      </p>

      <h4 className="text-lg font-semibold text-foreground mt-6 mb-3">4. Test Parameter Stability</h4>
      <p className="text-muted-foreground mb-4">
        A robust strategy should perform reasonably well across a range of parameter values. If your strategy only works with a 14-period RSI 
        but fails completely with 12 or 16, that's a red flag.
      </p>

      <h4 className="text-lg font-semibold text-foreground mt-6 mb-3">5. Test Multiple Markets</h4>
      <p className="text-muted-foreground mb-4">
        If your strategy is based on a genuine market inefficiency, it should work (perhaps with different parameters) across similar markets. 
        A trend-following strategy should work on multiple futures contracts, not just ES.
      </p>

      <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 mt-8">
        <h4 className="font-semibold text-foreground mb-2">The Golden Rule</h4>
        <p className="text-sm text-muted-foreground">
          If your backtest results seem too good to be true, they probably are. A realistic, tradeable strategy typically has a Sharpe ratio 
          between 0.5 and 2.0, and annual returns that are achievable given the risk taken.
        </p>
      </div>
    </div>
  ),
};

export default function Resources() {
  const [selectedArticle, setSelectedArticle] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('all');

  // SEO: Set canonical URL and page meta
  useCanonical('/resources');
  usePageMeta({
    title: 'Resources & Guides',
    description: 'Learn Pine Script programming, backtesting best practices, and strategy optimization techniques. Free educational content for algorithmic traders.',
    keywords: 'Pine Script tutorial, backtesting guide, trading strategy optimization, algorithmic trading education, curve fitting, walk-forward analysis'
  });

  const filteredArticles = activeCategory === 'all' 
    ? articles 
    : articles.filter(a => a.category === activeCategory);

  const selectedArticleData = articles.find(a => a.id === selectedArticle);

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
                <h1 className="text-2xl font-bold text-foreground">Resources & Guides</h1>
                <p className="text-sm text-muted-foreground">Learn Pine Script and backtesting best practices</p>
              </div>
            </div>
            <Link href="/backtest">
              <Button className="gap-2">
                <Play className="w-4 h-4" />
                Open Backtester
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {selectedArticle && selectedArticleData ? (
          // Article Detail View
          <div className="container py-8">
            <button 
              onClick={() => setSelectedArticle(null)}
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-6"
            >
              <ChevronRight className="w-4 h-4 rotate-180" />
              Back to all articles
            </button>
            
            <div className="flex items-center gap-3 mb-4">
              <span className="px-3 py-1 bg-primary/10 text-primary text-sm rounded-full capitalize">
                {selectedArticleData.category}
              </span>
              <span className="text-sm text-muted-foreground">{selectedArticleData.readTime}</span>
            </div>
            
            <div className="max-w-4xl">
              {articleContent[selectedArticle] || (
                <div className="text-center py-12">
                  <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-foreground mb-2">Article Coming Soon</h3>
                  <p className="text-muted-foreground">This article is currently being written. Check back soon!</p>
                </div>
              )}
            </div>

            <div className="mt-12 pt-8 border-t border-border">
              <h3 className="text-lg font-semibold text-foreground mb-4">Ready to Apply What You've Learned?</h3>
              <div className="flex flex-wrap gap-4">
                <Link href="/backtest">
                  <Button className="gap-2">
                    <Play className="w-4 h-4" />
                    Start Backtesting
                  </Button>
                </Link>
                <a href={TRADINGVIEW_AFFILIATE_URL} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" className="gap-2">
                    <ExternalLink className="w-4 h-4" />
                    Get TradingView
                  </Button>
                </a>
              </div>
            </div>
          </div>
        ) : (
          // Article List View
          <>
            {/* Hero Section */}
            <section className="py-12 bg-gradient-to-b from-primary/5 to-background">
              <div className="container">
                <div className="max-w-3xl mx-auto text-center">
                  <h2 className="text-4xl font-bold text-foreground mb-4">
                    Master Algorithmic Trading
                  </h2>
                  <p className="text-lg text-muted-foreground mb-8">
                    Free educational resources to help you build, test, and optimize profitable trading strategies. 
                    From Pine Script basics to advanced optimization techniques.
                  </p>
                </div>
              </div>
            </section>

            {/* Category Tabs */}
            <section className="py-8">
              <div className="container">
                <Tabs value={activeCategory} onValueChange={setActiveCategory} className="w-full">
                  <TabsList className="grid w-full max-w-2xl mx-auto grid-cols-5 mb-8">
                    <TabsTrigger value="all">All</TabsTrigger>
                    <TabsTrigger value="basics">Basics</TabsTrigger>
                    <TabsTrigger value="backtesting">Backtesting</TabsTrigger>
                    <TabsTrigger value="optimization">Optimization</TabsTrigger>
                    <TabsTrigger value="advanced">Advanced</TabsTrigger>
                  </TabsList>

                  <TabsContent value={activeCategory} className="mt-0">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {filteredArticles.map((article) => {
                        const Icon = article.icon;
                        return (
                          <Card 
                            key={article.id} 
                            className="cursor-pointer hover:border-primary/50 transition-colors"
                            onClick={() => setSelectedArticle(article.id)}
                          >
                            <CardHeader>
                              <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-primary/10 rounded-lg">
                                  <Icon className="w-5 h-5 text-primary" />
                                </div>
                                <span className="px-2 py-0.5 bg-muted text-muted-foreground text-xs rounded capitalize">
                                  {article.category}
                                </span>
                              </div>
                              <CardTitle className="text-lg">{article.title}</CardTitle>
                              <CardDescription>{article.description}</CardDescription>
                            </CardHeader>
                            <CardContent>
                              <div className="flex items-center justify-between">
                                <span className="text-sm text-muted-foreground">{article.readTime}</span>
                                <ChevronRight className="w-4 h-4 text-muted-foreground" />
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
            </section>

            {/* CTA Section */}
            <section className="py-12 bg-card border-t border-border">
              <div className="container">
                <div className="max-w-3xl mx-auto text-center">
                  <h3 className="text-2xl font-bold text-foreground mb-4">
                    Ready to Put Theory into Practice?
                  </h3>
                  <p className="text-muted-foreground mb-6">
                    Apply what you've learned with our free backtesting platform. Test your Pine Script strategies 
                    with real historical data and comprehensive analytics.
                  </p>
                  <div className="flex flex-wrap justify-center gap-4">
                    <Link href="/backtest">
                      <Button size="lg" className="gap-2">
                        <Play className="w-5 h-5" />
                        Start Backtesting
                      </Button>
                    </Link>
                    <Link href="/discover">
                      <Button size="lg" variant="outline" className="gap-2">
                        <BookOpen className="w-5 h-5" />
                        Browse Sample Strategies
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <RiskDisclosureFooter />
    </div>
  );
}
