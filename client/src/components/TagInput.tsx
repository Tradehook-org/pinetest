import { useState, KeyboardEvent } from 'react';
import { X, Plus, Tag } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface TagInputProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  maxTags?: number;
  suggestedTags?: string[];
}

const POPULAR_TAGS = [
  'Trend Following',
  'Mean Reversion',
  'Momentum',
  'Scalping',
  'Swing Trading',
  'Day Trading',
  'Breakout',
  'RSI',
  'MACD',
  'Moving Average',
  'Bollinger Bands',
  'Volume',
  'Futures',
  'Stocks',
  'Crypto',
];

export function TagInput({ 
  tags, 
  onChange, 
  placeholder = 'Add tag...', 
  maxTags = 10,
  suggestedTags = POPULAR_TAGS 
}: TagInputProps) {
  const [inputValue, setInputValue] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const addTag = (tag: string) => {
    const trimmedTag = tag.trim().toLowerCase();
    if (trimmedTag && !tags.includes(trimmedTag) && tags.length < maxTags) {
      onChange([...tags, trimmedTag]);
      setInputValue('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    onChange(tags.filter(tag => tag !== tagToRemove));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && inputValue) {
      e.preventDefault();
      addTag(inputValue);
    } else if (e.key === 'Backspace' && !inputValue && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  };

  const filteredSuggestions = suggestedTags.filter(
    tag => !tags.includes(tag.toLowerCase()) && 
           tag.toLowerCase().includes(inputValue.toLowerCase())
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {tags.map(tag => (
          <Badge 
            key={tag} 
            variant="secondary" 
            className="gap-1 pr-1"
          >
            <Tag className="w-3 h-3" />
            {tag}
            <button
              onClick={() => removeTag(tag)}
              className="ml-1 hover:bg-destructive/20 rounded-full p-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          </Badge>
        ))}
        {tags.length < maxTags && (
          <div className="relative">
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              placeholder={placeholder}
              className="h-7 w-32 text-xs"
            />
            {showSuggestions && filteredSuggestions.length > 0 && (
              <div className="absolute top-full left-0 mt-1 w-48 bg-popover border rounded-md shadow-lg z-50 max-h-48 overflow-y-auto">
                {filteredSuggestions.slice(0, 8).map(suggestion => (
                  <button
                    key={suggestion}
                    onClick={() => addTag(suggestion)}
                    className="w-full px-3 py-1.5 text-left text-sm hover:bg-accent flex items-center gap-2"
                  >
                    <Plus className="w-3 h-3" />
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {tags.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Click to add tags or type and press Enter
        </p>
      )}
    </div>
  );
}

interface TagDisplayProps {
  tags: string[];
  onTagClick?: (tag: string) => void;
  maxVisible?: number;
}

export function TagDisplay({ tags, onTagClick, maxVisible = 3 }: TagDisplayProps) {
  if (!tags || tags.length === 0) return null;

  const visibleTags = tags.slice(0, maxVisible);
  const remainingCount = tags.length - maxVisible;

  return (
    <div className="flex flex-wrap gap-1">
      {visibleTags.map(tag => (
        <Badge 
          key={tag} 
          variant="outline" 
          className="text-xs cursor-pointer hover:bg-accent"
          onClick={() => onTagClick?.(tag)}
        >
          {tag}
        </Badge>
      ))}
      {remainingCount > 0 && (
        <Badge variant="outline" className="text-xs">
          +{remainingCount}
        </Badge>
      )}
    </div>
  );
}

interface TagFilterProps {
  selectedTags: string[];
  availableTags: string[];
  onChange: (tags: string[]) => void;
}

export function TagFilter({ selectedTags, availableTags, onChange }: TagFilterProps) {
  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      onChange(selectedTags.filter(t => t !== tag));
    } else {
      onChange([...selectedTags, tag]);
    }
  };

  if (availableTags.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1">
      {availableTags.map(tag => (
        <Badge 
          key={tag} 
          variant={selectedTags.includes(tag) ? "default" : "outline"}
          className="text-xs cursor-pointer"
          onClick={() => toggleTag(tag)}
        >
          {tag}
        </Badge>
      ))}
      {selectedTags.length > 0 && (
        <Button 
          variant="ghost" 
          size="sm" 
          className="h-5 text-xs px-2"
          onClick={() => onChange([])}
        >
          Clear
        </Button>
      )}
    </div>
  );
}
