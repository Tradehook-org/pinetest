import { Home, ExternalLink, ChevronRight, Code2, Download, Zap, CheckCircle2, ArrowRight, Webhook, Settings, Play, BookOpen } from 'lucide-react';
import { Link } from 'wouter';
import { useCanonical, usePageMeta } from '@/hooks/useCanonical';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';

const NINJATRADER_AFFILIATE_URL = 'https://ninjatraderus.pxf.io/MA4jPM';
const TRADINGVIEW_AFFILIATE_URL = 'https://www.tradingview.com/?aff_id=160052&aff_sub=MTMGBS&source=Tradehook';

export default function GettingStarted() {
  // SEO: Set canonical URL and page meta
  useCanonical('/getting-started');
  usePageMeta({
    title: 'Getting Started Guide',
    description: 'Learn how to export your backtested strategies to NinjaTrader or TradingView for live trading with TradeHook webhook integration.',
    keywords: 'getting started, strategy export, live trading, TradeHook, webhook, NinjaTrader setup, TradingView alerts'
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
                <h1 className="text-2xl font-bold text-foreground">Getting Started Guide</h1>
                <p className="text-sm text-muted-foreground">From Backtest to Live Trading</p>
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
        {/* Hero Section */}
        <section className="py-12 bg-gradient-to-b from-primary/5 to-background">
          <div className="container">
            <div className="max-w-3xl mx-auto text-center">
              <h2 className="text-4xl font-bold text-foreground mb-4">
                Export Your Strategy to Live Trading
              </h2>
              <p className="text-lg text-muted-foreground mb-8">
                Learn how to take your backtested strategies from our platform to live trading 
                on NinjaTrader or TradingView with TradeHook webhook integration.
              </p>
              <div className="flex flex-wrap justify-center gap-4">
                <a href="#ninjatrader-guide">
                  <Button size="lg" className="gap-2">
                    <img src="/partners/ninjatrader-ecosystem-orange.svg" alt="" className="h-5 w-auto" />
                    NinjaTrader Guide
                  </Button>
                </a>
                <a href="#tradingview-guide">
                  <Button variant="outline" size="lg" className="gap-2">
                    <img src="/partners/tradingview-icon.png" alt="" className="h-5 w-auto" />
                    TradingView Guide
                  </Button>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Start Overview */}
        <section className="py-12">
          <div className="container">
            <h3 className="text-2xl font-bold text-foreground text-center mb-8">Quick Start Overview</h3>
            <div className="grid md:grid-cols-4 gap-6 max-w-5xl mx-auto">
              <Card className="bg-card/50 border-primary/20">
                <CardContent className="pt-6 text-center">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Code2 className="w-6 h-6 text-primary" />
                  </div>
                  <h4 className="font-semibold text-foreground mb-2">1. Write Strategy</h4>
                  <p className="text-sm text-muted-foreground">Create your strategy in Pine Script or NinjaScript</p>
                </CardContent>
              </Card>
              <Card className="bg-card/50 border-primary/20">
                <CardContent className="pt-6 text-center">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Play className="w-6 h-6 text-primary" />
                  </div>
                  <h4 className="font-semibold text-foreground mb-2">2. Backtest</h4>
                  <p className="text-sm text-muted-foreground">Test with historical data and optimize parameters</p>
                </CardContent>
              </Card>
              <Card className="bg-card/50 border-primary/20">
                <CardContent className="pt-6 text-center">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Webhook className="w-6 h-6 text-primary" />
                  </div>
                  <h4 className="font-semibold text-foreground mb-2">3. Generate Webhook</h4>
                  <p className="text-sm text-muted-foreground">Create TradeHook webhook URL and alert template</p>
                </CardContent>
              </Card>
              <Card className="bg-card/50 border-primary/20">
                <CardContent className="pt-6 text-center">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Zap className="w-6 h-6 text-primary" />
                  </div>
                  <h4 className="font-semibold text-foreground mb-2">4. Go Live</h4>
                  <p className="text-sm text-muted-foreground">Connect to your broker and start automated trading</p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* NinjaTrader Guide */}
        <section id="ninjatrader-guide" className="py-16 bg-gray-900/30">
          <div className="container">
            <div className="flex items-center gap-4 mb-8">
              <img src="/partners/ninjatrader-ecosystem-orange.svg" alt="NinjaTrader" className="h-10 w-auto" />
              <div>
                <h3 className="text-2xl font-bold text-foreground">NinjaTrader Export Guide</h3>
                <p className="text-muted-foreground">Deploy NinjaScript strategies to live trading</p>
              </div>
            </div>

            <Tabs defaultValue="step1" className="max-w-4xl">
              <TabsList className="grid grid-cols-5 mb-8">
                <TabsTrigger value="step1">1. Install</TabsTrigger>
                <TabsTrigger value="step2">2. Convert</TabsTrigger>
                <TabsTrigger value="step3">3. Import</TabsTrigger>
                <TabsTrigger value="step4">4. Configure</TabsTrigger>
                <TabsTrigger value="step5">5. Deploy</TabsTrigger>
              </TabsList>

              <TabsContent value="step1">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Download className="w-5 h-5 text-primary" />
                      Step 1: Install NinjaTrader 8
                    </CardTitle>
                    <CardDescription>Download and set up NinjaTrader on your computer</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="font-medium text-foreground">Download NinjaTrader 8</p>
                          <p className="text-sm text-muted-foreground">
                            Visit the NinjaTrader website and download the free platform. 
                            You can use the simulator mode for testing without risking real money.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="font-medium text-foreground">Create a Free Account</p>
                          <p className="text-sm text-muted-foreground">
                            Sign up for a free NinjaTrader account to access the platform and market data.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="font-medium text-foreground">Connect to Data Feed</p>
                          <p className="text-sm text-muted-foreground">
                            Connect to a data provider (NinjaTrader provides free delayed data for testing).
                          </p>
                        </div>
                      </div>
                    </div>
                    <a href={NINJATRADER_AFFILIATE_URL} target="_blank" rel="noopener noreferrer">
                      <Button className="gap-2 mt-4">
                        Download NinjaTrader Free
                        <ExternalLink className="w-4 h-4" />
                      </Button>
                    </a>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="step2">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Code2 className="w-5 h-5 text-primary" />
                      Step 2: Convert Your Strategy
                    </CardTitle>
                    <CardDescription>Convert Pine Script to NinjaScript or use native NinjaScript</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-muted-foreground">
                      If you've written your strategy in Pine Script, you'll need to convert it to NinjaScript (C#). 
                      Our backtester supports both languages, making conversion easier.
                    </p>
                    
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="bg-muted/30 rounded-lg p-4">
                        <h5 className="font-semibold text-foreground mb-2">Pine Script (Original)</h5>
                        <pre className="text-xs text-muted-foreground overflow-x-auto">
{`//@version=5
strategy("SMA Cross")
fast = ta.sma(close, 10)
slow = ta.sma(close, 20)

if ta.crossover(fast, slow)
    strategy.entry("Long", strategy.long)
if ta.crossunder(fast, slow)
    strategy.close("Long")`}
                        </pre>
                      </div>
                      <div className="bg-muted/30 rounded-lg p-4">
                        <h5 className="font-semibold text-foreground mb-2">NinjaScript (Converted)</h5>
                        <pre className="text-xs text-muted-foreground overflow-x-auto">
{`public class SMACross : Strategy
{
  private SMA fast, slow;
  
  protected override void OnStateChange()
  {
    if (State == State.SetDefaults)
    {
      Name = "SMA Cross";
    }
    else if (State == State.DataLoaded)
    {
      fast = SMA(10);
      slow = SMA(20);
    }
  }
  
  protected override void OnBarUpdate()
  {
    if (CrossAbove(fast, slow, 1))
      EnterLong();
    if (CrossBelow(fast, slow, 1))
      ExitLong();
  }
}`}
                        </pre>
                      </div>
                    </div>
                    
                    <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                      <p className="text-sm text-foreground">
                        <strong>Tip:</strong> Use our NinjaScript backtester tab to write and test your strategy 
                        directly in NinjaScript format before exporting.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="step3">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ArrowRight className="w-5 h-5 text-primary" />
                      Step 3: Import Strategy to NinjaTrader
                    </CardTitle>
                    <CardDescription>Add your NinjaScript strategy to NinjaTrader 8</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-primary">1</span>
                        </div>
                        <div>
                          <p className="font-medium text-foreground">Open NinjaScript Editor</p>
                          <p className="text-sm text-muted-foreground">
                            In NinjaTrader, go to <code className="bg-muted px-1 rounded">New → NinjaScript Editor</code>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-primary">2</span>
                        </div>
                        <div>
                          <p className="font-medium text-foreground">Create New Strategy</p>
                          <p className="text-sm text-muted-foreground">
                            Right-click in the editor and select <code className="bg-muted px-1 rounded">New → Strategy</code>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-primary">3</span>
                        </div>
                        <div>
                          <p className="font-medium text-foreground">Paste Your Code</p>
                          <p className="text-sm text-muted-foreground">
                            Copy your NinjaScript code from our backtester and paste it into the editor
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-primary">4</span>
                        </div>
                        <div>
                          <p className="font-medium text-foreground">Compile the Strategy</p>
                          <p className="text-sm text-muted-foreground">
                            Press <code className="bg-muted px-1 rounded">F5</code> or click the compile button to build your strategy
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="step4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Settings className="w-5 h-5 text-primary" />
                      Step 4: Configure Strategy Settings
                    </CardTitle>
                    <CardDescription>Set up your strategy parameters and risk management</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="font-medium text-foreground">Set Position Size</p>
                          <p className="text-sm text-muted-foreground">
                            Configure your default quantity and position sizing rules based on your account size.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="font-medium text-foreground">Configure Stop Loss & Take Profit</p>
                          <p className="text-sm text-muted-foreground">
                            Set your risk management parameters using SetStopLoss() and SetProfitTarget() methods.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="font-medium text-foreground">Test in Simulation</p>
                          <p className="text-sm text-muted-foreground">
                            Always test your strategy in NinjaTrader's simulation mode before going live.
                          </p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4">
                      <p className="text-sm text-foreground">
                        <strong>⚠️ Important:</strong> Always start with small position sizes and test thoroughly 
                        in simulation before trading with real money.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="step5">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Zap className="w-5 h-5 text-primary" />
                      Step 5: Deploy to Live Trading
                    </CardTitle>
                    <CardDescription>Connect to your broker and start automated trading</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-primary">1</span>
                        </div>
                        <div>
                          <p className="font-medium text-foreground">Connect Your Broker Account</p>
                          <p className="text-sm text-muted-foreground">
                            In NinjaTrader, go to <code className="bg-muted px-1 rounded">Connections → Configure</code> 
                            and add your broker credentials.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-primary">2</span>
                        </div>
                        <div>
                          <p className="font-medium text-foreground">Open a Chart</p>
                          <p className="text-sm text-muted-foreground">
                            Open a chart for the instrument you want to trade (e.g., ES, NQ, CL).
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-primary">3</span>
                        </div>
                        <div>
                          <p className="font-medium text-foreground">Add Your Strategy</p>
                          <p className="text-sm text-muted-foreground">
                            Right-click the chart → <code className="bg-muted px-1 rounded">Strategies → Your Strategy Name</code>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-primary">4</span>
                        </div>
                        <div>
                          <p className="font-medium text-foreground">Enable the Strategy</p>
                          <p className="text-sm text-muted-foreground">
                            Click "Enable" to start automated trading. Monitor your positions in the Control Center.
                          </p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
                      <p className="text-sm text-foreground">
                        <strong>✓ Pro Tip:</strong> Use NinjaTrader's Strategy Analyzer to backtest your strategy 
                        with their historical data before going live.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </section>

        {/* TradingView Guide */}
        <section id="tradingview-guide" className="py-16">
          <div className="container">
            <div className="flex items-center gap-4 mb-8">
              <img src="/partners/tradingview-logo.png" alt="TradingView" className="h-8 w-auto" />
              <div>
                <h3 className="text-2xl font-bold text-foreground">TradingView + TradeHook Guide</h3>
                <p className="text-muted-foreground">Use webhooks to automate Pine Script strategies</p>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-8 max-w-5xl">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Webhook className="w-5 h-5 text-blue-500" />
                    TradeHook Webhook Integration
                  </CardTitle>
                  <CardDescription>Connect TradingView alerts to your broker</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    TradeHook allows you to execute trades automatically when TradingView alerts fire. 
                    After backtesting your strategy, generate a webhook URL and alert template.
                  </p>
                  
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold text-blue-500">1</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Backtest your Pine Script strategy in our backtester
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold text-blue-500">2</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Click "Deploy Strategy" to generate your TradeHook webhook URL
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold text-blue-500">3</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Copy the alert JSON template for TradingView
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold text-blue-500">4</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Create alerts in TradingView with the webhook URL and message
                      </p>
                    </div>
                  </div>
                  
                  <Link href="/backtest">
                    <Button className="gap-2 w-full mt-4">
                      <Play className="w-4 h-4" />
                      Open Backtester
                    </Button>
                  </Link>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-blue-500" />
                    TradingView Alert Setup
                  </CardTitle>
                  <CardDescription>Configure alerts with webhook notifications</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-muted/30 rounded-lg p-4">
                    <h5 className="font-semibold text-foreground text-sm mb-2">Sample Alert Message (JSON)</h5>
                    <pre className="text-xs text-muted-foreground overflow-x-auto">
{`{
  "action": "{{strategy.order.action}}",
  "symbol": "{{ticker}}",
  "quantity": {{strategy.order.contracts}},
  "price": {{close}},
  "strategy": "My Strategy",
  "timestamp": "{{timenow}}"
}`}
                    </pre>
                  </div>
                  
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-foreground">In TradingView:</p>
                    <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                      <li>Add your strategy to a chart</li>
                      <li>Click "Create Alert" on the strategy</li>
                      <li>Enable "Webhook URL" and paste your TradeHook URL</li>
                      <li>Paste the JSON template in the "Message" field</li>
                      <li>Save the alert</li>
                    </ol>
                  </div>
                  
                  <a href={TRADINGVIEW_AFFILIATE_URL} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" className="gap-2 w-full mt-4">
                      Open TradingView
                      <ExternalLink className="w-4 h-4" />
                    </Button>
                  </a>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-16 bg-primary/5">
          <div className="container">
            <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20 max-w-3xl mx-auto">
              <CardContent className="py-12 text-center">
                <h3 className="text-2xl font-bold text-foreground mb-4">Ready to Start?</h3>
                <p className="text-muted-foreground mb-8">
                  Begin by backtesting your strategy, then export to your preferred trading platform.
                </p>
                <div className="flex flex-wrap justify-center gap-4">
                  <Link href="/backtest">
                    <Button size="lg" className="gap-2">
                      <Play className="w-5 h-5" />
                      Open Backtester
                    </Button>
                  </Link>
                  <a href="https://tradehook.io" target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="lg" className="gap-2">
                      <Webhook className="w-5 h-5" />
                      Visit TradeHook
                      <ExternalLink className="w-4 h-4" />
                    </Button>
                  </a>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      <RiskDisclosureFooter />
    </div>
  );
}
