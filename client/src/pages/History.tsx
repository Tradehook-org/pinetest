import { useState, useMemo, useEffect } from 'react';
import { Link } from 'wouter';
import { useCanonical, usePageMeta } from '@/hooks/useCanonical';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { getLoginUrl } from '@/const';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { 
  ArrowLeft, 
  Loader2, 
  TrendingUp, 
  TrendingDown, 
  Calendar, 
  DollarSign, 
  Home, 
  ExternalLink,
  Eye,
  Trash2,
  BarChart3,
  Activity,
  GitCompare,
  X,
  FileCode,
  Code2,
  Search
} from 'lucide-react';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';
import PerformanceMetrics from '@/components/PerformanceMetrics';
import EquityChart from '@/components/EquityChart';
import TradeTable from '@/components/TradeTable';
import MonthlyHeatmap from '@/components/MonthlyHeatmap';
import BacktestComparison from '@/components/BacktestComparison';
import { LanguageFilter, useLanguageFilter } from '@/components/LanguageFilter';
import { HistorySortSelector, useHistorySortPreference } from '@/components/HistorySortSelector';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/Pagination';
import { AdvancedFilters, AdvancedFiltersState, defaultFilters, applyAdvancedFilters } from '@/components/AdvancedFilters';
import { BulkActions, exportToJson, exportToCsv, exportToExcel, exportToPdf } from '@/components/BulkActions';
import { FilterPresets } from '@/components/FilterPresets';
import { DeleteConfirmationDialog } from '@/components/DeleteConfirmationDialog';
import { useUndoDelete } from '@/hooks/useUndoDelete';

