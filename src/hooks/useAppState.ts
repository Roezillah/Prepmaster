import { useState, useEffect, useCallback } from 'react';
import { AppState } from '../types';
import { INITIAL_STATE } from '../data';

export function useAppState() {
  const [state, setState] = useState<AppState>(INITIAL_STATE);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const data = localStorage.getItem('prepmaster_v2');
    if (data) {
      try {
        const parsed = JSON.parse(data);
        setState((prev) => ({ ...prev, ...parsed }));
      } catch (e) {
        console.error('Failed to parse state', e);
      }
    }
    setIsLoaded(true);
  }, []);

  const updateState = useCallback((updates: Partial<AppState> | ((prev: AppState) => Partial<AppState>)) => {
    setState((prev) => {
      const newValues = typeof updates === 'function' ? updates(prev) : updates;
      const newState = { ...prev, ...newValues };
      localStorage.setItem('prepmaster_v2', JSON.stringify(newState));
      return newState;
    });
  }, []);

  const updateSettings = useCallback((updates: Partial<AppState['settings']>) => {
    updateState((prev) => ({
      settings: { ...prev.settings, ...updates }
    }));
  }, [updateState]);

  return { state, updateState, updateSettings, isLoaded };
}
