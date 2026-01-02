import { Link } from 'wouter';
import { trpc } from '@/lib/trpc';
import { useCanonical, usePageMeta } from '@/hooks/useCanonical';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, FileCode, ExternalLink, Home, Eye, Download, User, Search, Code2 } from 'lucide-react';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';
import { Input } from '@/components/ui/input';
import { useState, useMemo } from 'react';
import { SortSelector, useSortPreference, SortOption } from '@/components/SortSelector';
import { LanguageFilter, useLanguageFilter } from '@/components/LanguageFilter';
import { Pagination } from '@/components/Pagination';

export default function Discover() {
  // SEO: Set canonical URL and page meta
  useCanonical('/discover');
  usePageMeta({
    title: 'Discover Strategies',
    description: 'Browse and clone public Pine Script and NinjaScript trading strategies shared by the community. Find proven strategies to backtest.',
    keywords: 'public strategies, Pine Script library, trading strategy marketplace, community strategies, strategy sharing'
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useSortPreference('popular');
  const [languageFilter, setLanguageFilter] = useLanguageFilter('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(12);
  
  const { data: strategies, isLoading } = trpc.strategy.listPublic.useQuery({
    limit: 50,
    offset: 0,
  });

  const filteredAndSortedStrategies = useMemo(() => {
    if (!strategies) return [];
    
    let result = [...strategies];
    
    // Apply language filter
    if (languageFilter !== 'all') {
      result = result.filter(s => {
        if (languageFilter === 'pine') return !s.scriptType || s.scriptType === 'pine';
        return s.scriptType === languageFilter;
      });
    }
    
    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(s => 
        s.name.toLowerCase().includes(query) ||
        s.description?.toLowerCase().includes(query) ||
        s.authorName?.toLowerCase().includes(query)
      );
    }
    
    // Apply sorting
    result.sort((a, b) => {
      switch (sortBy) {
        case 'recent':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'popular':
          return ((b.viewCount || 0) + (b.cloneCount || 0) * 2) - ((a.viewCount || 0) + (a.cloneCount || 0) * 2);
        case 'name':
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });
    
    return result;
  }, [strategies, searchQuery, sortBy, languageFilter]);

  const languageCounts = useMemo(() => {
    if (!strategies) return { all: 0, pine: 0, ninjascript: 0 };
    return {
      all: strategies.length,
      pine: strategies.filter(s => !s.scriptType || s.scriptType === 'pine').length,
      ninjascript: strategies.filter(s => s.scriptType === 'ninjascript').length,
    };
  }, [strategies]);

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
        {/* Filter and Sort Controls */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <LanguageFilter
              value={languageFilter}
              onChange={setLanguageFilter}
              showCounts={languageCounts}
            />
            <SortSelector
              value={sortBy}
              onChange={setSortBy}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {filteredAndSortedStrategies.length} public {filteredAndSortedStrategies.length === 1 ? 'strategy' : 'strategies'}
            {searchQuery && ` matching "${searchQuery}"`}
          </p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : filteredAndSortedStrategies && filteredAndSortedStrategies.length > 0 ? (
          <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAndSortedStrategies
              .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
              .map((strategy) => (
              <Link key={strategy.id} href={`/strategy/${strategy.shareId}`}>
                <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        {(!strategy.scriptType || strategy.scriptType === 'pine') ? (
                          <span title="Pine Script"><FileCode className="w-5 h-5 text-primary" /></span>
                        ) : (
                          <span title="NinjaScript"><Code2 className="w-5 h-5 text-orange-500" /></span>
                        )}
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
          {filteredAndSortedStrategies.length > itemsPerPage && (
            <Pagination
              currentPage={currentPage}
              totalPages={Math.ceil(filteredAndSortedStrategies.length / itemsPerPage)}
              totalItems={filteredAndSortedStrategies.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={(n) => { setItemsPerPage(n); setCurrentPage(1); }}
              className="mt-6"
            />
          )}
          </>
        ) : (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>
                {searchQuery ? 'No Matching Strategies' : 'No Public Strategies Yet'}
              </CardTitle>
              <CardDescription>
                {searchQuery 
                  ? 'Try adjusting your search query or filters.'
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
