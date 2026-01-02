import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Copy, ExternalLink, Rocket, AlertCircle, CheckCircle2, Info } from 'lucide-react';

interface TradeHookDeploymentProps {
  strategyCode: string;
  symbol: string;
  onClose?: () => void;
}

export function TradeHookDeployment({ strategyCode, symbol, onClose }: TradeHookDeploymentProps) {
  const [webhookId, setWebhookId] = useState('');
  const [broker, setBroker] = useState('tradovate');
  const [accountId, setAccountId] = useState('');
  const [contractSize, setContractSize] = useState('1');

  // Generate a placeholder webhook URL (user will get actual URL from TradeHook)
  const webhookUrl = webhookId 
    ? `https://tradehook.org/api/webhook/${webhookId}`
    : 'https://tradehook.org/api/webhook/YOUR_WEBHOOK_ID';

  // Generate TradingView alert message template
  const alertMessageTemplate = JSON.stringify({
    webhook_id: webhookId || 'YOUR_WEBHOOK_ID',
    action: '{{strategy.order.action}}',
    symbol: symbol,
    quantity: parseInt(contractSize) || 1,
    order_type: 'market',
    account_id: accountId || 'YOUR_ACCOUNT_ID',
    broker: broker,
    timestamp: '{{timenow}}',
    strategy_name: '{{strategy.order.comment}}',
    price: '{{close}}'
  }, null, 2);

  // Generate Pine Script with alert calls
  const pineScriptWithAlerts = `// Add these alert calls to your strategy
// Place after your strategy.entry() and strategy.exit() calls

// For LONG entries:
if (longCondition)
    strategy.entry("Long", strategy.long)
    alert('{"webhook_id":"${webhookId || 'YOUR_WEBHOOK_ID'}","action":"buy","symbol":"${symbol}","quantity":${contractSize},"order_type":"market","account_id":"${accountId || 'YOUR_ACCOUNT_ID'}","broker":"${broker}"}', alert.freq_once_per_bar)

// For SHORT entries:
if (shortCondition)
    strategy.entry("Short", strategy.short)
    alert('{"webhook_id":"${webhookId || 'YOUR_WEBHOOK_ID'}","action":"sell","symbol":"${symbol}","quantity":${contractSize},"order_type":"market","account_id":"${accountId || 'YOUR_ACCOUNT_ID'}","broker":"${broker}"}', alert.freq_once_per_bar)

// For closing positions:
if (exitCondition)
    strategy.close_all()
    alert('{"webhook_id":"${webhookId || 'YOUR_WEBHOOK_ID'}","action":"flatten","symbol":"${symbol}","account_id":"${accountId || 'YOUR_ACCOUNT_ID'}","broker":"${broker}"}', alert.freq_once_per_bar)`;

  // TradingView alert setup instructions
  const setupSteps = [
    {
      step: 1,
      title: 'Create TradeHook Account',
      description: 'Sign up at TradeHook.org and connect your broker (Tradovate, etc.)'
    },
    {
      step: 2,
      title: 'Get Your Webhook ID',
      description: 'In TradeHook dashboard, create a new webhook and copy the Webhook ID'
    },
    {
      step: 3,
      title: 'Configure Settings Below',
      description: 'Enter your Webhook ID, Account ID, and select your broker'
    },
    {
      step: 4,
      title: 'Add Strategy to TradingView',
      description: 'Copy your Pine Script strategy to TradingView and add it to a chart'
    },
    {
      step: 5,
      title: 'Create TradingView Alert',
      description: 'Right-click on chart → Add Alert → Select your strategy'
    },
    {
      step: 6,
      title: 'Configure Alert Webhook',
      description: 'In alert settings, enable "Webhook URL" and paste the URL below'
    },
    {
      step: 7,
      title: 'Set Alert Message',
      description: 'Copy the Alert Message template below into the "Message" field'
    }
  ];

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  return (
    <div className="space-y-6">
      {/* Configuration Section */}
      <Card className="bg-card/50 border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Rocket className="w-5 h-5 text-primary" />
            TradeHook Configuration
          </CardTitle>
          <CardDescription>
            Enter your TradeHook credentials to generate deployment templates
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="webhookId">Webhook ID</Label>
              <Input
                id="webhookId"
                placeholder="e.g., wh_abc123xyz"
                value={webhookId}
                onChange={(e) => setWebhookId(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Get this from your TradeHook dashboard
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="accountId">Account ID</Label>
              <Input
                id="accountId"
                placeholder="e.g., 12345678"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Your broker account ID
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="broker">Broker</Label>
              <Select value={broker} onValueChange={setBroker}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tradovate">Tradovate</SelectItem>
                  <SelectItem value="ninjatrader">NinjaTrader</SelectItem>
                  <SelectItem value="tradestation">TradeStation</SelectItem>
                  <SelectItem value="interactive_brokers">Interactive Brokers</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="contractSize">Contract Size</Label>
              <Input
                id="contractSize"
                type="number"
                min="1"
                value={contractSize}
                onChange={(e) => setContractSize(e.target.value)}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 p-3 bg-primary/10 rounded-lg border border-primary/20">
            <Info className="w-4 h-4 text-primary flex-shrink-0" />
            <p className="text-sm text-muted-foreground">
              Symbol: <span className="font-mono font-semibold text-foreground">{symbol}</span> will be used for all orders
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Templates Section */}
      <Tabs defaultValue="webhook" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="webhook">Webhook URL</TabsTrigger>
          <TabsTrigger value="alert">Alert Message</TabsTrigger>
          <TabsTrigger value="pinescript">Pine Script</TabsTrigger>
          <TabsTrigger value="guide">Setup Guide</TabsTrigger>
        </TabsList>

        <TabsContent value="webhook" className="space-y-4">
          <Card className="bg-card/50 border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Webhook URL</CardTitle>
              <CardDescription>
                Paste this URL in TradingView's alert webhook settings
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={webhookUrl}
                  className="font-mono text-sm bg-muted"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => copyToClipboard(webhookUrl, 'Webhook URL')}
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
              {!webhookId && (
                <p className="text-xs text-amber-500 mt-2 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  Enter your Webhook ID above to generate the correct URL
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="alert" className="space-y-4">
          <Card className="bg-card/50 border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">TradingView Alert Message</CardTitle>
              <CardDescription>
                Copy this JSON template into the alert message field
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <pre className="p-4 bg-muted rounded-lg text-sm font-mono overflow-x-auto whitespace-pre-wrap">
                  {alertMessageTemplate}
                </pre>
                <Button
                  variant="outline"
                  size="sm"
                  className="absolute top-2 right-2"
                  onClick={() => copyToClipboard(alertMessageTemplate, 'Alert message')}
                >
                  <Copy className="w-4 h-4 mr-1" />
                  Copy
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                TradingView placeholders like {'{{strategy.order.action}}'} will be replaced with actual values when the alert fires
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pinescript" className="space-y-4">
          <Card className="bg-card/50 border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Pine Script Alert Code</CardTitle>
              <CardDescription>
                Add these alert() calls to your strategy for direct webhook integration
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <pre className="p-4 bg-muted rounded-lg text-sm font-mono overflow-x-auto whitespace-pre text-xs">
                  {pineScriptWithAlerts}
                </pre>
                <Button
                  variant="outline"
                  size="sm"
                  className="absolute top-2 right-2"
                  onClick={() => copyToClipboard(pineScriptWithAlerts, 'Pine Script code')}
                >
                  <Copy className="w-4 h-4 mr-1" />
                  Copy
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="guide" className="space-y-4">
          <Card className="bg-card/50 border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Setup Guide</CardTitle>
              <CardDescription>
                Follow these steps to deploy your strategy to TradeHook
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {setupSteps.map((item) => (
                  <div key={item.step} className="flex gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-semibold text-sm">
                      {item.step}
                    </div>
                    <div>
                      <h4 className="font-medium text-foreground">{item.title}</h4>
                      <p className="text-sm text-muted-foreground">{item.description}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex gap-3">
                <a href="https://tradehook.org" target="_blank" rel="noopener noreferrer">
                  <Button className="gap-2">
                    <ExternalLink className="w-4 h-4" />
                    Open TradeHook
                  </Button>
                </a>
                <a href="https://www.tradingview.com/support/solutions/43000529348-about-webhooks/" target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" className="gap-2">
                    <ExternalLink className="w-4 h-4" />
                    TradingView Webhook Docs
                  </Button>
                </a>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Requirements Notice */}
      <Card className="bg-amber-500/10 border-amber-500/30">
        <CardContent className="pt-4">
          <div className="flex gap-3">
            <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-medium text-amber-500">Requirements</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• TradingView Pro, Pro+, or Premium subscription (webhooks require paid plan)</li>
                <li>• TradeHook account with connected broker</li>
                <li>• Funded trading account with your broker</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Success Checklist */}
      {webhookId && accountId && (
        <Card className="bg-green-500/10 border-green-500/30">
          <CardContent className="pt-4">
            <div className="flex gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="font-medium text-green-500">Ready to Deploy!</h4>
                <p className="text-sm text-muted-foreground">
                  Your configuration is complete. Copy the templates above and follow the setup guide to start live trading.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