export default function History() {
  // SEO: Set canonical URL and page meta
  useCanonical('/history');
  usePageMeta({
    title: 'Backtest History',
    description: 'View and compare your past backtest results. Analyze performance trends, compare strategies, and track your trading system development.',
    keywords: 'backtest history, strategy comparison, trading performance, backtest results, strategy analysis'
  });

  const { user, loading: authLoading } = useAuth();
  const [selectedBacktestId, setSelectedBacktestId] = useState<number | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('results');
  
  // Comparison state
  const [selectedForComparison, setSelectedForComparison] = useState<Set<number>>(new Set());
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  
  // Language filter state
  const [languageFilter, setLanguageFilter] = useLanguageFilter('all');
  const [sortBy, setSortBy] = useHistorySortPreference('date');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [advancedFilters, setAdvancedFilters] = useState<AdvancedFiltersState>(defaultFilters);

  const { data: backtests, isLoading, refetch } = trpc.backtest.list.useQuery(undefined, {
    enabled: !!user,
  });

  const { data: backtestDetail, isLoading: isLoadingDetail } = trpc.backtest.getById.useQuery(
    { id: selectedBacktestId! },
    { enabled: !!selectedBacktestId && isDetailOpen }
  );

  const deleteMutation = trpc.backtest.delete.useMutation({
    onSuccess: () => {
      toast.success('Backtest deleted');
      refetch();
      setIsDetailOpen(false);
      setSelectedBacktestId(null);
      // Remove from comparison selection if deleted
      setSelectedForComparison(prev => {
        const newSet = new Set(prev);
        if (selectedBacktestId) newSet.delete(selectedBacktestId);
        return newSet;
      });
    },
    onError: (error) => {
      toast.error(`Failed to delete: ${error.message}`);
    },
  });

  const formatCurrency = (value: string | number) => {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  const handleViewDetails = (backtestId: number) => {
    setSelectedBacktestId(backtestId);
    setIsDetailOpen(true);
    setActiveTab('results');
  };

  const handleDelete = (backtestId: number) => {
    if (confirm('Are you sure you want to delete this backtest?')) {
      deleteMutation.mutate({ id: backtestId });
    }
  };

  const toggleComparisonSelection = (backtestId: number) => {
    setSelectedForComparison(prev => {
      const newSet = new Set(prev);
      if (newSet.has(backtestId)) {
        newSet.delete(backtestId);
      } else {
        if (newSet.size >= 6) {
          toast.error('Maximum 6 backtests can be compared at once');
          return prev;
        }
        newSet.add(backtestId);
      }
      return newSet;
    });
  };

  const clearSelection = () => {
    setSelectedForComparison(new Set());
  };

  const handleCompare = () => {
    if (selectedForComparison.size < 2) {
      toast.error('Select at least 2 backtests to compare');
      return;
    }
    setIsCompareOpen(true);
  };

  // Get selected backtests for comparison
  const selectedBacktests = useMemo(() => {
    if (!backtests) return [];
    return backtests.filter(bt => selectedForComparison.has(bt.id));
  }, [backtests, selectedForComparison]);

  // Get current filtered backtest IDs for Select All
  const getFilteredBacktestIds = () => {
    if (!backtests) return [];
    return applyAdvancedFilters(
      backtests.filter(b => {
        if (languageFilter !== 'all') {
          if (languageFilter === 'pine' && b.scriptType && b.scriptType !== 'pine') return false;
          if (languageFilter === 'ninjascript' && b.scriptType !== 'ninjascript') return false;
        }
        if (searchQuery.trim()) {
          const query = searchQuery.toLowerCase();
          const symbolMatch = b.symbol.toLowerCase().includes(query);
          if (!symbolMatch) return false;
        }
        return true;
      }),
      advancedFilters
    ).map(b => b.id);
  };

  const handleSelectAll = () => {
    const filteredIds = getFilteredBacktestIds();
    const allSelected = filteredIds.every(id => selectedForComparison.has(id));
    if (allSelected) {
      setSelectedForComparison(new Set());
    } else {
      // Limit to 6 for comparison
      const idsToSelect = filteredIds.slice(0, 6);
      setSelectedForComparison(new Set(idsToSelect));
      if (filteredIds.length > 6) {
        toast.info('Selected first 6 backtests (maximum for comparison)');
      }
    }
  };

  const isAllSelected = () => {
    const filteredIds = getFilteredBacktestIds();
    const selectableIds = filteredIds.slice(0, 6);
    return selectableIds.length > 0 && selectableIds.every(id => selectedForComparison.has(id));
  };

  const isSomeSelected = () => {
    const filteredIds = getFilteredBacktestIds();
    return filteredIds.some(id => selectedForComparison.has(id)) && !isAllSelected();
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'a' && !e.shiftKey) {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
          handleSelectAll();
        }
      }
      if (e.key === 'Delete' && selectedForComparison.size > 0) {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
          handleBulkDelete();
        }
      }
      if (e.key === 'Escape' && selectedForComparison.size > 0) {
        setSelectedForComparison(new Set());
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedForComparison, backtests, languageFilter, searchQuery, advancedFilters]);

  // Bulk actions state
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  // Undo delete functionality (note: backtests cannot be fully restored, but we show the toast)
  const { trackDeletion } = useUndoDelete({
    itemType: 'backtests',
    onRestore: async () => {
      // Backtests cannot be restored as they require re-running the backtest
      toast.error('Backtests cannot be restored. Please re-run the backtest.');
    },
  });

  const handleBulkDelete = () => {
    if (selectedForComparison.size === 0) return;
    setIsDeleteDialogOpen(true);
  };

  const confirmBulkDelete = async () => {
    if (selectedForComparison.size === 0 || !backtests) return;
    setIsBulkDeleting(true);
    try {
      const ids = Array.from(selectedForComparison);
      // Store deleted items for undo notification
      const deletedItems = backtests
        .filter(b => selectedForComparison.has(b.id))
        .map(b => ({ id: b.id, data: b }));
      
      for (const id of ids) {
        await deleteMutation.mutateAsync({ id });
      }
      
      // Track deletion (undo will show error that backtests can't be restored)
      trackDeletion(deletedItems);
      
      setSelectedForComparison(new Set());
      setIsDeleteDialogOpen(false);
      refetch();
    } catch (error) {
      toast.error('Failed to delete some backtests');
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleBulkExportJson = () => {
    if (!backtests) return;
    const selected = backtests.filter(b => selectedForComparison.has(b.id));
    exportToJson(selected, `backtests-${new Date().toISOString().split('T')[0]}`);
    toast.success(`Exported ${selected.length} backtests as JSON`);
  };

  const handleBulkExportCsv = () => {
    if (!backtests) return;
    const selected = backtests.filter(b => selectedForComparison.has(b.id));
    // Flatten metrics for CSV export
    const flattenedData = selected.map(b => {
      const metrics = b.metrics as any;
      return {
        id: b.id,
        symbol: b.symbol,
        startDate: b.startDate,
        endDate: b.endDate,
        initialCapital: b.initialCapital,
        tradesCount: b.tradesCount,
        createdAt: b.createdAt,
        roi: metrics?.roi,
        totalPnl: metrics?.totalPnl,
        winRate: metrics?.winRate,
        profitFactor: metrics?.profitFactor,
        maxDrawdown: metrics?.maxDrawdown,
      };
    });
    exportToCsv(flattenedData, `backtests-${new Date().toISOString().split('T')[0]}`);
    toast.success(`Exported ${selected.length} backtests as CSV`);
  };

  const handleBulkExportExcel = () => {
    if (!backtests) return;
    const selected = backtests.filter(b => selectedForComparison.has(b.id));
    const flattenedData = selected.map(b => {
      const metrics = b.metrics as any;
      return {
        id: b.id,
        symbol: b.symbol,
        startDate: b.startDate,
        endDate: b.endDate,
        initialCapital: b.initialCapital,
        tradesCount: b.tradesCount,
        createdAt: b.createdAt,
        roi: metrics?.roi,
        totalPnl: metrics?.totalPnl,
        winRate: metrics?.winRate,
        profitFactor: metrics?.profitFactor,
        maxDrawdown: metrics?.maxDrawdown,
      };
    });
    exportToExcel(flattenedData, `backtests-${new Date().toISOString().split('T')[0]}`, 'Backtests');
    toast.success(`Exported ${selected.length} backtests as Excel`);
  };

  const handleBulkExportPdf = () => {
    if (!backtests) return;
    const selected = backtests.filter(b => selectedForComparison.has(b.id));
    const flattenedData = selected.map(b => {
      const metrics = b.metrics as any;
      return {
        symbol: b.symbol,
        period: `${b.startDate} - ${b.endDate}`,
        capital: b.initialCapital,
        trades: b.tradesCount,
        roi: metrics?.roi,
        pnl: metrics?.totalPnl,
        winRate: metrics?.winRate,
        date: b.createdAt,
      };
    });
    exportToPdf(
      flattenedData,
      `backtests-${new Date().toISOString().split('T')[0]}`,
      'Backtest Results Report',
      [
        { key: 'symbol', label: 'Symbol' },
        { key: 'period', label: 'Period' },
        { key: 'capital', label: 'Capital', format: (v: number) => `$${v?.toLocaleString() || 0}` },
        { key: 'trades', label: 'Trades' },
        { key: 'roi', label: 'ROI', format: (v: number) => `${v?.toFixed(2) || 0}%` },
        { key: 'pnl', label: 'P&L', format: (v: number) => `$${v?.toLocaleString() || 0}` },
        { key: 'winRate', label: 'Win Rate', format: (v: number) => `${v?.toFixed(1) || 0}%` },
        { key: 'date', label: 'Date', format: (v: string) => v ? new Date(v).toLocaleDateString() : '' },
      ]
    );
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
              <h1 className="text-2xl font-bold text-foreground">Backtest History</h1>
            </div>
          </div>
        </header>
        <div className="container py-12">
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>Sign In Required</CardTitle>
              <CardDescription>
                Please sign in to view your backtest history.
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

  // Prepare detail data for components
  const detailMetrics = backtestDetail?.metrics as any;
  const detailEquityCurve = backtestDetail?.equityCurve as any[] || [];
  const detailTrades = backtestDetail?.trades?.map((t: any) => ({
    ...t,
    entryTime: new Date(t.entryTime).getTime(),
    exitTime: t.exitTime ? new Date(t.exitTime).getTime() : null,
    entryPrice: parseFloat(t.entryPrice),
    exitPrice: t.exitPrice ? parseFloat(t.exitPrice) : null,
    quantity: parseFloat(t.quantity),
    pnl: t.pnl ? parseFloat(t.pnl) : 0,
    pnlPercent: t.pnlPercent ? parseFloat(t.pnlPercent) : 0,
    direction: t.side,
  })) || [];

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
                <h1 className="text-2xl font-bold text-foreground">Backtest History</h1>
                <p className="text-sm text-muted-foreground">View your past backtest results</p>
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
            
            {/* Comparison Controls */}
            {selectedForComparison.size > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  {selectedForComparison.size} selected
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearSelection}
                >
                  <X className="w-4 h-4 mr-1" />
                  Clear
                </Button>
                <Button
                  size="sm"
                  onClick={handleCompare}
                  disabled={selectedForComparison.size < 2}
                >
                  <GitCompare className="w-4 h-4 mr-2" />
                  Compare ({selectedForComparison.size})
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="container py-6">
        {/* Filter and Sort Controls */}
        <div className="flex flex-col gap-4 mb-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <LanguageFilter
                value={languageFilter}
                onChange={setLanguageFilter}
                showCounts={backtests ? {
                  all: backtests.length,
                  pine: backtests.filter(b => !b.scriptType || b.scriptType === 'pine').length,
                  ninjascript: backtests.filter(b => b.scriptType === 'ninjascript').length,
                } : undefined}
              />
              <HistorySortSelector
                value={sortBy}
                onChange={setSortBy}
              />
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by symbol or strategy..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-64"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <AdvancedFilters
              filters={advancedFilters}
              onFiltersChange={setAdvancedFilters}
            />
            <FilterPresets
              currentFilters={advancedFilters}
              onApplyPreset={setAdvancedFilters}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {backtests ? (
              languageFilter === 'all' 
                ? `${backtests.length} backtests`
                : `${backtests.filter(b => 
                    languageFilter === 'pine' 
                      ? (!b.scriptType || b.scriptType === 'pine')
                      : b.scriptType === languageFilter
                  ).length} ${languageFilter === 'pine' ? 'Pine Script' : 'NinjaScript'} backtests`
            ) : ''}
            {searchQuery && ` matching "${searchQuery}"`}
          </p>
        </div>

        {/* Bulk Actions Bar */}
        {selectedForComparison.size > 0 && (
          <div className="mb-4">
            <BulkActions
              selectedCount={selectedForComparison.size}
              onDelete={handleBulkDelete}
              onExportJson={handleBulkExportJson}
              onExportCsv={handleBulkExportCsv}
              onExportExcel={handleBulkExportExcel}
              onExportPdf={handleBulkExportPdf}
              onClearSelection={() => setSelectedForComparison(new Set())}
              isDeleting={isBulkDeleting}
              itemType="backtests"
            />
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : backtests && backtests.length > 0 ? (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Your Backtests</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Select backtests to compare performance side-by-side
                </p>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={isAllSelected()}
                            onCheckedChange={handleSelectAll}
                            aria-label="Select all backtests"
                            className="data-[state=indeterminate]:bg-primary data-[state=indeterminate]:border-primary"
                            {...(isSomeSelected() ? { 'data-state': 'indeterminate' } : {})}
                          />
                        </div>
                      </TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Symbol</TableHead>
                      <TableHead>Period</TableHead>
                      <TableHead className="text-right">Capital</TableHead>
                      <TableHead className="text-right">P&L</TableHead>
                      <TableHead className="text-right">ROI</TableHead>
                      <TableHead className="text-right">Trades</TableHead>
                      <TableHead className="text-right">Win Rate</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(() => {
                      const filteredBacktests = applyAdvancedFilters(
                        backtests.filter(b => {
                          // Language filter
                          if (languageFilter !== 'all') {
                            if (languageFilter === 'pine' && b.scriptType && b.scriptType !== 'pine') return false;
                            if (languageFilter === 'ninjascript' && b.scriptType !== 'ninjascript') return false;
                          }
                          // Search filter
                          if (searchQuery.trim()) {
                            const query = searchQuery.toLowerCase();
                            const symbolMatch = b.symbol.toLowerCase().includes(query);
                            if (!symbolMatch) return false;
                          }
                          return true;
                        }),
                        advancedFilters
                      )
                        .sort((a, b) => {
                          const metricsA = a.metrics as any;
                          const metricsB = b.metrics as any;
                          switch (sortBy) {
                            case 'date':
                              return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
                            case 'roi':
                              return (metricsB?.roi || 0) - (metricsA?.roi || 0);
                            case 'pnl':
                              return (metricsB?.totalPnl || 0) - (metricsA?.totalPnl || 0);
                            case 'strategy':
                              return b.symbol.localeCompare(a.symbol);
                            default:
                              return 0;
                          }
                        });
                      const paginatedBacktests = filteredBacktests.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
                      return paginatedBacktests.map((backtest) => {
                      const metrics = backtest.metrics as any;
                      const pnl = metrics?.totalPnl || 0;
                      const roi = metrics?.roi || 0;
                      const winRate = metrics?.winRate || 0;
                      const totalTrades = backtest.tradesCount || metrics?.totalTrades || 0;
                      const isSelected = selectedForComparison.has(backtest.id);
                      
                      return (
                        <TableRow 
                          key={backtest.id} 
                          className={`hover:bg-muted/50 ${isSelected ? 'bg-primary/10' : ''}`}
                        >
                          <TableCell>
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => toggleComparisonSelection(backtest.id)}
                              aria-label={`Select backtest ${backtest.id} for comparison`}
                            />
                          </TableCell>
                          <TableCell className="font-medium">
                            {new Date(backtest.createdAt).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            <span className="px-2 py-1 bg-muted rounded text-sm font-mono">
                              {backtest.symbol}
                            </span>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {new Date(backtest.startDate).toLocaleDateString()} - {new Date(backtest.endDate).toLocaleDateString()}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {formatCurrency(backtest.initialCapital)}
                          </TableCell>
                          <TableCell className={`text-right font-mono font-medium ${pnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {formatCurrency(pnl)}
                          </TableCell>
                          <TableCell className={`text-right font-mono ${roi >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {roi.toFixed(2)}%
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {totalTrades}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {winRate.toFixed(1)}%
                          </TableCell>
                          <TableCell>
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              backtest.status === 'completed' 
                                ? 'bg-green-500/20 text-green-500' 
                                : backtest.status === 'failed'
                                ? 'bg-red-500/20 text-red-500'
                                : 'bg-yellow-500/20 text-yellow-500'
                            }`}>
                              {backtest.status}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => handleViewDetails(backtest.id)}
                                title="View details"
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive"
                                onClick={() => handleDelete(backtest.id)}
                                title="Delete"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    });
                    })()}
                  </TableBody>
                </Table>
              </div>
              {(() => {
                const filteredBacktests = applyAdvancedFilters(
                  backtests.filter(b => {
                    if (languageFilter !== 'all') {
                      if (languageFilter === 'pine' && b.scriptType && b.scriptType !== 'pine') return false;
                      if (languageFilter === 'ninjascript' && b.scriptType !== 'ninjascript') return false;
                    }
                    if (searchQuery.trim()) {
                      const query = searchQuery.toLowerCase();
                      const symbolMatch = b.symbol.toLowerCase().includes(query);
                      if (!symbolMatch) return false;
                    }
                    return true;
                  }),
                  advancedFilters
                );
                return filteredBacktests.length > itemsPerPage && (
                  <Pagination
                    currentPage={currentPage}
                    totalPages={Math.ceil(filteredBacktests.length / itemsPerPage)}
                    totalItems={filteredBacktests.length}
                    itemsPerPage={itemsPerPage}
                    onPageChange={setCurrentPage}
                    onItemsPerPageChange={(n) => { setItemsPerPage(n); setCurrentPage(1); }}
                    className="mt-4"
                  />
                );
              })()}
            </CardContent>
          </Card>
        ) : (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>No Backtests Yet</CardTitle>
              <CardDescription>
                Run your first backtest to see results here.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Link href="/backtest">
                <Button>
                  <TrendingUp className="w-4 h-4 mr-2" />
                  Run Backtest
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Detail Modal */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Backtest Details
              {backtestDetail && (
                <span className="text-muted-foreground font-normal text-sm ml-2">
                  {backtestDetail.symbol} | {new Date(backtestDetail.createdAt).toLocaleDateString()}
                </span>
              )}
            </DialogTitle>
            <DialogDescription>
              View detailed performance metrics, equity curve, and trade history.
            </DialogDescription>
          </DialogHeader>

          {isLoadingDetail ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : backtestDetail && detailMetrics ? (
            <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="results">Results</TabsTrigger>
                <TabsTrigger value="equity">Equity Curve</TabsTrigger>
                <TabsTrigger value="trades">Trades</TabsTrigger>
                <TabsTrigger value="monthly">Monthly</TabsTrigger>
              </TabsList>
              
              <TabsContent value="results" className="mt-4">
                <PerformanceMetrics metrics={detailMetrics} />
              </TabsContent>
              
              <TabsContent value="equity" className="mt-4">
                {detailEquityCurve.length > 0 ? (
                  <EquityChart 
                    equityCurve={detailEquityCurve} 
                    initialCapital={parseFloat(String(backtestDetail.initialCapital))}
                  />
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Activity className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>Equity curve data not available for this backtest.</p>
                  </div>
                )}
              </TabsContent>
              
              <TabsContent value="trades" className="mt-4">
                {detailTrades.length > 0 ? (
                  <TradeTable trades={detailTrades} />
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Activity className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No trade data available for this backtest.</p>
                  </div>
                )}
              </TabsContent>
              
              <TabsContent value="monthly" className="mt-4">
                {detailMetrics.monthlyReturns ? (
                  <MonthlyHeatmap monthlyReturns={detailMetrics.monthlyReturns} />
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>Monthly returns data not available for this backtest.</p>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <p>Failed to load backtest details.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Comparison Modal */}
      <Dialog open={isCompareOpen} onOpenChange={setIsCompareOpen}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GitCompare className="w-5 h-5" />
              Compare Backtests
              <span className="text-muted-foreground font-normal text-sm ml-2">
                {selectedForComparison.size} backtests selected
              </span>
            </DialogTitle>
            <DialogDescription>
              Compare performance metrics, returns, and risk measures side-by-side.
            </DialogDescription>
          </DialogHeader>

          {selectedBacktests.length > 0 && (
            <BacktestComparison backtests={selectedBacktests} />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmationDialog
        isOpen={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        onConfirm={confirmBulkDelete}
        itemCount={selectedForComparison.size}
        itemType="backtests"
        isDeleting={isBulkDeleting}
      />

      {/* Risk Disclosure Footer */}
      <RiskDisclosureFooter />
    </div>
  );
}
