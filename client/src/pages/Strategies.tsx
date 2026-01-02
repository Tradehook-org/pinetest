import { useState, useEffect, useMemo } from 'react';
import { Link } from 'wouter';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, rectSortingStrategy } from '@dnd-kit/sortable';
import { useCanonical, usePageMeta } from '@/hooks/useCanonical';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { getLoginUrl } from '@/const';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Plus, Edit, Trash2, Play, Code, ArrowLeft, Loader2, FileCode, ExternalLink, Home, Share2, Link2, Eye, Copy, Globe, Lock, Users, Code2, Search, GripVertical, Tag } from 'lucide-react';
import { RiskDisclosureFooter } from '@/components/RiskDisclosureFooter';
import { LanguageFilter, useLanguageFilter, LanguageFilterValue } from '@/components/LanguageFilter';
import { SortSelector, useSortPreference, SortOption } from '@/components/SortSelector';
import { Pagination, usePagination } from '@/components/Pagination';
import { BulkActions, exportToJson, exportToCsv, exportToExcel, exportToPdf } from '@/components/BulkActions';
import { Checkbox } from '@/components/ui/checkbox';
import { DeleteConfirmationDialog } from '@/components/DeleteConfirmationDialog';
import { useUndoDelete } from '@/hooks/useUndoDelete';
import { DraggableStrategyCard } from '@/components/DraggableStrategyCard';
import { TagDisplay, TagFilter } from '@/components/TagInput';

