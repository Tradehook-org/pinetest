import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Bookmark, ChevronDown, Plus, Trash2, Star } from 'lucide-react';
import { AdvancedFiltersState, defaultFilters } from './AdvancedFilters';

interface FilterPreset {
  id: string;
  name: string;
  filters: AdvancedFiltersState;
  isBuiltIn?: boolean;
}

const STORAGE_KEY = 'pinetest-filter-presets';

// Built-in presets
const builtInPresets: FilterPreset[] = [
  {
    id: 'profitable',
    name: 'Profitable trades only',
    filters: { ...defaultFilters, minRoi: '0' },
    isBuiltIn: true,
  },
  {
    id: 'last-30-days',
    name: 'Last 30 days',
    filters: {
      ...defaultFilters,
      dateFrom: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    },
    isBuiltIn: true,
  },
  {
    id: 'last-7-days',
    name: 'Last 7 days',
    filters: {
      ...defaultFilters,
      dateFrom: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    },
    isBuiltIn: true,
  },
  {
    id: 'high-performers',
    name: 'High performers',
    filters: { ...defaultFilters, minRoi: '10', minWinRate: '50' },
    isBuiltIn: true,
  },
  {
    id: 'big-winners',
    name: 'Big winners (ROI > 25%)',
    filters: { ...defaultFilters, minRoi: '25' },
    isBuiltIn: true,
  },
  {
    id: 'losses-only',
    name: 'Losses only',
    filters: { ...defaultFilters, maxRoi: '0' },
    isBuiltIn: true,
  },
];

interface FilterPresetsProps {
  currentFilters: AdvancedFiltersState;
  onApplyPreset: (filters: AdvancedFiltersState) => void;
}

export function FilterPresets({ currentFilters, onApplyPreset }: FilterPresetsProps) {
  const [customPresets, setCustomPresets] = useState<FilterPreset[]>([]);
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');

  // Load custom presets from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setCustomPresets(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to load filter presets:', e);
      }
    }
  }, []);

  // Save custom presets to localStorage
  const saveCustomPresets = (presets: FilterPreset[]) => {
    setCustomPresets(presets);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
  };

  const handleSavePreset = () => {
    if (!newPresetName.trim()) {
      toast.error('Please enter a preset name');
      return;
    }

    const newPreset: FilterPreset = {
      id: `custom-${Date.now()}`,
      name: newPresetName.trim(),
      filters: { ...currentFilters },
    };

    saveCustomPresets([...customPresets, newPreset]);
    toast.success(`Saved preset "${newPresetName}"`);
    setNewPresetName('');
    setIsSaveDialogOpen(false);
  };

  const handleDeletePreset = (presetId: string) => {
    const updated = customPresets.filter(p => p.id !== presetId);
    saveCustomPresets(updated);
    toast.success('Preset deleted');
  };

  const handleApplyPreset = (preset: FilterPreset) => {
    onApplyPreset(preset.filters);
    toast.success(`Applied "${preset.name}" filter`);
  };

  const handleClearFilters = () => {
    onApplyPreset(defaultFilters);
    toast.success('Filters cleared');
  };

  const allPresets = [...builtInPresets, ...customPresets];

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <Bookmark className="h-4 w-4" />
            Presets
            <ChevronDown className="h-3 w-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {/* Built-in presets */}
          {builtInPresets.map(preset => (
            <DropdownMenuItem
              key={preset.id}
              onClick={() => handleApplyPreset(preset)}
              className="gap-2"
            >
              <Star className="h-4 w-4 text-yellow-500" />
              {preset.name}
            </DropdownMenuItem>
          ))}

          {/* Custom presets */}
          {customPresets.length > 0 && (
            <>
              <DropdownMenuSeparator />
              {customPresets.map(preset => (
                <DropdownMenuItem
                  key={preset.id}
                  className="gap-2 justify-between group"
                >
                  <span
                    onClick={() => handleApplyPreset(preset)}
                    className="flex-1 cursor-pointer"
                  >
                    {preset.name}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 opacity-0 group-hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeletePreset(preset.id);
                    }}
                  >
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </DropdownMenuItem>
              ))}
            </>
          )}

          <DropdownMenuSeparator />

          {/* Save current as preset */}
          <DropdownMenuItem
            onClick={() => setIsSaveDialogOpen(true)}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            Save current filters...
          </DropdownMenuItem>

          {/* Clear filters */}
          <DropdownMenuItem
            onClick={handleClearFilters}
            className="gap-2 text-muted-foreground"
          >
            Clear all filters
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Save Preset Dialog */}
      <Dialog open={isSaveDialogOpen} onOpenChange={setIsSaveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Filter Preset</DialogTitle>
            <DialogDescription>
              Save your current filter settings as a preset for quick access later.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="preset-name">Preset Name</Label>
              <Input
                id="preset-name"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                placeholder="e.g., My winning trades"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSavePreset();
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSaveDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSavePreset}>Save Preset</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default FilterPresets;
