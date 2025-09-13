import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ClockIcon, 
  CheckCircleIcon, 
  XCircleIcon, 
  ExclamationTriangleIcon,
  ArrowPathIcon,
  EyeIcon,
  DocumentDuplicateIcon
} from '@heroicons/react/24/outline';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { useBridge } from '../../hooks/useBridge';
import { 
  BridgeOperation, 
  BridgeStatus, 
  BRIDGE_STATUS_LABELS, 
  BRIDGE_PROTOCOL_NAMES,
  SUPPORTED_CHAINS 
} from '../../types/bridge';

interface BridgeOperationTrackerProps {
  operations?: BridgeOperation[];
  showAll?: boolean;
  maxItems?: number;
}

export const BridgeOperationTracker: React.FC<BridgeOperationTrackerProps> = ({
  operations: propOperations,
  showAll = false,
  maxItems = 5
}) => {
  const { bridgeOperations, cancelBridge, retryBridge, isLoading, markNotificationRead } = useBridge();
  const [expandedOperation, setExpandedOperation] = useState<string | null>(null);
  const [copiedTx, setCopiedTx] = useState<string | null>(null);

  const operations = propOperations || bridgeOperations;
  const displayOperations = showAll ? operations : operations.slice(0, maxItems);

  const getStatusIcon = (status: BridgeStatus) => {
    switch (status) {
      case BridgeStatus.PENDING:
        return <ClockIcon className="h-5 w-5 text-yellow-500" />;
      case BridgeStatus.IN_PROGRESS:
        return <LoadingSpinner size="sm" />;
      case BridgeStatus.COMPLETED:
        return <CheckCircleIcon className="h-5 w-5 text-green-500" />;
      case BridgeStatus.FAILED:
        return <XCircleIcon className="h-5 w-5 text-red-500" />;
      case BridgeStatus.CANCELLED:
        return <ExclamationTriangleIcon className="h-5 w-5 text-gray-500" />;
      default:
        return <ClockIcon className="h-5 w-5 text-gray-500" />;
    }
  };

  const getStatusColor = (status: BridgeStatus) => {
    switch (status) {
      case BridgeStatus.PENDING:
        return 'text-yellow-600 bg-yellow-100 dark:bg-yellow-900 dark:text-yellow-400';
      case BridgeStatus.IN_PROGRESS:
        return 'text-blue-600 bg-blue-100 dark:bg-blue-900 dark:text-blue-400';
      case BridgeStatus.COMPLETED:
        return 'text-green-600 bg-green-100 dark:bg-green-900 dark:text-green-400';
      case BridgeStatus.FAILED:
        return 'text-red-600 bg-red-100 dark:bg-red-900 dark:text-red-400';
      case BridgeStatus.CANCELLED:
        return 'text-gray-600 bg-gray-100 dark:bg-gray-700 dark:text-gray-400';
      default:
        return 'text-gray-600 bg-gray-100 dark:bg-gray-700 dark:text-gray-400';
    }
  };

  const formatAmount = (amount: string, decimals: number = 18) => {
    const num = parseFloat(amount) / Math.pow(10, decimals);
    if (num < 0.001) return '<0.001';
    if (num < 1) return num.toFixed(4);
    if (num < 1000) return num.toFixed(2);
    if (num < 1000000) return `${(num / 1000).toFixed(1)}K`;
    return `${(num / 1000000).toFixed(1)}M`;
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return date.toLocaleDateString();
  };

  const getChainName = (chainId: number) => {
    const chain = SUPPORTED_CHAINS.find(c => c.chainId === chainId);
    return chain?.name || `Chain ${chainId}`;
  };

  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTx(text);
      setTimeout(() => setCopiedTx(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleRetry = async (operationId: string) => {
    try {
      await retryBridge(operationId);
    } catch (err) {
      console.error('Failed to retry bridge:', err);
    }
  };

  const handleCancel = async (operationId: string) => {
    try {
      await cancelBridge(operationId);
    } catch (err) {
      console.error('Failed to cancel bridge:', err);
    }
  };

  const openBlockExplorer = (txHash: string, chainId: number) => {
    const chain = SUPPORTED_CHAINS.find(c => c.chainId === chainId);
    if (chain && txHash) {
      window.open(`${chain.blockExplorer}/tx/${txHash}`, '_blank');
    }
  };

  if (displayOperations.length === 0) {
    return (
      <div className="text-center py-8">
        <ClockIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
          No Bridge Operations
        </h3>
        <p className="text-gray-600 dark:text-gray-400">
          Your bridge transactions will appear here once you start bridging tokens.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {showAll && (
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            Bridge Operations ({operations.length})
          </h2>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.location.reload()}
            disabled={isLoading}
          >
            <ArrowPathIcon className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      )}

      <div className="space-y-3">
        {displayOperations.map((operation) => (
          <motion.div
            key={operation.operationId}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                {getStatusIcon(operation.status)}
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-sm font-medium text-gray-900 dark:text-white">
                      {formatAmount(operation.amount)} 
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {getChainName(operation.sourceChainId)} → {getChainName(operation.destinationChainId)}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2 mt-1">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(operation.status)}`}>
                      {BRIDGE_STATUS_LABELS[operation.status]}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {BRIDGE_PROTOCOL_NAMES[operation.protocol]}
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {formatTime(operation.timestamp)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setExpandedOperation(
                    expandedOperation === operation.operationId ? null : operation.operationId
                  )}
                >
                  <EyeIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <AnimatePresence>
              {expandedOperation === operation.operationId && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700"
                >
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-500 dark:text-gray-400">Operation ID:</span>
                      <div className="flex items-center space-x-2 mt-1">
                        <span className="font-mono text-xs text-gray-900 dark:text-white">
                          {operation.operationId.slice(0, 20)}...
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(operation.operationId, 'operation')}
                        >
                          <DocumentDuplicateIcon className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                    
                    <div>
                      <span className="text-gray-500 dark:text-gray-400">Token:</span>
                      <div className="flex items-center space-x-2 mt-1">
                        <span className="font-mono text-xs text-gray-900 dark:text-white">
                          {operation.token.slice(0, 10)}...
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(operation.token, 'token')}
                        >
                          <DocumentDuplicateIcon className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>

                    {operation.externalTxHash && (
                      <div className="col-span-2">
                        <span className="text-gray-500 dark:text-gray-400">Transaction Hash:</span>
                        <div className="flex items-center space-x-2 mt-1">
                          <span className="font-mono text-xs text-gray-900 dark:text-white">
                            {operation.externalTxHash.slice(0, 20)}...
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => copyToClipboard(operation.externalTxHash, 'tx')}
                          >
                            <DocumentDuplicateIcon className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openBlockExplorer(operation.externalTxHash, operation.destinationChainId)}
                          >
                            <EyeIcon className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    )}

                    {operation.failureReason && (
                      <div className="col-span-2">
                        <span className="text-red-500 dark:text-red-400">Failure Reason:</span>
                        <p className="text-xs text-red-600 dark:text-red-300 mt-1">
                          {operation.failureReason}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex space-x-2 mt-4">
                    {operation.status === BridgeStatus.FAILED && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRetry(operation.operationId)}
                        disabled={isLoading}
                      >
                        <ArrowPathIcon className="h-4 w-4 mr-2" />
                        Retry
                      </Button>
                    )}
                    
                    {(operation.status === BridgeStatus.PENDING || operation.status === BridgeStatus.IN_PROGRESS) && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCancel(operation.operationId)}
                        disabled={isLoading}
                      >
                        <XCircleIcon className="h-4 w-4 mr-2" />
                        Cancel
                      </Button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ))}
      </div>

      {!showAll && operations.length > maxItems && (
        <div className="text-center">
          <Button
            variant="outline"
            onClick={() => window.location.href = '/bridge?tab=history'}
          >
            View All Operations ({operations.length})
          </Button>
        </div>
      )}

      {/* Copy Success Toast */}
      <AnimatePresence>
        {copiedTx && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-4 right-4 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg"
          >
            Copied to clipboard!
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};