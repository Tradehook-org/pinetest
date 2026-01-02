import { Link } from 'wouter';
import { trpc } from '@/lib/trpc';
import { useCanonical, usePageMeta } from '@/hooks/useCanonical';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, FileCode, ExternalLink, Home, Eye, Download, User, Search } from 'lucide-react';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';
import { Input } from '@/components/ui/input';
import { useState, useMemo } from 'react';

export default function Discover() {
  // SEO: Set canonical URL and page meta
  useCanonical('/discover');
  usePageMeta({
    title: 'Discover Strategies',
    description: 'Browse and clone public Pine Script and NinjaScript trading strategies shared by the community. Find proven strategies to backtest.',
    keywords: 'public strategies, Pine Script library, trading strategy marketplace, community strategies, strategy sharing'
  });

  const [searchQuery, setSearchQuery] = useState('');
  
  const { data: strategies, isLoading } = trpc.strategy.listPublic.useQuery({
    limit: 50,
    offset: 0,
  });

  const filteredStrategies = useMemo(() => {
    if (!strategies) return [];
    if (!searchQuery.trim()) return strategies;
    
    const query = searchQuery.toLowerCase();
    return strategies.filter(s => 
      s.name.toLowerCase().includes(query) ||
      s.description?.toLowerCase().includes(query) ||
      s.authorName?.toLowerCase().includes(query)
    );
  }, [strategies, searchQuery]);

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
                <h1 className="text-2xl font-bold text-foreground">Discover Strategies</h1>
                <p className="text-sm text-muted-foreground">Browse and clone public Pine Script strategies</p>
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
            <div className="flex items-center gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search strategies..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-64"
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="container py-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : filteredStrategies && filteredStrategies.length > 0 ? (
          <>
            <div className="mb-6 text-sm text-muted-foreground">
              {filteredStrategies.length} public {filteredStrategies.length === 1 ? 'strategy' : 'strategies'} available
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStrategies.map((strategy) => (
                <Link key={strategy.id} href={`/strategy/${strategy.shareId}`}>
                  <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <FileCode className="w-5 h-5 text-primary" />
                          <CardTitle className="text-lg">{strategy.name}</CardTitle>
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
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {strategy.authorName || 'Anonymous'}
                        </span>
                        <span>{new Date(strategy.createdAt).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center gap-4 text-sm">
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <Eye className="w-4 h-4" />
                          {strategy.viewCount || 0} views
                        </span>
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <Download className="w-4 h-4" />
                          {strategy.cloneCount || 0} clones
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </>
        ) : (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>
                {searchQuery ? 'No Matching Strategies' : 'No Public Strategies Yet'}
              </CardTitle>
              <CardDescription>
                {searchQuery 
                  ? 'Try adjusting your search query.'
                  : 'Be the first to share a strategy with the community!'}
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Link href="/strategies">
                <Button>
                  <FileCode className="w-4 h-4 mr-2" />
                  My Strategies
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Risk Disclosure Footer */}
      <RiskDisclosureFooter />
    </div>
  );
}
