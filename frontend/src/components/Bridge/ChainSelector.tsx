import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDownIcon } from '@heroicons/react/24/outline';
import { ChainInfo } from '../../types/bridge';

interface ChainSelectorProps {
  selectedChain: number;
  onChainSelect: (chainId: number) => void;
  supportedChains: ChainInfo[];
  disabled?: boolean;
}

export const ChainSelector: React.FC<ChainSelectorProps> = ({
  selectedChain,
  onChainSelect,
  supportedChains,
  disabled = false
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const selectedChainInfo = supportedChains.find(chain => chain.chainId === selectedChain);

  const handleSelect = (chainId: number) => {
    onChainSelect(chainId);
    setIsOpen(false);
  };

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
          {selectedChainInfo && (
            <>
              <div className="w-6 h-6 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center">
                <span className="text-xs font-bold text-white">
                  {selectedChainInfo.symbol.charAt(0)}
                </span>
              </div>
              <div className="text-left">
                <div className="text-sm font-medium text-gray-900 dark:text-white">
                  {selectedChainInfo.name}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  {selectedChainInfo.symbol}
                </div>
              </div>
            </>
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
            className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-60 overflow-y-auto"
          >
            {supportedChains.map((chain) => (
              <button
                key={chain.chainId}
                type="button"
                onClick={() => handleSelect(chain.chainId)}
                className={`w-full flex items-center space-x-3 px-3 py-2 text-left hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors ${
                  chain.chainId === selectedChain
                    ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                    : 'text-gray-900 dark:text-white'
                }`}
              >
                <div className="w-6 h-6 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center">
                  <span className="text-xs font-bold text-white">
                    {chain.symbol.charAt(0)}
                  </span>
                </div>
                <div>
                  <div className="text-sm font-medium">{chain.name}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    {chain.symbol} • Chain ID: {chain.chainId}
                  </div>
                </div>
                {chain.isTestnet && (
                  <span className="ml-auto text-xs bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200 px-2 py-1 rounded">
                    Testnet
                  </span>
                )}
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