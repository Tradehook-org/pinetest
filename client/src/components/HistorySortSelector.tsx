import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ArrowDownAZ, Calendar, TrendingUp, FileText } from 'lucide-react';

export type HistorySortOption = 'date' | 'roi' | 'strategy' | 'pnl';

interface HistorySortSelectorProps {
  value: HistorySortOption;
  onChange: (value: HistorySortOption) => void;
  className?: string;
}

const STORAGE_KEY = 'pinetest-history-sort-preference';

export function useHistorySortPreference(defaultValue: HistorySortOption = 'date') {
  const [sort, setSort] = useState<HistorySortOption>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'date' || stored === 'roi' || stored === 'strategy' || stored === 'pnl') {
        return stored;
      }
    }
    return defaultValue;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, sort);
  }, [sort]);

  return [sort, setSort] as const;
}

export function HistorySortSelector({ value, onChange, className = '' }: HistorySortSelectorProps) {
  const options: { value: HistorySortOption; label: string; icon: React.ReactNode }[] = [
    { 
      value: 'date', 
      label: 'Date', 
      icon: <Calendar className="h-4 w-4" />
    },
    { 
      value: 'roi', 
      label: 'ROI', 
      icon: <TrendingUp className="h-4 w-4" />
    },
    { 
      value: 'pnl', 
      label: 'P&L', 
      icon: <TrendingUp className="h-4 w-4" />
    },
    { 
      value: 'strategy', 
      label: 'Symbol', 
      icon: <FileText className="h-4 w-4" />
    },
  ];

  return (
    <div className={`flex items-center gap-1 p-1 bg-muted/50 rounded-lg ${className}`}>
      {options.map((option) => (
        <Button
          key={option.value}
          variant={value === option.value ? 'default' : 'ghost'}
          size="sm"
          onClick={() => onChange(option.value)}
          className={`flex items-center gap-2 ${
            value === option.value 
              ? 'bg-primary text-primary-foreground' 
              : 'hover:bg-muted'
          }`}
        >
          {option.icon}
          <span className="hidden sm:inline">{option.label}</span>
        </Button>
      ))}
    </div>
  );
}

export default HistorySortSelector;
