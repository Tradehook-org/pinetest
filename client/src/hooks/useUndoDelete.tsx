import { useState, useCallback, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface UndoableItem {
  id: number;
  data: any;
}

interface UseUndoDeleteOptions {
  timeout?: number; // Time in ms before undo expires (default: 10000)
  onRestore: (items: UndoableItem[]) => Promise<void>;
  itemType: 'strategies' | 'backtests';
}

export function useUndoDelete({ timeout = 10000, onRestore, itemType }: UseUndoDeleteOptions) {
  const [deletedItems, setDeletedItems] = useState<UndoableItem[]>([]);
  const [isRestoring, setIsRestoring] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const toastIdRef = useRef<string | number | null>(null);

  // Clear timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const clearUndo = useCallback(() => {
    setDeletedItems([]);
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (toastIdRef.current) {
      toast.dismiss(toastIdRef.current);
      toastIdRef.current = null;
    }
  }, []);

  const handleUndo = useCallback(async () => {
    if (deletedItems.length === 0 || isRestoring) return;
    
    setIsRestoring(true);
    try {
      await onRestore(deletedItems);
      const count = deletedItems.length;
      const label = count === 1 
        ? (itemType === 'strategies' ? 'strategy' : 'backtest')
        : itemType;
      toast.success(`Restored ${count} ${label}`);
      clearUndo();
    } catch (error) {
      toast.error('Failed to restore items');
    } finally {
      setIsRestoring(false);
    }
  }, [deletedItems, isRestoring, onRestore, itemType, clearUndo]);

  const trackDeletion = useCallback((items: UndoableItem[]) => {
    // Clear any existing undo state
    clearUndo();
    
    // Store the deleted items
    setDeletedItems(items);
    
    const count = items.length;
    const label = count === 1 
      ? (itemType === 'strategies' ? 'strategy' : 'backtest')
      : itemType;

    // Show undo toast
    toastIdRef.current = toast(
      <div className="flex items-center justify-between gap-4 w-full">
        <span>Deleted {count} {label}</span>
        <Button
          size="sm"
          variant="outline"
          onClick={handleUndo}
          className="shrink-0"
        >
          <Undo2 className="w-4 h-4 mr-1" />
          Undo
        </Button>
      </div>,
      {
        duration: timeout,
        onDismiss: () => {
          // Clear deleted items when toast is dismissed
          setDeletedItems([]);
        },
      }
    );

    // Set timeout to clear undo state
    timeoutRef.current = setTimeout(() => {
      setDeletedItems([]);
      toastIdRef.current = null;
    }, timeout);
  }, [itemType, timeout, clearUndo, handleUndo]);

  return {
    trackDeletion,
    handleUndo,
    clearUndo,
    canUndo: deletedItems.length > 0,
    isRestoring,
    deletedCount: deletedItems.length,
  };
}

export default useUndoDelete;
