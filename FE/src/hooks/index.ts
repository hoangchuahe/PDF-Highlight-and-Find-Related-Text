/**
 * Custom React hooks for the PDF Highlighter application
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { Highlight } from '../types';

/**
 * Hook for managing local storage
 */
export const useLocalStorage = <T,>(
  key: string,
  initialValue: T
): [T, (value: T) => void] => {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(`Error loading ${key} from localStorage:`, error);
      return initialValue;
    }
  });

  const setValue = (value: T): void => {
    try {
      setStoredValue(value);
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Error saving ${key} to localStorage:`, error);
    }
  };

  return [storedValue, setValue];
};

/**
 * Hook for managing highlights with persistence
 */
export const useHighlights = (pdfFileName?: string) => {
  const storageKey = pdfFileName ? `highlights_${pdfFileName}` : 'highlights';
  const [highlights, setHighlights] = useLocalStorage<Highlight[]>(storageKey, []);

  const addHighlight = useCallback((highlight: Highlight) => {
    setHighlights([...highlights, highlight]);
  }, [highlights, setHighlights]);

  const removeHighlight = useCallback((id: number) => {
    setHighlights(highlights.filter(h => h.id !== id));
  }, [highlights, setHighlights]);

  const clearHighlights = useCallback(() => {
    setHighlights([]);
  }, [setHighlights]);

  return {
    highlights,
    addHighlight,
    removeHighlight,
    clearHighlights,
  };
};

/**
 * Hook for debouncing a value
 */
export const useDebounce = <T,>(value: T, delay: number): T => {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};

/**
 * Hook for managing async operations
 */
export const useAsync = <T, E = string>(
  asyncFunction: () => Promise<T>,
  immediate: boolean = true
) => {
  const [status, setStatus] = useState<'idle' | 'pending' | 'success' | 'error'>(
    immediate ? 'pending' : 'idle'
  );
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<E | null>(null);

  const execute = useCallback(async () => {
    setStatus('pending');
    setData(null);
    setError(null);

    try {
      const response = await asyncFunction();
      setData(response);
      setStatus('success');
      return response;
    } catch (err) {
      setError(err as E);
      setStatus('error');
      throw err;
    }
  }, [asyncFunction]);

  useEffect(() => {
    if (immediate) {
      void asyncFunction().then(response => {
        setData(response);
        setStatus('success');
      }).catch(err => {
        setError(err as E);
        setStatus('error');
      });
    }
  }, [asyncFunction, immediate]);

  return { execute, status, data, error };
};

/**
 * Hook for tracking previous value
 */
export const usePrevious = <T,>(value: T): T | undefined => {
  const ref = useRef<T>(undefined);
  const [previous, setPrevious] = useState<T | undefined>(undefined);

  useEffect(() => {
    setPrevious(ref.current);
    ref.current = value;
  }, [value]);

  return previous;
};

/**
 * Hook for managing pagination
 */
export const usePagination = (totalPages: number, initialPage: number = 1) => {
  const [currentPage, setCurrentPage] = useState(initialPage);

  const goToPage = useCallback((page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  }, [totalPages]);

  const nextPage = useCallback(() => {
    setCurrentPage(prev => Math.min(prev + 1, totalPages));
  }, [totalPages]);

  const previousPage = useCallback(() => {
    setCurrentPage(prev => Math.max(prev - 1, 1));
  }, []);

  const canGoNext = currentPage < totalPages;
  const canGoPrevious = currentPage > 1;

  return {
    currentPage,
    goToPage,
    nextPage,
    previousPage,
    canGoNext,
    canGoPrevious,
  };
};

/**
 * Hook for managing window dimensions
 */
export const useWindowSize = () => {
  const [windowSize, setWindowSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  });

  useEffect(() => {
    const handleResize = () => {
      setWindowSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return windowSize;
};

/**
 * Hook for managing keyboard shortcuts
 */
export const useKeyPress = (targetKey: string, callback: () => void) => {
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      if (event.key === targetKey) {
        callback();
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [targetKey, callback]);
};

/**
 * Hook for managing click outside
 */
export const useClickOutside = (
  ref: React.RefObject<HTMLElement>,
  callback: () => void
) => {
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        callback();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [ref, callback]);
};
