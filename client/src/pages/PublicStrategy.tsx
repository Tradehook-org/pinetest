import { useState } from 'react';
import { Link, useParams, useLocation } from 'wouter';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { getLoginUrl } from '@/const';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { ArrowLeft, Loader2, FileCode, ExternalLink, Home, Eye, Copy, Code, Play, Download, User, Calendar, Clock } from 'lucide-react';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';

export default function PublicStrategy() {
  const params = useParams<{ shareId: string }>();
  const [, setLocation] = useLocation();
  const { user } = useAuth();

  const { data: strategy, isLoading, error } = trpc.strategy.getPublic.useQuery(
    { shareId: params.shareId || '' },
    { enabled: !!params.shareId }
  );

  const cloneMutation = trpc.strategy.clone.useMutation({
    onSuccess: (data) => {
      toast.success('Strategy cloned to your library!');
      setLocation(`/backtest?strategy=${data.id}`);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleClone = () => {
    if (!user) {
      toast.error('Please sign in to clone this strategy');
      window.location.href = getLoginUrl();
      return;
    }
    if (params.shareId) {
      cloneMutation.mutate({ shareId: params.shareId });
    }
  };

  const copyCode = () => {
    if (strategy?.code) {
      navigator.clipboard.writeText(strategy.code);
      toast.success('Code copied to clipboard!');
    }
  };

  const copyShareLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success('Share link copied!');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !strategy) {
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
              <h1 className="text-2xl font-bold text-foreground">Strategy Not Found</h1>
            </div>
          </div>
        </header>
        <div className="container py-12">
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>Strategy Not Found</CardTitle>
              <CardDescription>
                This strategy may have been removed or made private by its owner.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Link href="/">
                <Button>
                  <Home className="w-4 h-4 mr-2" />
                  Go Home
                </Button>
              </Link>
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
                <div className="flex items-center gap-2">
                  <FileCode className="w-6 h-6 text-primary" />
                  <h1 className="text-2xl font-bold text-foreground">{strategy.name}</h1>
                </div>
                <p className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
                  <User className="w-3 h-3" />
                  by {strategy.authorName}
                </p>
              </div>
              <nav className="hidden md:flex items-center gap-4 ml-8">
                <Link href="/discover">
                  <span className="text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer">
                    Discover
                  </span>
                </Link>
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
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={copyShareLink}>
                <Copy className="w-4 h-4 mr-2" />
                Share
              </Button>
              <Button onClick={handleClone} disabled={cloneMutation.isPending}>
                {cloneMutation.isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                Clone to My Library
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="container py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content - Code */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Code className="w-5 h-5" />
                    Strategy Code
                  </CardTitle>
                  <CardDescription>Pine Script v5</CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={copyCode}>
                  <Copy className="w-4 h-4 mr-2" />
                  Copy Code
                </Button>
              </CardHeader>
              <CardContent>
                <div className="bg-muted rounded-lg p-4 overflow-x-auto">
                  <pre className="text-sm font-mono whitespace-pre-wrap text-foreground">
                    {strategy.code}
                  </pre>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar - Info */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Strategy Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {strategy.description && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Description</p>
                    <p className="text-sm">{strategy.description}</p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Views</p>
                    <p className="text-lg font-semibold flex items-center gap-1">
                      <Eye className="w-4 h-4" />
                      {strategy.viewCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Clones</p>
                    <p className="text-lg font-semibold flex items-center gap-1">
                      <Download className="w-4 h-4" />
                      {strategy.cloneCount}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Created</p>
                  <p className="text-sm flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    {new Date(strategy.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Last Updated</p>
                  <p className="text-sm flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {new Date(strategy.updatedAt).toLocaleDateString()}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button className="w-full" onClick={handleClone} disabled={cloneMutation.isPending}>
                  {cloneMutation.isPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4 mr-2" />
                  )}
                  Clone & Backtest
                </Button>
                <Button variant="outline" className="w-full" onClick={copyCode}>
                  <Copy className="w-4 h-4 mr-2" />
                  Copy Code
                </Button>
                <Link href="/backtest">
                  <Button variant="outline" className="w-full">
                    <Play className="w-4 h-4 mr-2" />
                    Open Backtester
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Risk Disclosure Footer */}
      <RiskDisclosureFooter />
    </div>
  );
}
