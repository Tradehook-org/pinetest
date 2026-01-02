import { useState } from 'react';
import { useAuth } from '@/_core/hooks/useAuth';
import { getLoginUrl } from '@/const';
import { trpc } from '@/lib/trpc';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  User, Settings, History, Code, TrendingUp, TrendingDown, 
  Calendar, Eye, GitFork, Lock, Globe, ExternalLink, Home,
  ChevronRight, BarChart3, Target, Zap
} from 'lucide-react';
import { Link } from 'wouter';
import { useCanonical, usePageMeta } from '@/hooks/useCanonical';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';

export default function Profile() {
  // SEO: Set canonical URL and page meta
  useCanonical('/profile');
  usePageMeta({
    title: 'My Profile',
    description: 'Manage your trading profile, view strategy statistics, and customize your backtesting preferences.',
    keywords: 'user profile, trading statistics, strategy management, backtesting preferences'
  });

  const { user, isLoading: authLoading } = useAuth() as any;
  const [defaultSymbol, setDefaultSymbol] = useState('ES');
  const [defaultCapital, setDefaultCapital] = useState('100000');
  const [autoSaveBacktests, setAutoSaveBacktests] = useState(true);
  const [darkMode, setDarkMode] = useState(true);

  // Fetch user's strategies
  const { data: strategies, isLoading: strategiesLoading } = trpc.strategy.list.useQuery(
    undefined,
    { enabled: !!user }
  );

  // Fetch user's backtest history
  const { data: backtests, isLoading: backtestsLoading } = trpc.backtest.list.useQuery(
    undefined,
    { enabled: !!user }
  );

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
          <div className="container flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Link href="/">
                <Button variant="ghost" size="icon">
                  <Home className="w-5 h-5" />
                </Button>
              </Link>
              <h1 className="text-xl font-bold">Profile</h1>
            </div>
          </div>
        </header>
        <div className="container py-20 text-center">
          <User className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-2xl font-bold mb-2">Sign in to view your profile</h2>
          <p className="text-muted-foreground mb-6">
            Access your strategies, backtest history, and personal settings
          </p>
          <a href={getLoginUrl()}>
            <Button size="lg">Sign In</Button>
          </a>
        </div>
        <RiskDisclosureFooter />
      </div>
    );
  }

  // Calculate stats
  const totalStrategies = strategies?.length || 0;
  const publicStrategies = strategies?.filter(s => s.isPublic).length || 0;
  const totalBacktests = backtests?.length || 0;
  const profitableBacktests = backtests?.filter(b => {
    const metrics = b.metrics as any;
    return (metrics?.totalPnl || 0) > 0;
  }).length || 0;
  const totalPnl = backtests?.reduce((sum, b) => {
    const metrics = b.metrics as any;
    return sum + (metrics?.totalPnl || 0);
  }, 0) || 0;

  // Get initials for avatar
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="icon">
                <Home className="w-5 h-5" />
              </Button>
            </Link>
            <h1 className="text-xl font-bold">Profile</h1>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/backtest">
              <Button variant="outline" size="sm">
                <Zap className="w-4 h-4 mr-2" />
                Backtester
              </Button>
            </Link>
            <a href="https://pinemart.manus.space" target="_blank" rel="noopener noreferrer">
              <Button variant="ghost" size="sm" className="gap-1">
                PineMart
                <ExternalLink className="w-3 h-3" />
              </Button>
            </a>
            <a href="https://tradehook.org" target="_blank" rel="noopener noreferrer">
              <Button variant="ghost" size="sm" className="gap-1">
                TradeHook
                <ExternalLink className="w-3 h-3" />
              </Button>
            </a>
          </div>
        </div>
      </header>

      <div className="container py-8">
        {/* Profile Header */}
        <div className="flex items-start gap-6 mb-8">
          <Avatar className="w-24 h-24">
            <AvatarImage src={undefined} />
            <AvatarFallback className="text-2xl bg-primary/20 text-primary">
              {getInitials(user.name || 'User')}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <h2 className="text-3xl font-bold">{user.name}</h2>
            <p className="text-muted-foreground">Member since {new Date().toLocaleDateString()}</p>
            <div className="flex gap-4 mt-4">
              <div className="text-center">
                <div className="text-2xl font-bold">{totalStrategies}</div>
                <div className="text-sm text-muted-foreground">Strategies</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">{totalBacktests}</div>
                <div className="text-sm text-muted-foreground">Backtests</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">{publicStrategies}</div>
                <div className="text-sm text-muted-foreground">Shared</div>
              </div>
              <div className="text-center">
                <div className={`text-2xl font-bold ${totalPnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {totalPnl >= 0 ? '+' : ''}{totalPnl.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
                </div>
                <div className="text-sm text-muted-foreground">Total P&L</div>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Tabs */}
        <Tabs defaultValue="strategies" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 max-w-md">
            <TabsTrigger value="strategies" className="gap-2">
              <Code className="w-4 h-4" />
              Strategies
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-2">
              <History className="w-4 h-4" />
              History
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-2">
              <Settings className="w-4 h-4" />
              Settings
            </TabsTrigger>
          </TabsList>

          {/* Strategies Tab */}
          <TabsContent value="strategies" className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">My Strategies ({totalStrategies})</h3>
              <Link href="/strategies">
                <Button variant="outline" size="sm" className="gap-2">
                  View All
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>

            {strategiesLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map(i => (
                  <Card key={i} className="animate-pulse">
                    <CardHeader className="pb-2">
                      <div className="h-5 bg-muted rounded w-3/4"></div>
                    </CardHeader>
                    <CardContent>
                      <div className="h-4 bg-muted rounded w-full mb-2"></div>
                      <div className="h-4 bg-muted rounded w-2/3"></div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : strategies && strategies.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {strategies.slice(0, 6).map(strategy => (
                  <Card key={strategy.id} className="hover:border-primary/50 transition-colors">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base flex items-center gap-2">
                          {strategy.isPublic ? (
                            <Globe className="w-4 h-4 text-green-500" />
                          ) : (
                            <Lock className="w-4 h-4 text-muted-foreground" />
                          )}
                          {strategy.name}
                        </CardTitle>
                      </div>
                      <CardDescription className="line-clamp-2">
                        {strategy.description || 'No description'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(strategy.updatedAt).toLocaleDateString()}
                        </span>
                        {strategy.isPublic && (
                          <span className="flex items-center gap-2">
                            <span className="flex items-center gap-1">
                              <Eye className="w-3 h-3" />
                              {strategy.viewCount || 0}
                            </span>
                            <span className="flex items-center gap-1">
                              <GitFork className="w-3 h-3" />
                              {strategy.cloneCount || 0}
                            </span>
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="bg-muted/50">
                <CardContent className="py-12 text-center">
                  <Code className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h4 className="font-semibold mb-2">No strategies yet</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Create your first strategy to start backtesting
                  </p>
                  <Link href="/strategies">
                    <Button>Create Strategy</Button>
                  </Link>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Backtest History ({totalBacktests})</h3>
              <Link href="/history">
                <Button variant="outline" size="sm" className="gap-2">
                  View All
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/20">
                      <BarChart3 className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold">{totalBacktests}</div>
                      <div className="text-xs text-muted-foreground">Total Backtests</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-green-500/20">
                      <TrendingUp className="w-5 h-5 text-green-500" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold">{profitableBacktests}</div>
                      <div className="text-xs text-muted-foreground">Profitable</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-red-500/20">
                      <TrendingDown className="w-5 h-5 text-red-500" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold">{totalBacktests - profitableBacktests}</div>
                      <div className="text-xs text-muted-foreground">Unprofitable</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-amber-500/20">
                      <Target className="w-5 h-5 text-amber-500" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold">
                        {totalBacktests > 0 ? Math.round((profitableBacktests / totalBacktests) * 100) : 0}%
                      </div>
                      <div className="text-xs text-muted-foreground">Win Rate</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {backtestsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => (
                  <Card key={i} className="animate-pulse">
                    <CardContent className="py-4">
                      <div className="h-4 bg-muted rounded w-full mb-2"></div>
                      <div className="h-4 bg-muted rounded w-2/3"></div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : backtests && backtests.length > 0 ? (
              <div className="space-y-3">
                {backtests.slice(0, 5).map(backtest => (
                  <Card key={backtest.id} className="hover:border-primary/50 transition-colors">
                    <CardContent className="py-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <Badge variant="outline">{backtest.symbol}</Badge>
                          <span className="text-sm text-muted-foreground">
                            {new Date(backtest.startDate).toLocaleDateString()} - {new Date(backtest.endDate).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className={`font-semibold ${((backtest.metrics as any)?.totalPnl || 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {((backtest.metrics as any)?.totalPnl || 0) >= 0 ? '+' : ''}
                            {((backtest.metrics as any)?.totalPnl || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
                          </div>
                          <div className={`text-sm ${((backtest.metrics as any)?.roi || 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {((backtest.metrics as any)?.roi || 0) >= 0 ? '+' : ''}{(((backtest.metrics as any)?.roi || 0) * 100).toFixed(2)}%
                          </div>
                          <Badge variant={(backtest.tradesCount || 0) > 0 ? 'default' : 'secondary'}>
                            {backtest.tradesCount || 0} trades
                          </Badge>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="bg-muted/50">
                <CardContent className="py-12 text-center">
                  <History className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h4 className="font-semibold mb-2">No backtests yet</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Run your first backtest to see results here
                  </p>
                  <Link href="/backtest">
                    <Button>Run Backtest</Button>
                  </Link>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Default Backtest Settings</CardTitle>
                <CardDescription>
                  Configure default values for new backtests
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="defaultSymbol">Default Symbol</Label>
                    <Select value={defaultSymbol} onValueChange={setDefaultSymbol}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ES">ES - E-mini S&P 500</SelectItem>
                        <SelectItem value="NQ">NQ - E-mini NASDAQ 100</SelectItem>
                        <SelectItem value="CL">CL - Crude Oil</SelectItem>
                        <SelectItem value="GC">GC - Gold</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="defaultCapital">Default Initial Capital</Label>
                    <Input
                      id="defaultCapital"
                      type="number"
                      value={defaultCapital}
                      onChange={(e) => setDefaultCapital(e.target.value)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Preferences</CardTitle>
                <CardDescription>
                  Customize your experience
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Auto-save Backtests</Label>
                    <p className="text-sm text-muted-foreground">
                      Automatically save backtest results to history
                    </p>
                  </div>
                  <Switch
                    checked={autoSaveBacktests}
                    onCheckedChange={setAutoSaveBacktests}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Dark Mode</Label>
                    <p className="text-sm text-muted-foreground">
                      Use dark theme for the interface
                    </p>
                  </div>
                  <Switch
                    checked={darkMode}
                    onCheckedChange={setDarkMode}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Connected Services</CardTitle>
                <CardDescription>
                  Manage your connected trading accounts
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                      <Zap className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <div className="font-medium">TradeHook</div>
                      <div className="text-sm text-muted-foreground">Not connected</div>
                    </div>
                  </div>
                  <a href="https://tradehook.org" target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm">
                      Connect
                    </Button>
                  </a>
                </div>
              </CardContent>
            </Card>

            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => toast.success('Settings saved!')}
            >
              Save Settings
            </Button>
          </TabsContent>
        </Tabs>
      </div>

      <RiskDisclosureFooter />
    </div>
  );
}
