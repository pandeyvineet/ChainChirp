import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatEther, parseEther } from 'viem';
import { useAccount, useWaitForTransactionReceipt } from 'wagmi';
import { 
  XMarkIcon,
  CurrencyDollarIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ClockIcon
} from '@heroicons/react/24/outline';

import { StakePool, UserStake } from '../../types/staking';
import { useStaking } from '../../hooks/useStaking';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { Modal } from '../UI/Modal';

interface UnstakeModalProps {
  pool: StakePool;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const UnstakeModal: React.FC<UnstakeModalProps> = ({
  pool,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { address } = useAccount();
  const { unstake, claimRewards, getUserStake, calculateRewards, isLoading } = useStaking();
  const [amount, setAmount] = useState('');
  const [userStake, setUserStake] = useState<UserStake | null>(null);
  const [currentRewards, setCurrentRewards] = useState<bigint>(0n);
  const [txHash, setTxHash] = useState<`0x${string}` | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<'unstake' | 'claim'>('unstake');

  // Wait for transaction confirmation
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  // Load user stake data
  useEffect(() => {
    const loadUserStake = async () => {
      if (!address) return;
      
      const stake = await getUserStake(pool.poolId);
      const rewards = await calculateRewards(pool.poolId);
      
      setUserStake(stake);
      setCurrentRewards(rewards);
    };

    if (isOpen) {
      loadUserStake();
    }
  }, [isOpen, address, pool.poolId, getUserStake, calculateRewards]);

  React.useEffect(() => {
    if (isSuccess) {
      onSuccess();
    }
  }, [isSuccess, onSuccess]);

  const handleUnstake = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    if (!userStake || parseFloat(amount) > parseFloat(formatEther(userStake.amount))) {
      setError('Insufficient staked amount');
      return;
    }

    setError(null);
    setAction('unstake');

    try {
      const hash = await unstake(pool.poolId, amount);
      setTxHash(hash);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unstake tokens');
    }
  };

  const handleClaimRewards = async () => {
    if (currentRewards <= 0n) {
      setError('No rewards to claim');
      return;
    }

    setError(null);
    setAction('claim');

    try {
      const hash = await claimRewards(pool.poolId);
      setTxHash(hash);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to claim rewards');
    }
  };

  const handleMaxClick = () => {
    if (userStake) {
      setAmount(formatEther(userStake.amount));
    }
  };

  const canUnstake = userStake && (
    Date.now() / 1000 >= Number(userStake.timestamp) + Number(pool.lockPeriod)
  );

  const timeUntilUnlock = userStake ? 
    Math.max(0, Number(userStake.timestamp) + Number(pool.lockPeriod) - Math.floor(Date.now() / 1000)) : 0;

  const formatTimeRemaining = (seconds: number): string => {
    if (seconds <= 0) return 'Unlocked';
    
    const days = Math.floor(seconds / (24 * 3600));
    const hours = Math.floor((seconds % (24 * 3600)) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Unstake Tokens">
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
                Your staking position
              </p>
            </div>
          </div>
          
          {userStake && (
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-600 dark:text-gray-400">Staked Amount</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {Number(formatEther(userStake.amount)).toFixed(4)} tokens
                </p>
              </div>
              <div>
                <p className="text-gray-600 dark:text-gray-400">Lock Status</p>
                <p className={`font-medium ${canUnstake ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                  {canUnstake ? 'Unlocked' : formatTimeRemaining(timeUntilUnlock)}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Current Rewards */}
        {currentRewards > 0n && (
          <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
            <h4 className="font-medium text-green-800 dark:text-green-200 mb-2">
              Pending Rewards
            </h4>
            <p className="text-2xl font-bold text-green-600 dark:text-green-400">
              {Number(formatEther(currentRewards)).toFixed(6)} tokens
            </p>
            <Button
              onClick={handleClaimRewards}
              variant="secondary"
              size="sm"
              className="mt-3"
              disabled={isLoading || isConfirming}
            >
              {isLoading && action === 'claim' ? (
                <div className="flex items-center space-x-2">
                  <LoadingSpinner size="sm" />
                  <span>Claiming...</span>
                </div>
              ) : (
                'Claim Rewards'
              )}
            </Button>
          </div>
        )}

        {/* Unstake Section */}
        {canUnstake ? (
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Amount to Unstake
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
            {userStake && (
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Available: {Number(formatEther(userStake.amount)).toFixed(4)} tokens
              </p>
            )}
          </div>
        ) : (
          <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <ClockIcon className="h-5 w-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
              <div>
                <h4 className="font-medium text-yellow-800 dark:text-yellow-200">
                  Tokens Still Locked
                </h4>
                <p className="text-sm text-yellow-700 dark:text-yellow-300 mt-1">
                  Your tokens will be available for unstaking in {formatTimeRemaining(timeUntilUnlock)}.
                </p>
              </div>
            </div>
          </div>
        )}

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
          {canUnstake && (
            <Button
              onClick={handleUnstake}
              variant="primary"
              className="flex-1"
              disabled={
                isLoading || 
                isConfirming || 
                !amount || 
                parseFloat(amount) <= 0 ||
                (userStake && parseFloat(amount) > parseFloat(formatEther(userStake.amount)))
              }
            >
              {isLoading && action === 'unstake' ? (
                <div className="flex items-center space-x-2">
                  <LoadingSpinner size="sm" />
                  <span>Unstaking...</span>
                </div>
              ) : (
                'Unstake Tokens'
              )}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};