import { useState, useMemo } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronLeft, ChevronRight, Search, ArrowUpDown } from 'lucide-react';

interface Trade {
  id: number;
  entryTime: number;
  exitTime: number;
  direction: 'long' | 'short';
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  pnl: number;
  pnlPercent: number;
  commission: number;
  slippage: number;
  holdingPeriod: number;
  exitReason: string;
}

interface TradeTableProps {
  trades: Trade[];
}

type SortField = 'entryTime' | 'pnl' | 'pnlPercent' | 'holdingPeriod';
type SortDirection = 'asc' | 'desc';

export default function TradeTable({ trades }: TradeTableProps) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('entryTime');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [filterDirection, setFilterDirection] = useState<'all' | 'long' | 'short'>('all');
  const [filterResult, setFilterResult] = useState<'all' | 'win' | 'loss'>('all');

  const filteredAndSortedTrades = useMemo(() => {
    let result = [...trades];

    // Filter by direction
    if (filterDirection !== 'all') {
      result = result.filter(t => t.direction === filterDirection);
    }

    // Filter by result
    if (filterResult !== 'all') {
      result = result.filter(t => filterResult === 'win' ? t.pnl > 0 : t.pnl < 0);
    }

    // Sort
    result.sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      const direction = sortDirection === 'asc' ? 1 : -1;
      return aVal > bVal ? direction : -direction;
    });

    return result;
  }, [trades, filterDirection, filterResult, sortField, sortDirection]);

  const paginatedTrades = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredAndSortedTrades.slice(start, start + pageSize);
  }, [filteredAndSortedTrades, page, pageSize]);

  const totalPages = Math.ceil(filteredAndSortedTrades.length / pageSize);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  const formatDuration = (bars: number) => {
    if (bars < 24) return `${bars}h`;
    const days = Math.floor(bars / 24);
    return `${days}d`;
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-4 items-center">
        <Select value={filterDirection} onValueChange={(v: 'all' | 'long' | 'short') => setFilterDirection(v)}>
          <SelectTrigger className="w-[120px]">
            <SelectValue placeholder="Direction" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="long">Long</SelectItem>
            <SelectItem value="short">Short</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filterResult} onValueChange={(v: 'all' | 'win' | 'loss') => setFilterResult(v)}>
          <SelectTrigger className="w-[120px]">
            <SelectValue placeholder="Result" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="win">Winners</SelectItem>
            <SelectItem value="loss">Losers</SelectItem>
          </SelectContent>
        </Select>

        <div className="ml-auto text-sm text-muted-foreground">
          {filteredAndSortedTrades.length} trades
        </div>
      </div>

      {/* Table */}
      <div className="border border-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-[50px]">#</TableHead>
              <TableHead 
                className="cursor-pointer hover:bg-muted"
                onClick={() => handleSort('entryTime')}
              >
                <div className="flex items-center gap-1">
                  Entry Time
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </TableHead>
              <TableHead>Exit Time</TableHead>
              <TableHead>Direction</TableHead>
              <TableHead className="text-right">Entry</TableHead>
              <TableHead className="text-right">Exit</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead 
                className="text-right cursor-pointer hover:bg-muted"
                onClick={() => handleSort('pnl')}
              >
                <div className="flex items-center justify-end gap-1">
                  P&L
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </TableHead>
              <TableHead 
                className="text-right cursor-pointer hover:bg-muted"
                onClick={() => handleSort('pnlPercent')}
              >
                <div className="flex items-center justify-end gap-1">
                  P&L %
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </TableHead>
              <TableHead 
                className="text-right cursor-pointer hover:bg-muted"
                onClick={() => handleSort('holdingPeriod')}
              >
                <div className="flex items-center justify-end gap-1">
                  Duration
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </TableHead>
              <TableHead>Exit Reason</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedTrades.map((trade, index) => (
              <TableRow key={trade.id} className="hover:bg-muted/30">
                <TableCell className="font-mono text-muted-foreground">
                  {(page - 1) * pageSize + index + 1}
                </TableCell>
                <TableCell className="text-sm">{formatDate(trade.entryTime)}</TableCell>
                <TableCell className="text-sm">{formatDate(trade.exitTime)}</TableCell>
                <TableCell>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    trade.direction === 'long' 
                      ? 'bg-green-500/20 text-green-500' 
                      : 'bg-red-500/20 text-red-500'
                  }`}>
                    {(trade.direction || 'unknown').toUpperCase()}
                  </span>
                </TableCell>
                <TableCell className="text-right font-mono">{trade.entryPrice.toFixed(2)}</TableCell>
                <TableCell className="text-right font-mono">{trade.exitPrice.toFixed(2)}</TableCell>
                <TableCell className="text-right font-mono">{trade.quantity}</TableCell>
                <TableCell className={`text-right font-mono font-medium ${
                  trade.pnl >= 0 ? 'text-green-500' : 'text-red-500'
                }`}>
                  {formatCurrency(trade.pnl)}
                </TableCell>
                <TableCell className={`text-right font-mono ${
                  trade.pnlPercent >= 0 ? 'text-green-500' : 'text-red-500'
                }`}>
                  {trade.pnlPercent.toFixed(2)}%
                </TableCell>
                <TableCell className="text-right font-mono text-muted-foreground">
                  {formatDuration(trade.holdingPeriod)}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{trade.exitReason}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Rows per page:</span>
          <Select value={pageSize.toString()} onValueChange={(v) => { setPageSize(Number(v)); setPage(1); }}>
            <SelectTrigger className="w-[70px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="25">25</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
