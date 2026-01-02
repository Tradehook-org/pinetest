import { useState } from 'react';
import { Link } from 'wouter';
import { useCanonical, usePageMeta } from '@/hooks/useCanonical';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { getLoginUrl } from '@/const';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Plus, Calendar, Clock, Trash2, Edit, Play, Pause, ArrowLeft, Loader2, Home, ExternalLink, CalendarClock, RefreshCw, Bell, BellOff, Mail } from 'lucide-react';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function ScheduledBacktests() {
  useCanonical('/scheduled');
  usePageMeta({
    title: 'Scheduled Backtests',
    description: 'Schedule automatic backtests to run at specific times or intervals. Monitor your trading strategies with recurring backtests.',
    keywords: 'scheduled backtests, automated backtesting, recurring backtests, strategy monitoring'
  });

  const { user, loading: authLoading } = useAuth();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState({
    strategyId: 0,
    name: '',
    symbol: 'BTCUSD',
    initialCapital: 10000,
    positionSize: 100,
    scheduleType: 'daily' as 'daily' | 'weekly' | 'monthly',
    scheduleTime: '09:00',
    scheduleDayOfWeek: 1,
    scheduleDayOfMonth: 1,
    lookbackDays: 30,
    notifyOnComplete: true,
    notifyEmail: user?.email || '',
  });

  const { data: schedules, isLoading, refetch } = trpc.scheduledBacktest.list.useQuery(undefined, {
    enabled: !!user,
  });

  const { data: strategies } = trpc.strategy.list.useQuery(undefined, {
    enabled: !!user,
  });

  const createMutation = trpc.scheduledBacktest.create.useMutation({
    onSuccess: () => {
      toast.success('Schedule created!');
      refetch();
      setIsCreateDialogOpen(false);
      resetForm();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const deleteMutation = trpc.scheduledBacktest.delete.useMutation({
    onSuccess: () => {
      toast.success('Schedule deleted');
      refetch();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const toggleMutation = trpc.scheduledBacktest.toggle.useMutation({
    onSuccess: (data) => {
      toast.success(data.isEnabled ? 'Schedule enabled' : 'Schedule paused');
      refetch();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const resetForm = () => {
    setFormData({
      strategyId: 0,
      name: '',
      symbol: 'BTCUSD',
      initialCapital: 10000,
      positionSize: 100,
      scheduleType: 'daily',
      scheduleTime: '09:00',
      scheduleDayOfWeek: 1,
      scheduleDayOfMonth: 1,
      lookbackDays: 30,
      notifyOnComplete: true,
      notifyEmail: user?.email || '',
    });
  };

  const handleCreate = () => {
    if (!formData.strategyId || !formData.name) {
      toast.error('Please select a strategy and enter a name');
      return;
    }
    createMutation.mutate(formData);
  };

  const handleDelete = (id: number) => {
    if (confirm('Are you sure you want to delete this schedule?')) {
      deleteMutation.mutate({ id });
    }
  };

  const formatSchedule = (schedule: typeof schedules extends (infer T)[] | undefined ? T : never) => {
    if (!schedule) return '';
    const time = schedule.scheduleTime;
    switch (schedule.scheduleType) {
      case 'daily':
        return `Daily at ${time}`;
      case 'weekly':
        return `Every ${DAYS_OF_WEEK[schedule.scheduleDayOfWeek || 0]} at ${time}`;
      case 'monthly':
        return `Monthly on day ${schedule.scheduleDayOfMonth || 1} at ${time}`;
      default:
        return time;
    }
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
              <h1 className="text-2xl font-bold text-foreground">Scheduled Backtests</h1>
            </div>
          </div>
        </header>
        <div className="container py-12">
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>Sign In Required</CardTitle>
              <CardDescription>
                Please sign in to manage your scheduled backtests.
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
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/">
                <Button variant="ghost" size="sm">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
              </Link>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                <CalendarClock className="w-6 h-6" />
                Scheduled Backtests
              </h1>
              <nav className="hidden md:flex items-center gap-2 ml-4">
                <Link href="/">
                  <Button variant="ghost" size="sm">
                    <Home className="w-4 h-4 mr-1" />
                    Home
                  </Button>
                </Link>
                <Link href="/strategies">
                  <Button variant="ghost" size="sm">
                    Strategies
                  </Button>
                </Link>
                <Link href="/history">
                  <Button variant="ghost" size="sm">
                    History
                  </Button>
                </Link>
              </nav>
            </div>
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  New Schedule
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Create Scheduled Backtest</DialogTitle>
                  <DialogDescription>
                    Set up a recurring backtest that runs automatically at your specified time.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Schedule Name</Label>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Daily BTC Backtest"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Strategy</Label>
                    <Select
                      value={String(formData.strategyId)}
                      onValueChange={(v) => setFormData({ ...formData, strategyId: Number(v) })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a strategy" />
                      </SelectTrigger>
                      <SelectContent>
                        {strategies?.map((s) => (
                          <SelectItem key={s.id} value={String(s.id)}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Symbol</Label>
                      <Input
                        value={formData.symbol}
                        onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                        placeholder="BTCUSD"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Lookback Days</Label>
                      <Input
                        type="number"
                        value={formData.lookbackDays}
                        onChange={(e) => setFormData({ ...formData, lookbackDays: Number(e.target.value) })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Initial Capital</Label>
                      <Input
                        type="number"
                        value={formData.initialCapital}
                        onChange={(e) => setFormData({ ...formData, initialCapital: Number(e.target.value) })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Position Size (%)</Label>
                      <Input
                        type="number"
                        value={formData.positionSize}
                        onChange={(e) => setFormData({ ...formData, positionSize: Number(e.target.value) })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Schedule Type</Label>
                    <Select
                      value={formData.scheduleType}
                      onValueChange={(v) => setFormData({ ...formData, scheduleType: v as 'daily' | 'weekly' | 'monthly' })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="daily">Daily</SelectItem>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Time</Label>
                      <Input
                        type="time"
                        value={formData.scheduleTime}
                        onChange={(e) => setFormData({ ...formData, scheduleTime: e.target.value })}
                      />
                    </div>
                    {formData.scheduleType === 'weekly' && (
                      <div className="space-y-2">
                        <Label>Day of Week</Label>
                        <Select
                          value={String(formData.scheduleDayOfWeek)}
                          onValueChange={(v) => setFormData({ ...formData, scheduleDayOfWeek: Number(v) })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {DAYS_OF_WEEK.map((day, i) => (
                              <SelectItem key={i} value={String(i)}>{day}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    {formData.scheduleType === 'monthly' && (
                      <div className="space-y-2">
                        <Label>Day of Month</Label>
                        <Input
                          type="number"
                          min={1}
                          max={31}
                          value={formData.scheduleDayOfMonth}
                          onChange={(e) => setFormData({ ...formData, scheduleDayOfMonth: Number(e.target.value) })}
                        />
                      </div>
                    )}
                  </div>

                  {/* Notification Settings */}
                  <div className="space-y-4 pt-4 border-t border-border">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {formData.notifyOnComplete ? (
                          <Bell className="w-4 h-4 text-primary" />
                        ) : (
                          <BellOff className="w-4 h-4 text-muted-foreground" />
                        )}
                        <Label>Email Notifications</Label>
                      </div>
                      <Switch
                        checked={formData.notifyOnComplete}
                        onCheckedChange={(checked) => setFormData({ ...formData, notifyOnComplete: checked })}
                      />
                    </div>
                    {formData.notifyOnComplete && (
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2">
                          <Mail className="w-4 h-4" />
                          Notification Email
                        </Label>
                        <Input
                          type="email"
                          value={formData.notifyEmail}
                          onChange={(e) => setFormData({ ...formData, notifyEmail: e.target.value })}
                          placeholder="your@email.com"
                        />
                        <p className="text-xs text-muted-foreground">
                          You'll receive a performance summary when the backtest completes.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleCreate} disabled={createMutation.isPending}>
                    {createMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Create Schedule
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      <div className="container py-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : schedules && schedules.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {schedules.map((schedule) => (
              <Card key={schedule.id} className={schedule.isEnabled === 1 ? '' : 'opacity-60'}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="w-5 h-5 text-primary" />
                      <CardTitle className="text-lg">{schedule.name}</CardTitle>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={schedule.isEnabled === 1}
                        onCheckedChange={() => toggleMutation.mutate({ id: schedule.id })}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleDelete(schedule.id)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                  <CardDescription>
                    {schedule.symbol} • {schedule.lookbackDays} day lookback
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm">
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      <span>{formatSchedule(schedule)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar className="w-4 h-4" />
                      <span>
                        Next run: {schedule.nextRunAt 
                          ? new Date(schedule.nextRunAt).toLocaleString() 
                          : 'Not scheduled'}
                      </span>
                    </div>
                    {schedule.lastRunAt && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <RefreshCw className="w-4 h-4" />
                        <span>Last run: {new Date(schedule.lastRunAt).toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-2">
                      <Badge variant={schedule.isEnabled === 1 ? 'default' : 'secondary'}>
                        {schedule.isEnabled === 1 ? 'Active' : 'Paused'}
                      </Badge>
                      <Badge variant="outline">
                        ${Number(schedule.initialCapital).toLocaleString()}
                      </Badge>
                      {schedule.notifyOnComplete === 1 && (
                        <Badge variant="outline" className="flex items-center gap-1">
                          <Bell className="w-3 h-3" />
                          Notify
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <CalendarClock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <CardTitle>No Scheduled Backtests</CardTitle>
              <CardDescription>
                Create a schedule to automatically run backtests at specific times.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Create Your First Schedule
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      <RiskDisclosureFooter />
    </div>
  );
}
