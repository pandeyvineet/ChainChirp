import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useErrorHandling } from '../../hooks/useErrorHandling';
import { useSystemHealth } from '../../hooks/useSystemHealth';
import { ChainId } from '../../types/errorHandling';

interface DegradationState {
  isSystemDegraded: boolean;
  availableChains: ChainId[];
  unavailableChains: ChainId[];
  degradedServices: string[];
  fallbackMode: 'none' | 'partial' | 'offline';
  lastUpdate: Date;
}

interface GracefulDegradationContextType {
  degradationState: DegradationState;
  isChainAvailable: (chainId: ChainId) => boolean;
  isServiceAvailable: (serviceName: string) => boolean;
  getAlternativeChains: (preferredChain: ChainId) => ChainId[];
  switchToFallbackMode: (mode: 'partial' | 'offline') => void;
  showDegradationNotice: boolean;
  dismissDegradationNotice: () => void;
}

const GracefulDegradationContext = createContext<GracefulDegradationContextType | undefined>(undefined);

interface GracefulDegradationProviderProps {
  children: ReactNode;
}

export const GracefulDegradationProvider: React.FC<GracefulDegradationProviderProps> = ({ children }) => {
  const { systemStatus } = useSystemHealth();
  const { isSystemDegraded } = useErrorHandling();
  const [showDegradationNotice, setShowDegradationNotice] = useState(false);
  
  const [degradationState, setDegradationState] = useState<DegradationState>({
    isSystemDegraded: false,
    availableChains: [],
    unavailableChains: [],
    degradedServices: [],
    fallbackMode: 'none',
    lastUpdate: new Date()
  });

  useEffect(() => {
    if (!systemStatus) return;

    const availableChains: ChainId[] = [];
    const unavailableChains: ChainId[] = [];
    const degradedServices: string[] = [];

    // Analyze chain status
    systemStatus.chains.forEach(chain => {
      if (chain.status === 'operational') {
        availableChains.push(chain.chainId);
      } else {
        unavailableChains.push(chain.chainId);
      }
    });

    // Analyze service status
    systemStatus.services.forEach(service => {
      if (service.status !== 'operational') {
        degradedServices.push(service.name);
      }
    });

    // Determine fallback mode
    let fallbackMode: 'none' | 'partial' | 'offline' = 'none';
    
    if (availableChains.length === 0) {
      fallbackMode = 'offline';
    } else if (unavailableChains.length > 0 || degradedServices.length > 0) {
      fallbackMode = 'partial';
    }

    const newState: DegradationState = {
      isSystemDegraded: fallbackMode !== 'none',
      availableChains,
      unavailableChains,
      degradedServices,
      fallbackMode,
      lastUpdate: new Date()
    };

    // Show notice if degradation state changed
    if (newState.isSystemDegraded && !degradationState.isSystemDegraded) {
      setShowDegradationNotice(true);
    }

    setDegradationState(newState);
  }, [systemStatus, degradationState.isSystemDegraded]);

  const isChainAvailable = (chainId: ChainId): boolean => {
    return degradationState.availableChains.includes(chainId);
  };

  const isServiceAvailable = (serviceName: string): boolean => {
    return !degradationState.degradedServices.includes(serviceName);
  };

  const getAlternativeChains = (preferredChain: ChainId): ChainId[] => {
    if (isChainAvailable(preferredChain)) {
      return [preferredChain];
    }
    
    // Return available chains, prioritizing by similarity/compatibility
    const alternatives = [...degradationState.availableChains];
    
    // Sort by preference (this could be more sophisticated)
    return alternatives.sort((a, b) => {
      // Prefer Ethereum-compatible chains
      const ethCompatible = [ChainId.ETHEREUM, ChainId.POLYGON, ChainId.ARBITRUM, ChainId.BSC];
      const aIsEthCompatible = ethCompatible.includes(a);
      const bIsEthCompatible = ethCompatible.includes(b);
      
      if (aIsEthCompatible && !bIsEthCompatible) return -1;
      if (!aIsEthCompatible && bIsEthCompatible) return 1;
      
      return 0;
    });
  };

  const switchToFallbackMode = (mode: 'partial' | 'offline'): void => {
    setDegradationState(prev => ({
      ...prev,
      fallbackMode: mode,
      lastUpdate: new Date()
    }));
  };

  const dismissDegradationNotice = (): void => {
    setShowDegradationNotice(false);
  };

  const contextValue: GracefulDegradationContextType = {
    degradationState,
    isChainAvailable,
    isServiceAvailable,
    getAlternativeChains,
    switchToFallbackMode,
    showDegradationNotice,
    dismissDegradationNotice
  };

  return (
    <GracefulDegradationContext.Provider value={contextValue}>
      {children}
      {showDegradationNotice && <DegradationNotice />}
    </GracefulDegradationContext.Provider>
  );
};

const DegradationNotice: React.FC = () => {
  const context = useContext(GracefulDegradationContext);
  if (!context) return null;

  const { degradationState, dismissDegradationNotice } = context;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-yellow-500 text-yellow-900 p-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <div>
            <p className="font-medium">
              {degradationState.fallbackMode === 'offline' 
                ? 'System Offline - Limited Functionality'
                : 'Service Degradation - Some Features Unavailable'
              }
            </p>
            <p className="text-sm">
              {degradationState.fallbackMode === 'offline'
                ? 'All blockchain networks are currently unavailable. You can browse cached content.'
                : `${degradationState.unavailableChains.length} network(s) and ${degradationState.degradedServices.length} service(s) are currently unavailable.`
              }
            </p>
          </div>
        </div>
        <button
          onClick={dismissDegradationNotice}
          className="text-yellow-900 hover:text-yellow-700"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export const useGracefulDegradation = (): GracefulDegradationContextType => {
  const context = useContext(GracefulDegradationContext);
  if (!context) {
    throw new Error('useGracefulDegradation must be used within a GracefulDegradationProvider');
  }
  return context;
};