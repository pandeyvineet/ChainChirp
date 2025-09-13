import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDownIcon, ShieldCheckIcon, ClockIcon, CurrencyDollarIcon } from '@heroicons/react/24/outline';
import { BridgeProtocol, BRIDGE_PROTOCOL_NAMES } from '../../types/bridge';

interface ProtocolSelectorProps {
  selectedProtocol: BridgeProtocol;
  onProtocolSelect: (protocol: BridgeProtocol) => void;
  sourceChain: number;
  destinationChain: number;
  disabled?: boolean;
}

interface ProtocolInfo {
  protocol: BridgeProtocol;
  name: string;
  description: string;
  estimatedTime: string;
  securityLevel: 'High' | 'Medium' | 'Low';
  supportedChains: number[];
  fees: 'Low' | 'Medium' | 'High';
}

const PROTOCOL_INFO: ProtocolInfo[] = [
  {
    protocol: BridgeProtocol.CHAINLINK_CCIP,
    name: 'Chainlink CCIP',
    description: 'Cross-Chain Interoperability Protocol with high security',
    estimatedTime: '10-20 min',
    securityLevel: 'High',
    supportedChains: [1, 137, 42161, 43114], // Ethereum, Polygon, Arbitrum, Avalanche
    fees: 'Medium'
  },
  {
    protocol: BridgeProtocol.PORTAL_BRIDGE,
    name: 'Portal Bridge',
    description: 'Wormhole-powered bridge for Ethereum-Solana transfers',
    estimatedTime: '30-60 min',
    securityLevel: 'High',
    supportedChains: [1, 101], // Ethereum, Solana
    fees: 'High'
  },
  {
    protocol: BridgeProtocol.BINANCE_BRIDGE,
    name: 'Binance Bridge',
    description: 'Official bridge for BSC and Ethereum',
    estimatedTime: '5-15 min',
    securityLevel: 'High',
    supportedChains: [1, 56], // Ethereum, BSC
    fees: 'Low'
  },
  {
    protocol: BridgeProtocol.ACROSS_PROTOCOL,
    name: 'Across Protocol',
    description: 'Fast and capital-efficient cross-chain bridge',
    estimatedTime: '2-5 min',
    securityLevel: 'Medium',
    supportedChains: [1, 137, 42161, 10], // Ethereum, Polygon, Arbitrum, Optimism
    fees: 'Low'
  }
];

export const ProtocolSelector: React.FC<ProtocolSelectorProps> = ({
  selectedProtocol,
  onProtocolSelect,
  sourceChain,
  destinationChain,
  disabled = false
}) => {
  const [isOpen, setIsOpen] = useState(false);

  // Filter protocols based on supported chains
  const availableProtocols = PROTOCOL_INFO.filter(protocol => 
    protocol.supportedChains.includes(sourceChain) && 
    protocol.supportedChains.includes(destinationChain)
  );

  const selectedProtocolInfo = PROTOCOL_INFO.find(p => p.protocol === selectedProtocol);

  const handleSelect = (protocol: BridgeProtocol) => {
    onProtocolSelect(protocol);
    setIsOpen(false);
  };

  const getSecurityColor = (level: string) => {
    switch (level) {
      case 'High': return 'text-green-600 dark:text-green-400';
      case 'Medium': return 'text-yellow-600 dark:text-yellow-400';
      case 'Low': return 'text-red-600 dark:text-red-400';
      default: return 'text-gray-600 dark:text-gray-400';
    }
  };

  const getFeesColor = (fees: string) => {
    switch (fees) {
      case 'Low': return 'text-green-600 dark:text-green-400';
      case 'Medium': return 'text-yellow-600 dark:text-yellow-400';
      case 'High': return 'text-red-600 dark:text-red-400';
      default: return 'text-gray-600 dark:text-gray-400';
    }
  };

  if (availableProtocols.length === 0) {
    return (
      <div className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-100 dark:bg-gray-600 text-gray-500 dark:text-gray-400 text-center">
        No bridge protocols available for this chain pair
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={`w-full flex items-center justify-between px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
          disabled
            ? 'bg-gray-100 dark:bg-gray-600 border-gray-300 dark:border-gray-500 cursor-not-allowed'
            : 'bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500'
        }`}
      >
        <div className="flex items-center space-x-3">
          {selectedProtocolInfo ? (
            <>
              <div className="w-6 h-6 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center">
                <span className="text-xs font-bold text-white">
                  {selectedProtocolInfo.name.charAt(0)}
                </span>
              </div>
              <div className="text-left">
                <div className="text-sm font-medium text-gray-900 dark:text-white">
                  {selectedProtocolInfo.name}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  {selectedProtocolInfo.estimatedTime} • {selectedProtocolInfo.fees} fees
                </div>
              </div>
            </>
          ) : (
            <div className="text-sm text-gray-500 dark:text-gray-400">
              Select a protocol
            </div>
          )}
        </div>
        <ChevronDownIcon 
          className={`h-4 w-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} 
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-80 overflow-y-auto"
          >
            {availableProtocols.map((protocol) => (
              <button
                key={protocol.protocol}
                type="button"
                onClick={() => handleSelect(protocol.protocol)}
                className={`w-full p-3 text-left hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors border-b border-gray-100 dark:border-gray-600 last:border-b-0 ${
                  protocol.protocol === selectedProtocol
                    ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                    : 'text-gray-900 dark:text-white'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-white">
                      {protocol.name.charAt(0)}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium mb-1">{protocol.name}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                      {protocol.description}
                    </div>
                    <div className="flex items-center space-x-4 text-xs">
                      <div className="flex items-center space-x-1">
                        <ClockIcon className="h-3 w-3" />
                        <span>{protocol.estimatedTime}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <ShieldCheckIcon className="h-3 w-3" />
                        <span className={getSecurityColor(protocol.securityLevel)}>
                          {protocol.securityLevel}
                        </span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <CurrencyDollarIcon className="h-3 w-3" />
                        <span className={getFeesColor(protocol.fees)}>
                          {protocol.fees}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-0"
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};