export default function Strategies() {
  // SEO: Set canonical URL and page meta
  useCanonical('/strategies');
  usePageMeta({
    title: 'My Strategies',
    description: 'Manage your saved Pine Script and NinjaScript trading strategies. Create, edit, share, and organize your algorithmic trading strategies.',
    keywords: 'trading strategies, Pine Script library, NinjaScript strategies, strategy management, algorithmic trading'
  });

  const { user, loading: authLoading } = useAuth();
  const [newStrategyName, setNewStrategyName] = useState('');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [shareDialogStrategy, setShareDialogStrategy] = useState<{id: number, name: string, isPublic: number, shareId?: string | null} | null>(null);
  const [languageFilter, setLanguageFilter] = useLanguageFilter('all');
  const [sortBy, setSortBy] = useSortPreference('recent');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(12);
  const [selectedStrategies, setSelectedStrategies] = useState<Set<number>>(new Set());
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [orderedStrategies, setOrderedStrategies] = useState<number[]>([]);

  // Drag-and-drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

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

  const shareMutation = trpc.strategy.share.useMutation({
    onSuccess: (data) => {
      toast.success('Strategy is now public!');
      refetch();
      if (shareDialogStrategy) {
        setShareDialogStrategy({
          ...shareDialogStrategy,
          isPublic: 1,
          shareId: data.shareId,
        });
      }
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const unshareMutation = trpc.strategy.unshare.useMutation({
    onSuccess: () => {
      toast.success('Strategy is now private');
      refetch();
      if (shareDialogStrategy) {
        setShareDialogStrategy({
          ...shareDialogStrategy,
          isPublic: 0,
        });
      }
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const reorderMutation = trpc.strategy.reorder.useMutation({
    onSuccess: () => {
      toast.success('Order saved');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const updateTagsMutation = trpc.strategy.updateTags.useMutation({
    onSuccess: () => {
      refetch();
    },
  });

  // Get all unique tags from strategies
  const allTags = useMemo(() => {
    if (!strategies) return [];
    const tagSet = new Set<string>();
    strategies.forEach(s => {
      (s.tags || []).forEach(tag => tagSet.add(tag));
    });
    return Array.from(tagSet).sort();
  }, [strategies]);

  // Handle drag end for reordering
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !strategies) return;

    const oldIndex = strategies.findIndex(s => s.id === active.id);
    const newIndex = strategies.findIndex(s => s.id === over.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      const newOrder = arrayMove(strategies.map(s => s.id), oldIndex, newIndex);
      setOrderedStrategies(newOrder);
      reorderMutation.mutate({ orderedIds: newOrder });
    }
  };

  // Bulk actions state
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  // Undo delete functionality
  const { trackDeletion } = useUndoDelete({
    itemType: 'strategies',
    onRestore: async (items) => {
      // Re-create the strategies
      for (const item of items) {
        await saveMutation.mutateAsync({
          name: item.data.name,
          code: item.data.code,
          description: item.data.description || undefined,
        });
      }
      refetch();
    },
  });

  const toggleStrategySelection = (id: number) => {
    setSelectedStrategies(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Get current filtered strategies for Select All
  const getFilteredStrategyIds = () => {
    if (!strategies) return [];
    return strategies
      .filter(s => {
        if (languageFilter !== 'all') {
          if (languageFilter === 'pine' && s.scriptType && s.scriptType !== 'pine') return false;
          if (languageFilter === 'ninjascript' && s.scriptType !== 'ninjascript') return false;
        }
        if (searchQuery.trim()) {
          const query = searchQuery.toLowerCase();
          const nameMatch = s.name.toLowerCase().includes(query);
          const descMatch = s.description?.toLowerCase().includes(query);
          if (!nameMatch && !descMatch) return false;
        }
        // Tag filter
        if (selectedTags.length > 0) {
          const strategyTags = s.tags || [];
          if (!selectedTags.some(tag => strategyTags.includes(tag))) return false;
        }
        return true;
      })
      .map(s => s.id);
  };

  const handleSelectAll = () => {
    const filteredIds = getFilteredStrategyIds();
    const allSelected = filteredIds.every(id => selectedStrategies.has(id));
    if (allSelected) {
      // Deselect all
      setSelectedStrategies(new Set());
    } else {
      // Select all filtered
      setSelectedStrategies(new Set(filteredIds));
    }
  };

  const isAllSelected = () => {
    const filteredIds = getFilteredStrategyIds();
    return filteredIds.length > 0 && filteredIds.every(id => selectedStrategies.has(id));
  };

  const isSomeSelected = () => {
    const filteredIds = getFilteredStrategyIds();
    return filteredIds.some(id => selectedStrategies.has(id)) && !isAllSelected();
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+A or Cmd+A to select all
      if ((e.ctrlKey || e.metaKey) && e.key === 'a' && !e.shiftKey) {
        // Only if not in an input field
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
          handleSelectAll();
        }
      }
      // Delete key for bulk delete
      if (e.key === 'Delete' && selectedStrategies.size > 0) {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
          handleBulkDelete();
        }
      }
      // Escape to clear selection
      if (e.key === 'Escape' && selectedStrategies.size > 0) {
        setSelectedStrategies(new Set());
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedStrategies, strategies, languageFilter, searchQuery]);

  const handleBulkDelete = () => {
    if (selectedStrategies.size === 0) return;
    setIsDeleteDialogOpen(true);
  };

  const confirmBulkDelete = async () => {
    if (selectedStrategies.size === 0 || !strategies) return;
    setIsBulkDeleting(true);
    try {
      const ids = Array.from(selectedStrategies);
      // Store deleted items for undo
      const deletedItems = strategies
        .filter(s => selectedStrategies.has(s.id))
        .map(s => ({ id: s.id, data: s }));
      
      for (const id of ids) {
        await deleteMutation.mutateAsync({ id });
      }
      
      // Track deletion for undo
      trackDeletion(deletedItems);
      
      setSelectedStrategies(new Set());
      setIsDeleteDialogOpen(false);
      refetch();
    } catch (error) {
      toast.error('Failed to delete some strategies');
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleBulkExportJson = () => {
    if (!strategies) return;
    const selected = strategies.filter(s => selectedStrategies.has(s.id));
    exportToJson(selected, `strategies-${new Date().toISOString().split('T')[0]}`);
    toast.success(`Exported ${selected.length} strategies as JSON`);
  };

  const handleBulkExportCsv = () => {
    if (!strategies) return;
    const selected = strategies.filter(s => selectedStrategies.has(s.id));
    exportToCsv(selected, `strategies-${new Date().toISOString().split('T')[0]}`);
    toast.success(`Exported ${selected.length} strategies as CSV`);
  };

  const handleBulkExportExcel = () => {
    if (!strategies) return;
    const selected = strategies.filter(s => selectedStrategies.has(s.id));
    exportToExcel(selected, `strategies-${new Date().toISOString().split('T')[0]}`, 'Strategies');
    toast.success(`Exported ${selected.length} strategies as Excel`);
  };

  const handleBulkExportPdf = () => {
    if (!strategies) return;
    const selected = strategies.filter(s => selectedStrategies.has(s.id));
    exportToPdf(
      selected,
      `strategies-${new Date().toISOString().split('T')[0]}`,
      'Trading Strategies Report',
      [
        { key: 'name', label: 'Name' },
        { key: 'description', label: 'Description' },
        { key: 'scriptType', label: 'Type', format: (v) => v === 'ninjascript' ? 'NinjaScript' : 'Pine Script' },
        { key: 'viewCount', label: 'Views' },
        { key: 'updatedAt', label: 'Last Updated', format: (v) => v ? new Date(v).toLocaleDateString() : '' },
      ]
    );
  };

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

  const handleShare = (strategy: {id: number, name: string, isPublic: number, shareId?: string | null}) => {
    setShareDialogStrategy(strategy);
  };

  const handleToggleShare = () => {
    if (!shareDialogStrategy) return;
    
    if (shareDialogStrategy.isPublic) {
      unshareMutation.mutate({ id: shareDialogStrategy.id });
    } else {
      shareMutation.mutate({ id: shareDialogStrategy.id });
    }
  };

  const copyShareLink = () => {
    if (!shareDialogStrategy?.shareId) return;
    const shareUrl = `${window.location.origin}/strategy/${shareDialogStrategy.shareId}`;
    navigator.clipboard.writeText(shareUrl);
    toast.success('Share link copied to clipboard!');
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
                <Link href="/discover">
                  <span className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 cursor-pointer">
                    <Users className="w-3 h-3" />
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
        {/* Filter and Sort Controls */}
        <div className="flex flex-col gap-4 mb-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <LanguageFilter
                value={languageFilter}
                onChange={setLanguageFilter}
                showCounts={strategies ? {
                  all: strategies.length,
                  pine: strategies.filter(s => !s.scriptType || s.scriptType === 'pine').length,
                  ninjascript: strategies.filter(s => s.scriptType === 'ninjascript').length,
                } : undefined}
              />
              <SortSelector
                value={sortBy}
                onChange={setSortBy}
              />
            </div>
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
          {/* Tag Filter */}
          {allTags.length > 0 && (
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-muted-foreground" />
              <TagFilter
                selectedTags={selectedTags}
                availableTags={allTags}
                onChange={setSelectedTags}
              />
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            {strategies ? (
              languageFilter === 'all' 
                ? `${strategies.length} strategies`
                : `${strategies.filter(s => 
                    languageFilter === 'pine' 
                      ? (!s.scriptType || s.scriptType === 'pine')
                      : s.scriptType === languageFilter
                  ).length} ${languageFilter === 'pine' ? 'Pine Script' : 'NinjaScript'} strategies`
            ) : ''}
            {searchQuery && ` matching "${searchQuery}"`}
          </p>
        </div>

        {/* Bulk Actions Bar */}
        {selectedStrategies.size > 0 && (
          <div className="mb-4">
            <BulkActions
              selectedCount={selectedStrategies.size}
              onDelete={handleBulkDelete}
              onExportJson={handleBulkExportJson}
              onExportCsv={handleBulkExportCsv}
              onExportExcel={handleBulkExportExcel}
              onExportPdf={handleBulkExportPdf}
              onClearSelection={() => setSelectedStrategies(new Set())}
              isDeleting={isBulkDeleting}
              itemType="strategies"
            />
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : strategies && strategies.length > 0 ? (
          <>
          {/* Select All Row */}
          <div className="flex items-center gap-3 mb-4 p-2 bg-muted/30 rounded-lg">
            <Checkbox
              checked={isAllSelected()}
              onCheckedChange={handleSelectAll}
              aria-label="Select all strategies"
              className="data-[state=indeterminate]:bg-primary data-[state=indeterminate]:border-primary"
              {...(isSomeSelected() ? { 'data-state': 'indeterminate' } : {})}
            />
            <span className="text-sm text-muted-foreground">
              {isAllSelected() ? 'Deselect all' : 'Select all'}
              <span className="ml-2 text-xs opacity-70">(Ctrl+A)</span>
            </span>
          </div>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={strategies.map(s => s.id)}
              strategy={rectSortingStrategy}
            >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(() => {
              const filteredStrategies = strategies
                .filter(s => {
                  // Language filter
                  if (languageFilter !== 'all') {
                    if (languageFilter === 'pine' && s.scriptType && s.scriptType !== 'pine') return false;
                    if (languageFilter === 'ninjascript' && s.scriptType !== 'ninjascript') return false;
                  }
                  // Search filter
                  if (searchQuery.trim()) {
                    const query = searchQuery.toLowerCase();
                    const nameMatch = s.name.toLowerCase().includes(query);
                    const descMatch = s.description?.toLowerCase().includes(query);
                    if (!nameMatch && !descMatch) return false;
                  }
                  // Tag filter
                  if (selectedTags.length > 0) {
                    const strategyTags = s.tags || [];
                    if (!selectedTags.some(tag => strategyTags.includes(tag))) return false;
                  }
                  return true;
                })
                .sort((a, b) => {
                  switch (sortBy) {
                    case 'recent':
                      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
                    case 'popular':
                      return (b.viewCount || 0) - (a.viewCount || 0);
                    case 'name':
                      return a.name.localeCompare(b.name);
                    default:
                      return 0;
                  }
                });
              const totalPages = Math.ceil(filteredStrategies.length / itemsPerPage);
              const paginatedStrategies = filteredStrategies.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
              return paginatedStrategies.map((strategy) => (
              <Card key={strategy.id} className={`hover:border-primary/50 transition-colors ${selectedStrategies.has(strategy.id) ? 'border-primary bg-primary/5' : ''}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        checked={selectedStrategies.has(strategy.id)}
                        onCheckedChange={() => toggleStrategySelection(strategy.id)}
                        aria-label={`Select ${strategy.name}`}
                      />
                      {(!strategy.scriptType || strategy.scriptType === 'pine') ? (
                        <span title="Pine Script"><FileCode className="w-5 h-5 text-primary" /></span>
                      ) : (
                        <span title="NinjaScript"><Code2 className="w-5 h-5 text-orange-500" /></span>
                      )}
                      <CardTitle className="text-lg">{strategy.name}</CardTitle>
                      {strategy.isPublic === 1 ? (
                        <span title="Public"><Globe className="w-4 h-4 text-green-500" /></span>
                      ) : (
                        <span title="Private"><Lock className="w-4 h-4 text-muted-foreground" /></span>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleShare(strategy)}
                        title="Share"
                      >
                        <Share2 className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                      </Button>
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
                  {/* Tags Display */}
                  {strategy.tags && strategy.tags.length > 0 && (
                    <div className="mt-2">
                      <TagDisplay 
                        tags={strategy.tags} 
                        onTagClick={(tag) => setSelectedTags([tag])}
                        maxVisible={3}
                      />
                    </div>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-sm text-muted-foreground mb-4">
                    <span>Updated: {new Date(strategy.updatedAt).toLocaleDateString()}</span>
                    {strategy.isPublic === 1 && (
                      <span className="flex items-center gap-1 text-xs">
                        <Eye className="w-3 h-3" />
                        {strategy.viewCount || 0} views
                      </span>
                    )}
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
            ));
            })()}
          </div>
            </SortableContext>
          </DndContext>
          {strategies && (() => {
            const filteredStrategies = strategies.filter(s => {
              if (languageFilter !== 'all') {
                if (languageFilter === 'pine' && s.scriptType && s.scriptType !== 'pine') return false;
                if (languageFilter === 'ninjascript' && s.scriptType !== 'ninjascript') return false;
              }
              if (searchQuery.trim()) {
                const query = searchQuery.toLowerCase();
                const nameMatch = s.name.toLowerCase().includes(query);
                const descMatch = s.description?.toLowerCase().includes(query);
                if (!nameMatch && !descMatch) return false;
              }
              return true;
            });
            const totalPages = Math.ceil(filteredStrategies.length / itemsPerPage);
            return filteredStrategies.length > itemsPerPage && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filteredStrategies.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={(n) => { setItemsPerPage(n); setCurrentPage(1); }}
                className="mt-6"
              />
            );
          })()}
          </>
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

      {/* Share Dialog */}
      <Dialog open={!!shareDialogStrategy} onOpenChange={(open) => !open && setShareDialogStrategy(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share Strategy</DialogTitle>
            <DialogDescription>
              {shareDialogStrategy?.isPublic 
                ? 'Your strategy is public. Anyone with the link can view and clone it.'
                : 'Make your strategy public to share it with others.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div className="flex items-center gap-3">
                {shareDialogStrategy?.isPublic ? (
                  <Globe className="w-5 h-5 text-green-500" />
                ) : (
                  <Lock className="w-5 h-5 text-muted-foreground" />
                )}
                <div>
                  <p className="font-medium">{shareDialogStrategy?.isPublic ? 'Public' : 'Private'}</p>
                  <p className="text-sm text-muted-foreground">
                    {shareDialogStrategy?.isPublic 
                      ? 'Anyone can view and clone'
                      : 'Only you can access'}
                  </p>
                </div>
              </div>
              <Button
                variant={shareDialogStrategy?.isPublic ? 'outline' : 'default'}
                onClick={handleToggleShare}
                disabled={shareMutation.isPending || unshareMutation.isPending}
              >
                {(shareMutation.isPending || unshareMutation.isPending) && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                {shareDialogStrategy?.isPublic ? 'Make Private' : 'Make Public'}
              </Button>
            </div>

            {shareDialogStrategy?.isPublic && shareDialogStrategy?.shareId && (
              <div className="space-y-2">
                <Label>Share Link</Label>
                <div className="flex gap-2">
                  <Input
                    readOnly
                    value={`${window.location.origin}/strategy/${shareDialogStrategy.shareId}`}
                    className="font-mono text-sm"
                  />
                  <Button variant="outline" onClick={copyShareLink}>
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShareDialogStrategy(null)}>
              Close
            </Button>
            {shareDialogStrategy?.isPublic && shareDialogStrategy?.shareId && (
              <Link href={`/strategy/${shareDialogStrategy.shareId}`}>
                <Button>
                  <Eye className="w-4 h-4 mr-2" />
                  View Public Page
                </Button>
              </Link>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmationDialog
        isOpen={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        onConfirm={confirmBulkDelete}
        itemCount={selectedStrategies.size}
        itemType="strategies"
        isDeleting={isBulkDeleting}
      />

      {/* Risk Disclosure Footer */}
      <RiskDisclosureFooter />
    </div>
  );
}
