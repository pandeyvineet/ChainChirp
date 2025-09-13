import React, { useState, useEffect } from 'react';
import { Modal } from '../UI/Modal';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { UserFriendlyError } from '../../types/errorHandling';

interface ErrorRecoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  error: UserFriendlyError;
  onRetry?: () => Promise<void>;
}

export const ErrorRecoveryModal: React.FC<ErrorRecoveryModalProps> = ({
  isOpen,
  onClose,
  error,
  onRetry
}) => {
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryCountdown, setRetryCountdown] = useState(0);
  const [selectedAction, setSelectedAction] = useState<string | null>(null);

  useEffect(() => {
    if (error.recoveryOptions.retryDelay && error.recoveryOptions.canRetry) {
      setRetryCountdown(Math.ceil(error.recoveryOptions.retryDelay / 1000));
      
      const interval = setInterval(() => {
        setRetryCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [error.recoveryOptions.retryDelay, error.recoveryOptions.canRetry]);

  const handleRetry = async () => {
    if (!onRetry || retryCountdown > 0) return;
    
    setIsRetrying(true);
    try {
      await onRetry();
      onClose();
    } catch (retryError) {
      console.error('Retry failed:', retryError);
    } finally {
      setIsRetrying(false);
    }
  };

  const handleAlternativeAction = async (actionId: string) => {
    const action = error.recoveryOptions.alternativeActions?.find(a => a.id === actionId);
    if (!action) return;

    setSelectedAction(actionId);
    try {
      await action.action();
      onClose();
    } catch (actionError) {
      console.error('Alternative action failed:', actionError);
    } finally {
      setSelectedAction(null);
    }
  };

  const getSeverityIcon = () => {
    switch (error.severity) {
      case 'critical':
        return (
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
            <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
        );
      case 'error':
        return (
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
            <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
        );
      case 'warning':
        return (
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-yellow-100">
            <svg className="h-6 w-6 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
        );
      default:
        return (
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-blue-100">
            <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        );
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="">
      <div className="sm:flex sm:items-start">
        <div className="mt-3 text-center sm:mt-0 sm:text-left w-full">
          {getSeverityIcon()}
          
          <div className="mt-4">
            <h3 className="text-lg leading-6 font-medium text-gray-900 text-center">
              {error.title}
            </h3>
            <div className="mt-2">
              <p className="text-sm text-gray-500 text-center">
                {error.message}
              </p>
            </div>
          </div>

          {/* Recovery Options */}
          <div className="mt-6">
            <p className="text-sm text-gray-600 mb-4">
              {error.recoveryOptions.userMessage}
            </p>

            {/* Retry Button */}
            {error.recoveryOptions.canRetry && onRetry && (
              <div className="mb-4">
                <Button
                  onClick={handleRetry}
                  disabled={isRetrying || retryCountdown > 0}
                  variant="primary"
                  className="w-full"
                >
                  {isRetrying ? (
                    <div className="flex items-center justify-center">
                      <LoadingSpinner size="sm" />
                      <span className="ml-2">Retrying...</span>
                    </div>
                  ) : retryCountdown > 0 ? (
                    `Retry in ${retryCountdown}s`
                  ) : (
                    'Retry'
                  )}
                </Button>
              </div>
            )}

            {/* Alternative Actions */}
            {error.recoveryOptions.alternativeActions && error.recoveryOptions.alternativeActions.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-gray-700">Alternative Actions:</h4>
                {error.recoveryOptions.alternativeActions.map((action) => (
                  <Button
                    key={action.id}
                    onClick={() => handleAlternativeAction(action.id)}
                    disabled={selectedAction === action.id}
                    variant="secondary"
                    className="w-full text-left"
                  >
                    {selectedAction === action.id ? (
                      <div className="flex items-center">
                        <LoadingSpinner size="sm" />
                        <span className="ml-2">{action.label}...</span>
                      </div>
                    ) : (
                      <div>
                        <div className="font-medium">{action.label}</div>
                        <div className="text-xs text-gray-500">{action.description}</div>
                      </div>
                    )}
                  </Button>
                ))}
              </div>
            )}
          </div>

          {/* Support Contact */}
          {error.supportContact && (
            <div className="mt-6 p-4 bg-gray-50 rounded-lg">
              <h4 className="text-sm font-medium text-gray-700 mb-2">Need Help?</h4>
              <div className="space-y-1 text-xs text-gray-600">
                {error.supportContact.email && (
                  <div>
                    Email: <a href={`mailto:${error.supportContact.email}`} className="text-blue-600 hover:underline">
                      {error.supportContact.email}
                    </a>
                  </div>
                )}
                {error.supportContact.discord && (
                  <div>
                    Discord: <a href={error.supportContact.discord} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                      Join our server
                    </a>
                  </div>
                )}
                {error.supportContact.documentation && (
                  <div>
                    Docs: <a href={error.supportContact.documentation} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                      Troubleshooting guide
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <Button onClick={onClose} variant="secondary">
          Close
        </Button>
      </div>
    </Modal>
  );
};