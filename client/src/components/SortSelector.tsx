import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ArrowDownAZ, Clock, TrendingUp } from 'lucide-react';

export type SortOption = 'recent' | 'popular' | 'name';

interface SortSelectorProps {
  value: SortOption;
  onChange: (value: SortOption) => void;
  className?: string;
}

const STORAGE_KEY = 'pinetest-sort-preference';

export function useSortPreference(defaultValue: SortOption = 'recent') {
  const [sort, setSort] = useState<SortOption>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'recent' || stored === 'popular' || stored === 'name') {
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

export function SortSelector({ value, onChange, className = '' }: SortSelectorProps) {
  const options: { value: SortOption; label: string; icon: React.ReactNode }[] = [
    { 
      value: 'recent', 
      label: 'Most Recent', 
      icon: <Clock className="h-4 w-4" />
    },
    { 
      value: 'popular', 
      label: 'Most Popular', 
      icon: <TrendingUp className="h-4 w-4" />
    },
    { 
      value: 'name', 
      label: 'Name', 
      icon: <ArrowDownAZ className="h-4 w-4" />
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

// Compact dropdown version for smaller spaces
export function SortSelectorCompact({ value, onChange, className = '' }: SortSelectorProps) {
  const labels: Record<SortOption, string> = {
    recent: 'Recent',
    popular: 'Popular',
    name: 'Name',
  };

  const icons: Record<SortOption, React.ReactNode> = {
    recent: <Clock className="h-3.5 w-3.5" />,
    popular: <TrendingUp className="h-3.5 w-3.5" />,
    name: <ArrowDownAZ className="h-3.5 w-3.5" />,
  };

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <span className="text-xs text-muted-foreground mr-1">Sort:</span>
      {(['recent', 'popular', 'name'] as SortOption[]).map((option) => (
        <Button
          key={option}
          variant={value === option ? 'default' : 'outline'}
          size="sm"
          onClick={() => onChange(option)}
          className="h-8 px-3"
        >
          {icons[option]}
          <span className="ml-1">{labels[option]}</span>
        </Button>
      ))}
    </div>
  );
}

export default SortSelector;
