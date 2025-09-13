import React from 'react';
import { motion } from 'framer-motion';
import { ClockIcon, CurrencyDollarIcon, ExclamationTriangleIcon, CheckCircleIcon } from '@heroicons/react/24/outline';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { BridgeEstimate, BridgeProtocol, BRIDGE_PROTOCOL_NAMES } from '../../types/bridge';

interface BridgeEstimateDisplayProps {
  estimate: BridgeEstimate | null;
  isLoading: boolean;
  protocol: BridgeProtocol;
}

export const BridgeEstimateDisplay: React.FC<BridgeEstimateDisplayProps> = ({
  estimate,
  isLoading,
  protocol
}) => {
  const formatTime = (minutes: number): string => {
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
  };

  const formatFee = (fee: string): string => {
    const feeNum = parseFloat(fee);
    if (feeNum === 0) return '0';
    if (feeNum < 0.001) return '<0.001';
    if (feeNum < 1) return feeNum.toFixed(4);
    return feeNum.toFixed(3);
  };

  if (isLoading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600"
      >
        <div className="flex items-center justify-center space-x-2">
          <LoadingSpinner size="sm" />
          <span className="text-sm text-gray-600 dark:text-gray-400">
            Estimating bridge cost...
          </span>
        </div>
      </motion.div>
    );
  }

  if (!estimate) {
    return null;
  }

  if (!estimate.success) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800"
      >
        <div className="flex items-start space-x-2">
          <ExclamationTriangleIcon className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-medium text-red-800 dark:text-red-200">
              Estimation Failed
            </h4>
            <p className="text-sm text-red-600 dark:text-red-300 mt-1">
              {estimate.error || 'Unable to estimate bridge cost. Please try again.'}
            </p>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800"
    >
      <div className="flex items-start space-x-2 mb-3">
        <CheckCircleIcon className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
        <div>
          <h4 className="text-sm font-medium text-green-800 dark:text-green-200">
            Bridge Estimate Ready
          </h4>
          <p className="text-xs text-green-600 dark:text-green-300 mt-1">
            Using {BRIDGE_PROTOCOL_NAMES[protocol]}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Bridge Fee */}
        <div className="flex items-center space-x-2">
          <CurrencyDollarIcon className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          <div>
            <div className="text-xs text-gray-500 dark:text-gray-400">Bridge Fee</div>
            <div className="text-sm font-medium text-gray-900 dark:text-white">
              {formatFee(estimate.fee)} ETH
            </div>
          </div>
        </div>

        {/* Estimated Time */}
        <div className="flex items-center space-x-2">
          <ClockIcon className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          <div>
            <div className="text-xs text-gray-500 dark:text-gray-400">Est. Time</div>
            <div className="text-sm font-medium text-gray-900 dark:text-white">
              {formatTime(estimate.estimatedTime)}
            </div>
          </div>
        </div>
      </div>

      {/* Additional Info */}
      <div className="mt-3 pt-3 border-t border-green-200 dark:border-green-800">
        <div className="flex justify-between items-center text-xs">
          <span className="text-gray-500 dark:text-gray-400">Gas Limit:</span>
          <span className="text-gray-700 dark:text-gray-300">{estimate.gasLimit}</span>
        </div>
      </div>

      {/* Warning for high fees */}
      {parseFloat(estimate.fee) > 0.01 && (
        <div className="mt-3 p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded border border-yellow-200 dark:border-yellow-800">
          <div className="flex items-start space-x-2">
            <ExclamationTriangleIcon className="h-4 w-4 text-yellow-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-yellow-700 dark:text-yellow-300">
              High bridge fee detected. Consider waiting for lower network congestion.
            </p>
          </div>
        </div>
      )}

      {/* Long time warning */}
      {estimate.estimatedTime > 60 && (
        <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded border border-blue-200 dark:border-blue-800">
          <div className="flex items-start space-x-2">
            <ClockIcon className="h-4 w-4 text-blue-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-700 dark:text-blue-300">
              This bridge operation may take over an hour to complete due to network characteristics.
            </p>
          </div>
        </div>
      )}
    </motion.div>
  );
};