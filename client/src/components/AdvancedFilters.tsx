import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown, ChevronUp, Filter, X } from 'lucide-react';

export interface AdvancedFiltersState {
  dateFrom: string;
  dateTo: string;
  minRoi: string;
  maxRoi: string;
  minWinRate: string;
  minPnl: string;
  maxPnl: string;
}

export const defaultFilters: AdvancedFiltersState = {
  dateFrom: '',
  dateTo: '',
  minRoi: '',
  maxRoi: '',
  minWinRate: '',
  minPnl: '',
  maxPnl: '',
};

interface AdvancedFiltersProps {
  filters: AdvancedFiltersState;
  onFiltersChange: (filters: AdvancedFiltersState) => void;
  className?: string;
}

export function AdvancedFilters({ filters, onFiltersChange, className = '' }: AdvancedFiltersProps) {
  const [isOpen, setIsOpen] = useState(false);

  const hasActiveFilters = Object.values(filters).some(v => v !== '');

  const handleChange = (key: keyof AdvancedFiltersState, value: string) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const clearFilters = () => {
    onFiltersChange(defaultFilters);
  };

  const activeFilterCount = Object.values(filters).filter(v => v !== '').length;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className={className}>
      <div className="flex items-center gap-2">
        <CollapsibleTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <Filter className="h-4 w-4" />
            Advanced Filters
            {activeFilterCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-xs bg-primary text-primary-foreground rounded-full">
                {activeFilterCount}
              </span>
            )}
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </CollapsibleTrigger>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-muted-foreground">
            <X className="h-3 w-3" />
            Clear
          </Button>
        )}
      </div>

      <CollapsibleContent className="mt-4">
        <div className="p-4 bg-muted/30 rounded-lg border border-border space-y-4">
          {/* Date Range */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="dateFrom" className="text-sm font-medium">From Date</Label>
              <Input
                id="dateFrom"
                type="date"
                value={filters.dateFrom}
                onChange={(e) => handleChange('dateFrom', e.target.value)}
                className="h-9"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dateTo" className="text-sm font-medium">To Date</Label>
              <Input
                id="dateTo"
                type="date"
                value={filters.dateTo}
                onChange={(e) => handleChange('dateTo', e.target.value)}
                className="h-9"
              />
            </div>
          </div>

          {/* ROI Range */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="minRoi" className="text-sm font-medium">Min ROI (%)</Label>
              <Input
                id="minRoi"
                type="number"
                placeholder="e.g., -50"
                value={filters.minRoi}
                onChange={(e) => handleChange('minRoi', e.target.value)}
                className="h-9"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxRoi" className="text-sm font-medium">Max ROI (%)</Label>
              <Input
                id="maxRoi"
                type="number"
                placeholder="e.g., 100"
                value={filters.maxRoi}
                onChange={(e) => handleChange('maxRoi', e.target.value)}
                className="h-9"
              />
            </div>
          </div>

          {/* P&L Range */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="minPnl" className="text-sm font-medium">Min P&L ($)</Label>
              <Input
                id="minPnl"
                type="number"
                placeholder="e.g., -10000"
                value={filters.minPnl}
                onChange={(e) => handleChange('minPnl', e.target.value)}
                className="h-9"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxPnl" className="text-sm font-medium">Max P&L ($)</Label>
              <Input
                id="maxPnl"
                type="number"
                placeholder="e.g., 50000"
                value={filters.maxPnl}
                onChange={(e) => handleChange('maxPnl', e.target.value)}
                className="h-9"
              />
            </div>
          </div>

          {/* Win Rate */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="minWinRate" className="text-sm font-medium">Min Win Rate (%)</Label>
              <Input
                id="minWinRate"
                type="number"
                placeholder="e.g., 50"
                min="0"
                max="100"
                value={filters.minWinRate}
                onChange={(e) => handleChange('minWinRate', e.target.value)}
                className="h-9"
              />
            </div>
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

// Helper function to apply advanced filters to backtests
export function applyAdvancedFilters<T extends { createdAt: Date; metrics: any }>(
  items: T[],
  filters: AdvancedFiltersState
): T[] {
  return items.filter(item => {
    const metrics = item.metrics as any;
    const roi = metrics?.roi || 0;
    const pnl = metrics?.totalPnl || 0;
    const winRate = metrics?.winRate || 0;
    const createdAt = new Date(item.createdAt);

    // Date range filter
    if (filters.dateFrom) {
      const fromDate = new Date(filters.dateFrom);
      if (createdAt < fromDate) return false;
    }
    if (filters.dateTo) {
      const toDate = new Date(filters.dateTo);
      toDate.setHours(23, 59, 59, 999); // Include the entire day
      if (createdAt > toDate) return false;
    }

    // ROI filter
    if (filters.minRoi && roi < parseFloat(filters.minRoi)) return false;
    if (filters.maxRoi && roi > parseFloat(filters.maxRoi)) return false;

    // P&L filter
    if (filters.minPnl && pnl < parseFloat(filters.minPnl)) return false;
    if (filters.maxPnl && pnl > parseFloat(filters.maxPnl)) return false;

    // Win rate filter
    if (filters.minWinRate && winRate < parseFloat(filters.minWinRate)) return false;

    return true;
  });
}

export default AdvancedFilters;
