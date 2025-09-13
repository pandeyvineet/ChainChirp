import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpDownIcon, ExclamationTriangleIcon, CheckCircleIcon, ClockIcon } from '@heroicons/react/24/outline';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { ErrorMessage } from '../UI/ErrorMessage';
import { useBridge } from '../../hooks/useBridge';
import { 
  BridgeFormData, 
  BridgeProtocol, 
  BridgeEstimate, 
  BRIDGE_PROTOCOL_NAMES,
  SUPPORTED_CHAINS 
} from '../../types/bridge';
import { ChainSelector } from './ChainSelector';
import { TokenSelector } from './TokenSelector';
import { BridgeEstimateDisplay } from './BridgeEstimateDisplay';
import { ProtocolSelector } from './ProtocolSelector';

export const BridgeInterface: React.FC = () => {
  const { 
    initiateBridge, 
    estimateBridgeFee, 
    getSupportedTokens, 
    isLoading, 
    error 
  } = useBridge();

  const [formData, setFormData] = useState<BridgeFormData>({
    sourceChain: 137, // Polygon
    destinationChain: 1, // Ethereum
    token: '',
    amount: '',
    protocol: BridgeProtocol.CHAINLINK_CCIP,
    recipientAddress: ''
  });

  const [estimate, setEstimate] = useState<BridgeEstimate | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  // Get supported tokens for selected source chain
  const supportedTokens = getSupportedTokens(formData.sourceChain);

  // Auto-select first token if none selected
  useEffect(() => {
    if (supportedTokens.length > 0 && !formData.token) {
      setFormData(prev => ({ ...prev, token: supportedTokens[0].address }));
    }
  }, [supportedTokens, formData.token]);

  // Estimate bridge fee when form data changes
  useEffect(() => {
    const estimateFee = async () => {
      if (!formData.token || !formData.amount || parseFloat(formData.amount) <= 0) {
        setEstimate(null);
        return;
      }

      setIsEstimating(true);
      try {
        const result = await estimateBridgeFee(
          formData.token,
          formData.amount,
          formData.destinationChain,
          formData.protocol
        );
        setEstimate(result);
      } catch (err) {
        console.error('Failed to estimate bridge fee:', err);
        setEstimate(null);
      } finally {
        setIsEstimating(false);
      }
    };

    const debounceTimer = setTimeout(estimateFee, 500);
    return () => clearTimeout(debounceTimer);
  }, [formData.token, formData.amount, formData.destinationChain, formData.protocol, estimateBridgeFee]);

  // Validate form
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.token) {
      errors.token = 'Please select a token';
    }

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      errors.amount = 'Please enter a valid amount';
    }

    if (formData.sourceChain === formData.destinationChain) {
      errors.chains = 'Source and destination chains must be different';
    }

    const selectedToken = supportedTokens.find(t => t.address === formData.token);
    if (selectedToken && parseFloat(formData.amount) > parseFloat(selectedToken.balance)) {
      errors.amount = 'Insufficient balance';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    try {
      await initiateBridge(formData);
      // Reset form on success
      setFormData(prev => ({ ...prev, amount: '', recipientAddress: '' }));
    } catch (err) {
      console.error('Bridge initiation failed:', err);
    }
  };

  // Swap source and destination chains
  const swapChains = () => {
    setFormData(prev => ({
      ...prev,
      sourceChain: prev.destinationChain,
      destinationChain: prev.sourceChain,
      token: '', // Reset token selection
      amount: ''
    }));
  };

  const sourceChain = SUPPORTED_CHAINS.find(c => c.chainId === formData.sourceChain);
  const destinationChain = SUPPORTED_CHAINS.find(c => c.chainId === formData.destinationChain);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-md mx-auto bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 p-6"
    >
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          Cross-Chain Bridge
        </h2>
        <p className="text-gray-600 dark:text-gray-400 text-sm">
          Transfer tokens between different blockchains
        </p>
      </div>

      {error && (
        <ErrorMessage message={error} className="mb-4" />
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Source Chain */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            From
          </label>
          <ChainSelector
            selectedChain={formData.sourceChain}
            onChainSelect={(chainId) => setFormData(prev => ({ ...prev, sourceChain: chainId, token: '' }))}
            supportedChains={SUPPORTED_CHAINS}
          />
        </div>

        {/* Swap Button */}
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={swapChains}
            className="p-2 rounded-full"
          >
            <ArrowUpDownIcon className="h-4 w-4" />
          </Button>
        </div>

        {/* Destination Chain */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            To
          </label>
          <ChainSelector
            selectedChain={formData.destinationChain}
            onChainSelect={(chainId) => setFormData(prev => ({ ...prev, destinationChain: chainId }))}
            supportedChains={SUPPORTED_CHAINS}
          />
          {validationErrors.chains && (
            <p className="text-red-500 text-xs mt-1">{validationErrors.chains}</p>
          )}
        </div>

        {/* Token Selection */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Token
          </label>
          <TokenSelector
            selectedToken={formData.token}
            onTokenSelect={(token) => setFormData(prev => ({ ...prev, token }))}
            supportedTokens={supportedTokens}
          />
          {validationErrors.token && (
            <p className="text-red-500 text-xs mt-1">{validationErrors.token}</p>
          )}
        </div>

        {/* Amount Input */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Amount
          </label>
          <div className="relative">
            <input
              type="number"
              step="any"
              placeholder="0.0"
              value={formData.amount}
              onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            />
            {supportedTokens.find(t => t.address === formData.token) && (
              <div className="absolute right-3 top-2 text-sm text-gray-500 dark:text-gray-400">
                {supportedTokens.find(t => t.address === formData.token)?.symbol}
              </div>
            )}
          </div>
          {validationErrors.amount && (
            <p className="text-red-500 text-xs mt-1">{validationErrors.amount}</p>
          )}
          
          {/* Balance Display */}
          {formData.token && (
            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
              <span>
                Balance: {supportedTokens.find(t => t.address === formData.token)?.balance || '0'} {supportedTokens.find(t => t.address === formData.token)?.symbol}
              </span>
              <button
                type="button"
                onClick={() => {
                  const token = supportedTokens.find(t => t.address === formData.token);
                  if (token) {
                    setFormData(prev => ({ ...prev, amount: token.balance }));
                  }
                }}
                className="text-blue-500 hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-300"
              >
                Max
              </button>
            </div>
          )}
        </div>

        {/* Protocol Selection */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Bridge Protocol
          </label>
          <ProtocolSelector
            selectedProtocol={formData.protocol}
            onProtocolSelect={(protocol) => setFormData(prev => ({ ...prev, protocol }))}
            sourceChain={formData.sourceChain}
            destinationChain={formData.destinationChain}
          />
        </div>

        {/* Bridge Estimate */}
        <AnimatePresence>
          {(estimate || isEstimating) && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
            >
              <BridgeEstimateDisplay
                estimate={estimate}
                isLoading={isEstimating}
                protocol={formData.protocol}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Advanced Options */}
        <div>
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="text-sm text-blue-500 hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {showAdvanced ? 'Hide' : 'Show'} Advanced Options
          </button>
          
          <AnimatePresence>
            {showAdvanced && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-3 space-y-3"
              >
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Recipient Address (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="0x... or leave empty to use your address"
                    value={formData.recipientAddress}
                    onChange={(e) => setFormData(prev => ({ ...prev, recipientAddress: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          disabled={isLoading || !formData.token || !formData.amount || Object.keys(validationErrors).length > 0}
          className="w-full"
        >
          {isLoading ? (
            <div className="flex items-center justify-center">
              <LoadingSpinner size="sm" className="mr-2" />
              Initiating Bridge...
            </div>
          ) : (
            `Bridge ${formData.amount || '0'} ${supportedTokens.find(t => t.address === formData.token)?.symbol || 'tokens'}`
          )}
        </Button>
      </form>

      {/* Protocol Info */}
      <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
        <div className="flex items-start space-x-2">
          <ExclamationTriangleIcon className="h-4 w-4 text-yellow-500 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-gray-600 dark:text-gray-400">
            <p className="font-medium mb-1">Using {BRIDGE_PROTOCOL_NAMES[formData.protocol]}</p>
            <p>
              Bridge operations are irreversible. Please double-check all details before proceeding.
              Estimated completion time varies by network congestion.
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};