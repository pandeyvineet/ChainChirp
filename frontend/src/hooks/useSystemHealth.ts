import { useState, useEffect, useCallback } from 'react';
import { SystemStatus } from '../types/errorHandling';
import { SystemHealthService } from '../services/SystemHealthService';

interface UseSystemHealthReturn {
  systemStatus: SystemStatus | null;
  isLoading: boolean;
  error: Error | null;
  refreshStatus: () => Promise<void>;
  subscribeToUpdates: (callback: (status: SystemStatus) => void) => () => void;
}

export const useSystemHealth = (): UseSystemHealthReturn => {
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [healthService] = useState(() => new SystemHealthService());

  const refreshStatus = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const status = await healthService.getSystemStatus();
      setSystemStatus(status);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch system status'));
    } finally {
      setIsLoading(false);
    }
  }, [healthService]);

  const subscribeToUpdates = useCallback((callback: (status: SystemStatus) => void) => {
    const handleUpdate = (status: SystemStatus) => {
      setSystemStatus(status);
      callback(status);
    };

    healthService.on('health-update', handleUpdate);
    
    return () => {
      healthService.off('health-update', handleUpdate);
    };
  }, [healthService]);

  useEffect(() => {
    // Initial load
    refreshStatus();

    // Set up periodic refresh
    const interval = setInterval(refreshStatus, 30000); // Refresh every 30 seconds

    // Subscribe to real-time updates
    const unsubscribe = subscribeToUpdates((status) => {
      // Handle real-time status updates
      console.log('System status updated:', status);
    });

    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, [refreshStatus, subscribeToUpdates]);

  return {
    systemStatus,
    isLoading,
    error,
    refreshStatus,
    subscribeToUpdates
  };
};