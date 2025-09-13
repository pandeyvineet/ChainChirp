import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatEther, parseEther } from 'viem';
import { useAccount, useBalance, useWaitForTransactionReceipt } from 'wagmi';
import { 
  XMarkIcon,
  CurrencyDollarIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon
} from '@heroicons/react/24/outline';

import { StakePool, PoolType, RewardType } from '../../types/staking';
import { useStaking } from '../../hooks/useStaking';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { Modal } from '../UI/Modal';

interface StakeModalProps {
  pool: StakePool;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const StakeModal: React.FC<StakeModalProps> = ({
  pool,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { address } = useAccount();
  const { stake, isLoading } = useStaking();
  const [amount, setAmount] = useState('');
  const [txHash, setTxHash] = useState<`0x${string}` | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Get user's token balance
  const { data: balance } = useBalance({
    address,
    token: pool.stakingToken as `0x${string}`,
  });

  // Wait for transaction confirmation
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  React.useEffect(() => {
    if (isSuccess) {
      onSuccess();
    }
  }, [isSuccess, onSuccess]);

  const handleStake = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    if (balance && parseFloat(amount) > parseFloat(formatEther(balance.value))) {
      setError('Insufficient balance');
      return;
    }

    setError(null);

    try {
      const hash = await stake(pool.poolId, amount);
      setTxHash(hash);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stake tokens');
    }
  };

  const handleMaxClick = () => {
    if (balance) {
      // Leave a small amount for gas fees
      const maxAmount = Math.max(0, parseFloat(formatEther(balance.value)) - 0.001);
      setAmount(maxAmount.toString());
    }
  };

  const calculateEstimatedRewards = (): number => {
    if (!amount || parseFloat(amount) <= 0) return 0;
    
    // Simplified calculation - daily rewards
    const dailyRate = Number(formatEther(pool.rewardRate));
    const stakeAmount = parseFloat(amount);
    return (stakeAmount * dailyRate) / 365;
  };

  const getRewardTypeDescription = (rewardType: RewardType): string => {
    switch (rewardType) {
      case RewardType.TIME_BASED:
        return 'Rewards are distributed based on time staked';
      case RewardType.PERFORMANCE_BASED:
        return 'Rewards are based on your platform engagement and performance';
      case RewardType.HYBRID:
        return 'Rewards combine time-based and performance-based factors';
      default:
        return 'Unknown reward type';
    }
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Stake Tokens">
      <div className="space-y-6">
        {/* Pool Info */}
        <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
          <div className="flex items-center space-x-3 mb-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
              <CurrencyDollarIcon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white">
                Pool #{pool.poolId.toString()}
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {getRewardTypeDescription(pool.rewardType)}
              </p>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-600 dark:text-gray-400">Lock Period</p>
              <p className="font-medium text-gray-900 dark:text-white">
                {Math.floor(Number(pool.lockPeriod) / (24 * 3600))} days
              </p>
            </div>
            <div>
              <p className="text-gray-600 dark:text-gray-400">Reward Rate</p>
              <p className="font-medium text-gray-900 dark:text-white">
                {Number(formatEther(pool.rewardRate)).toFixed(6)} / day
              </p>
            </div>
          </div>
        </div>

        {/* Amount Input */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Amount to Stake
          </label>
          <div className="relative">
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.0"
              className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={handleMaxClick}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-blue-600 dark:text-blue-400 text-sm font-medium hover:text-blue-700 dark:hover:text-blue-300"
            >
              MAX
            </button>
          </div>
          {balance && (
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Balance: {Number(formatEther(balance.value)).toFixed(4)} {balance.symbol}
            </p>
          )}
        </div>

        {/* Estimated Rewards */}
        {amount && parseFloat(amount) > 0 && (
          <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
            <h4 className="font-medium text-green-800 dark:text-green-200 mb-2">
              Estimated Daily Rewards
            </h4>
            <p className="text-2xl font-bold text-green-600 dark:text-green-400">
              {calculateEstimatedRewards().toFixed(6)} tokens
            </p>
            <p className="text-sm text-green-700 dark:text-green-300 mt-1">
              Based on current pool parameters
            </p>
          </div>
        )}

        {/* Warning */}
        <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <ExclamationTriangleIcon className="h-5 w-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
            <div>
              <h4 className="font-medium text-yellow-800 dark:text-yellow-200">
                Important Notice
              </h4>
              <p className="text-sm text-yellow-700 dark:text-yellow-300 mt-1">
                Your tokens will be locked for {Math.floor(Number(pool.lockPeriod) / (24 * 3600))} days. 
                You won't be able to unstake until the lock period expires.
              </p>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4">
            <p className="text-red-700 dark:text-red-300 text-sm">{error}</p>
          </div>
        )}

        {/* Transaction Status */}
        {txHash && (
          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4">
            <div className="flex items-center space-x-3">
              {isConfirming ? (
                <LoadingSpinner size="sm" />
              ) : isSuccess ? (
                <CheckCircleIcon className="h-5 w-5 text-green-500" />
              ) : null}
              <div>
                <p className="font-medium text-blue-800 dark:text-blue-200">
                  {isConfirming ? 'Confirming Transaction...' : isSuccess ? 'Transaction Confirmed!' : 'Transaction Submitted'}
                </p>
                <p className="text-sm text-blue-600 dark:text-blue-400">
                  Hash: {txHash.slice(0, 10)}...{txHash.slice(-8)}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex space-x-3">
          <Button
            onClick={onClose}
            variant="secondary"
            className="flex-1"
            disabled={isLoading || isConfirming}
          >
            Cancel
          </Button>
          <Button
            onClick={handleStake}
            variant="primary"
            className="flex-1"
            disabled={
              isLoading || 
              isConfirming || 
              !amount || 
              parseFloat(amount) <= 0 ||
              (balance && parseFloat(amount) > parseFloat(formatEther(balance.value)))
            }
          >
            {isLoading ? (
              <div className="flex items-center space-x-2">
                <LoadingSpinner size="sm" />
                <span>Staking...</span>
              </div>
            ) : (
              'Stake Tokens'
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
};