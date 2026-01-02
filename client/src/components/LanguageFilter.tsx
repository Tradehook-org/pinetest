import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Code2, FileCode, Layers } from 'lucide-react';

export type LanguageFilterValue = 'all' | 'pine' | 'ninjascript';

interface LanguageFilterProps {
  value: LanguageFilterValue;
  onChange: (value: LanguageFilterValue) => void;
  showCounts?: {
    all: number;
    pine: number;
    ninjascript: number;
  };
  className?: string;
}

const STORAGE_KEY = 'pinetest-language-filter';

export function useLanguageFilter(defaultValue: LanguageFilterValue = 'all') {
  const [filter, setFilter] = useState<LanguageFilterValue>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'all' || stored === 'pine' || stored === 'ninjascript') {
        return stored;
      }
    }
    return defaultValue;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, filter);
  }, [filter]);

  return [filter, setFilter] as const;
}

export function LanguageFilter({ value, onChange, showCounts, className = '' }: LanguageFilterProps) {
  const filters: { value: LanguageFilterValue; label: string; icon: React.ReactNode }[] = [
    { 
      value: 'all', 
      label: 'All Languages', 
      icon: <Layers className="h-4 w-4" />
    },
    { 
      value: 'pine', 
      label: 'Pine Script', 
      icon: <FileCode className="h-4 w-4" />
    },
    { 
      value: 'ninjascript', 
      label: 'NinjaScript', 
      icon: <Code2 className="h-4 w-4" />
    },
  ];

  return (
    <div className={`flex items-center gap-1 p-1 bg-muted/50 rounded-lg ${className}`}>
      {filters.map((filter) => (
        <Button
          key={filter.value}
          variant={value === filter.value ? 'default' : 'ghost'}
          size="sm"
          onClick={() => onChange(filter.value)}
          className={`flex items-center gap-2 ${
            value === filter.value 
              ? 'bg-primary text-primary-foreground' 
              : 'hover:bg-muted'
          }`}
        >
          {filter.icon}
          <span className="hidden sm:inline">{filter.label}</span>
          {showCounts && (
            <span className={`ml-1 text-xs px-1.5 py-0.5 rounded-full ${
              value === filter.value 
                ? 'bg-primary-foreground/20 text-primary-foreground' 
                : 'bg-muted-foreground/20 text-muted-foreground'
            }`}>
              {showCounts[filter.value]}
            </span>
          )}
        </Button>
      ))}
    </div>
  );
}

// Compact version for smaller spaces
export function LanguageFilterCompact({ value, onChange, className = '' }: Omit<LanguageFilterProps, 'showCounts'>) {
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <Button
        variant={value === 'all' ? 'default' : 'outline'}
        size="sm"
        onClick={() => onChange('all')}
        className="h-8 px-3"
      >
        All
      </Button>
      <Button
        variant={value === 'pine' ? 'default' : 'outline'}
        size="sm"
        onClick={() => onChange('pine')}
        className="h-8 px-3"
      >
        <FileCode className="h-3.5 w-3.5 mr-1" />
        Pine
      </Button>
      <Button
        variant={value === 'ninjascript' ? 'default' : 'outline'}
        size="sm"
        onClick={() => onChange('ninjascript')}
        className="h-8 px-3"
      >
        <Code2 className="h-3.5 w-3.5 mr-1" />
        Ninja
      </Button>
    </div>
  );
}

export default LanguageFilter;
