import { useState, useCallback, useEffect } from 'react';
import { UserFriendlyError, ChainId } from '../types/errorHandling';
import { ErrorHandlingService } from '../services/ErrorHandlingService';

interface UseErrorHandlingReturn {
  currentError: UserFriendlyError | null;
  showError: (error: UserFriendlyError) => void;
  clearError: () => void;
  retryLastOperation: () => Promise<void>;
  isRetrying: boolean;
  chainStatuses: Map<ChainId, string>;
  isSystemDegraded: boolean;
}

export const useErrorHandling = (): UseErrorHandlingReturn => {
  const [currentError, setCurrentError] = useState<UserFriendlyError | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [chainStatuses, setChainStatuses] = useState<Map<ChainId, string>>(new Map());
  const [isSystemDegraded, setIsSystemDegraded] = useState(false);
  const [errorService] = useState(() => new ErrorHandlingService());
  const [lastOperation, setLastOperation] = useState<(() => Promise<void>) | null>(null);

  const showError = useCallback((error: UserFriendlyError) => {
    setCurrentError(error);
  }, []);

  const clearError = useCallback(() => {
    setCurrentError(null);
    setLastOperation(null);
  }, []);

  const retryLastOperation = useCallback(async () => {
    if (!lastOperation) return;

    setIsRetrying(true);
    try {
      await lastOperation();
      clearError();
    } catch (error) {
      console.error('Retry failed:', error);
      // The error will be handled by the global error handler
    } finally {
      setIsRetrying(false);
    }
  }, [lastOperation, clearError]);

  // Set up error service event listeners
  useEffect(() => {
    const handleError = (error: any) => {
      const userFriendlyError = errorService.convertToUserFriendlyError(error);
      showError(userFriendlyError);
    };

    const handleChainStatusChange = (event: any) => {
      setChainStatuses(prev => {
        const newStatuses = new Map(prev);
        newStatuses.set(event.chainId, event.currentStatus);
        return newStatuses;
      });
    };

    const handleDegradation = (event: any) => {
      setIsSystemDegraded(true);
      
      const degradationError: UserFriendlyError = {
        title: 'Service Degradation',
        message: event.type === 'complete' 
          ? 'All services are currently unavailable. We\'re working to restore them.'
          : 'Some services are currently unavailable. You can continue using available features.',
        severity: event.type === 'complete' ? 'critical' : 'warning',
        recoveryOptions: {
          canRetry: true,
          retryDelay: 60000,
          userMessage: event.type === 'complete'
            ? 'Please wait while we restore services.'
            : 'You can continue using available features or wait for full restoration.',
          alternativeActions: event.type === 'partial' ? [
            {
              id: 'view-available',
              label: 'View Available Services',
              description: 'See which features are currently working',
              action: async () => {
                // Implementation would show available services
                console.log('Showing available services');
              }
            }
          ] : []
        }
      };
      
      showError(degradationError);
    };

    const handleRecovery = () => {
      setIsSystemDegraded(false);
      clearError();
    };

    errorService.on('error', handleError);
    errorService.on('chain-status-changed', handleChainStatusChange);
    errorService.on('degradation', handleDegradation);
    errorService.on('chain-recovered', handleRecovery);
    errorService.on('partial-degradation-activated', handleDegradation);

    return () => {
      errorService.off('error', handleError);
      errorService.off('chain-status-changed', handleChainStatusChange);
      errorService.off('degradation', handleDegradation);
      errorService.off('chain-recovered', handleRecovery);
      errorService.off('partial-degradation-activated', handleDegradation);
    };
  }, [errorService, showError, clearError]);

  return {
    currentError,
    showError,
    clearError,
    retryLastOperation,
    isRetrying,
    chainStatuses,
    isSystemDegraded
  };
};

// Hook for wrapping operations with error handling
export const useOperationWithErrorHandling = () => {
  const { showError } = useErrorHandling();

  const executeWithErrorHandling = useCallback(async <T>(
    operation: () => Promise<T>,
    errorContext?: {
      operationName: string;
      customErrorMessage?: string;
    }
  ): Promise<T | null> => {
    try {
      return await operation();
    } catch (error) {
      console.error(`Operation failed: ${errorContext?.operationName}`, error);
      
      // Convert to user-friendly error
      const userError: UserFriendlyError = {
        title: 'Operation Failed',
        message: errorContext?.customErrorMessage || 
                 `Failed to ${errorContext?.operationName || 'complete operation'}. Please try again.`,
        severity: 'error',
        recoveryOptions: {
          canRetry: true,
          userMessage: 'You can try the operation again or contact support if the problem persists.',
          alternativeActions: []
        }
      };
      
      showError(userError);
      return null;
    }
  }, [showError]);

  return { executeWithErrorHandling };
};