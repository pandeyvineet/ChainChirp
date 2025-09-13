import React from 'react';
import { ChainId } from '../../types/errorHandling';
import { useGracefulDegradation } from './GracefulDegradationProvider';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';

interface ChainFallbackProps {
  preferredChain: ChainId;
  onChainSwitch: (chainId: ChainId) => void;
  children: React.ReactNode;
}

export const ChainFallback: React.FC<ChainFallbackProps> = ({
  preferredChain,
  onChainSwitch,
  children
}) => {
  const { isChainAvailable, getAlternativeChains } = useGracefulDegradation();

  if (isChainAvailable(preferredChain)) {
    return <>{children}</>;
  }

  const alternatives = getAlternativeChains(preferredChain);

  if (alternatives.length === 0) {
    return <OfflineFallback />;
  }

  return (
    <ChainSwitchPrompt
      unavailableChain={preferredChain}
      alternatives={alternatives}
      onChainSwitch={onChainSwitch}
    />
  );
};

interface ServiceFallbackProps {
  serviceName: string;
  fallbackComponent?: React.ReactNode;
  children: React.ReactNode;
}

export const ServiceFallback: React.FC<ServiceFallbackProps> = ({
  serviceName,
  fallbackComponent,
  children
}) => {
  const { isServiceAvailable } = useGracefulDegradation();

  if (isServiceAvailable(serviceName)) {
    return <>{children}</>;
  }

  if (fallbackComponent) {
    return <>{fallbackComponent}</>;
  }

  return <ServiceUnavailableMessage serviceName={serviceName} />;
};

interface ChainSwitchPromptProps {
  unavailableChain: ChainId;
  alternatives: ChainId[];
  onChainSwitch: (chainId: ChainId) => void;
}

const ChainSwitchPrompt: React.FC<ChainSwitchPromptProps> = ({
  unavailableChain,
  alternatives,
  onChainSwitch
}) => {
  const getChainName = (chainId: ChainId): string => {
    switch (chainId) {
      case ChainId.ETHEREUM: return 'Ethereum';
      case ChainId.BSC: return 'Binance Smart Chain';
      case ChainId.POLYGON: return 'Polygon';
      case ChainId.ARBITRUM: return 'Arbitrum';
      case ChainId.SOLANA: return 'Solana';
      default: return 'Unknown Network';
    }
  };

  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
      <div className="flex items-start">
        <div className="flex-shrink-0">
          <svg className="h-5 w-5 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        </div>
        <div className="ml-3 flex-1">
          <h3 className="text-sm font-medium text-yellow-800">
            {getChainName(unavailableChain)} Network Unavailable
          </h3>
          <div className="mt-2 text-sm text-yellow-700">
            <p>
              The {getChainName(unavailableChain)} network is currently experiencing issues. 
              You can switch to an available network to continue.
            </p>
          </div>
          <div className="mt-4">
            <div className="flex flex-wrap gap-2">
              {alternatives.map(chainId => (
                <Button
                  key={chainId}
                  onClick={() => onChainSwitch(chainId)}
                  variant="secondary"
                  size="sm"
                >
                  Switch to {getChainName(chainId)}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ServiceUnavailableMessage: React.FC<{ serviceName: string }> = ({ serviceName }) => {
  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 text-center">
      <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-gray-100">
        <svg className="h-6 w-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636m12.728 12.728L18.364 5.636M5.636 18.364l12.728-12.728" />
        </svg>
      </div>
      <h3 className="mt-2 text-sm font-medium text-gray-900">Service Temporarily Unavailable</h3>
      <p className="mt-1 text-sm text-gray-500">
        The {serviceName.replace('-', ' ')} service is currently experiencing issues. 
        Please try again later.
      </p>
    </div>
  );
};

const OfflineFallback: React.FC = () => {
  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
      <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
        <svg className="h-6 w-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <h3 className="mt-2 text-sm font-medium text-gray-900">All Networks Unavailable</h3>
      <p className="mt-1 text-sm text-gray-500">
        All blockchain networks are currently experiencing issues. 
        You can browse cached content while we work to restore connectivity.
      </p>
      <div className="mt-4">
        <Button
          onClick={() => window.location.reload()}
          variant="secondary"
          size="sm"
        >
          Retry Connection
        </Button>
      </div>
    </div>
  );
};

interface LoadingFallbackProps {
  message?: string;
  showRetry?: boolean;
  onRetry?: () => void;
}

export const LoadingFallback: React.FC<LoadingFallbackProps> = ({
  message = 'Loading...',
  showRetry = false,
  onRetry
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-8">
      <LoadingSpinner size="lg" />
      <p className="mt-4 text-sm text-gray-600">{message}</p>
      {showRetry && onRetry && (
        <Button
          onClick={onRetry}
          variant="secondary"
          size="sm"
          className="mt-4"
        >
          Retry
        </Button>
      )}
    </div>
  );
};

interface ErrorFallbackProps {
  error: Error;
  resetError: () => void;
  showDetails?: boolean;
}

export const ErrorFallback: React.FC<ErrorFallbackProps> = ({
  error,
  resetError,
  showDetails = false
}) => {
  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-6">
      <div className="flex items-start">
        <div className="flex-shrink-0">
          <svg className="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
          </svg>
        </div>
        <div className="ml-3 flex-1">
          <h3 className="text-sm font-medium text-red-800">
            Something went wrong
          </h3>
          <div className="mt-2 text-sm text-red-700">
            <p>{error.message || 'An unexpected error occurred'}</p>
          </div>
          {showDetails && (
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-red-600 hover:text-red-500">
                Show error details
              </summary>
              <pre className="mt-2 text-xs text-red-600 whitespace-pre-wrap bg-red-100 p-2 rounded">
                {error.stack}
              </pre>
            </details>
          )}
          <div className="mt-4">
            <Button
              onClick={resetError}
              variant="secondary"
              size="sm"
            >
              Try Again
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};