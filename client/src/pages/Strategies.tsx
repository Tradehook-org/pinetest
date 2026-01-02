import { useState } from 'react';
import { Link } from 'wouter';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { getLoginUrl } from '@/const';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Plus, Edit, Trash2, Play, Code, ArrowLeft, Loader2, FileCode, ExternalLink, Home } from 'lucide-react';

export default function Strategies() {
  const { user, loading: authLoading } = useAuth();
  const [newStrategyName, setNewStrategyName] = useState('');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  const { data: strategies, isLoading, refetch } = trpc.strategy.list.useQuery(undefined, {
    enabled: !!user,
  });

  const saveMutation = trpc.strategy.save.useMutation({
    onSuccess: () => {
      toast.success('Strategy saved!');
      refetch();
      setIsCreateDialogOpen(false);
      setNewStrategyName('');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const deleteMutation = trpc.strategy.delete.useMutation({
    onSuccess: () => {
      toast.success('Strategy deleted');
      refetch();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleCreateStrategy = () => {
    if (!newStrategyName.trim()) {
      toast.error('Please enter a strategy name');
      return;
    }
    saveMutation.mutate({
      name: newStrategyName,
      code: `//@version=5
strategy("${newStrategyName}", overlay=true, default_qty_type=strategy.percent_of_equity, default_qty_value=100)

// Your strategy code here
`,
      description: 'New strategy',
    });
  };

  const handleDeleteStrategy = (id: number) => {
    if (confirm('Are you sure you want to delete this strategy?')) {
      deleteMutation.mutate({ id });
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
              <h1 className="text-2xl font-bold text-foreground">My Strategies</h1>
            </div>
          </div>
        </header>
        <div className="container py-12">
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>Sign In Required</CardTitle>
              <CardDescription>
                Please sign in to view and manage your saved strategies.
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
                <button className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
                  <Home className="w-5 h-5" />
                </button>
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-foreground">My Strategies</h1>
                <p className="text-sm text-muted-foreground">Manage your saved Pine Script strategies</p>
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
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  New Strategy
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Strategy</DialogTitle>
                  <DialogDescription>
                    Enter a name for your new strategy. You can edit the code in the backtester.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Strategy Name</Label>
                    <Input
                      value={newStrategyName}
                      onChange={(e) => setNewStrategyName(e.target.value)}
                      placeholder="My Trading Strategy"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleCreateStrategy} disabled={saveMutation.isPending}>
                    {saveMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Create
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
        ) : strategies && strategies.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {strategies.map((strategy) => (
              <Card key={strategy.id} className="hover:border-primary/50 transition-colors">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <FileCode className="w-5 h-5 text-primary" />
                      <CardTitle className="text-lg">{strategy.name}</CardTitle>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleDeleteStrategy(strategy.id)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                  {strategy.description && (
                    <CardDescription className="line-clamp-2">
                      {strategy.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-sm text-muted-foreground mb-4">
                    <span>Updated: {new Date(strategy.updatedAt).toLocaleDateString()}</span>
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/backtest?strategy=${strategy.id}`} className="flex-1">
                      <Button variant="outline" className="w-full">
                        <Play className="w-4 h-4 mr-2" />
                        Backtest
                      </Button>
                    </Link>
                    <Link href={`/backtest?strategy=${strategy.id}&edit=true`} className="flex-1">
                      <Button variant="outline" className="w-full">
                        <Code className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>No Strategies Yet</CardTitle>
              <CardDescription>
                Create your first strategy to get started with backtesting.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Create Strategy
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
