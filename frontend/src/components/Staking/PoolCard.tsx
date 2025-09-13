import React from 'react';
import { motion } from 'framer-motion';
import { formatEther } from 'viem';
import { 
  CurrencyDollarIcon,
  ClockIcon,
  StarIcon,
  LockClosedIcon,
  LockOpenIcon,
  PhotoIcon,
  ChartBarIcon
} from '@heroicons/react/24/outline';

import { StakePool, UserStake, NFTStakeInfo, PoolType, RewardType } from '../../types/staking';
import { Button } from '../UI/Button';

interface PoolCardProps {
  pool: StakePool;
  userStake?: UserStake;
  currentRewards?: bigint;
  canUnstake?: boolean;
  timeUntilUnlock?: number;
  nftStakes?: NFTStakeInfo[];
  onStake: () => void;
  onUnstake?: () => void;
  isUserPosition: boolean;
  showRealtimeIndicator?: boolean;
}

export const PoolCard: React.FC<PoolCardProps> = ({
  pool,
  userStake,
  currentRewards,
  canUnstake,
  timeUntilUnlock,
  nftStakes,
  onStake,
  onUnstake,
  isUserPosition,
  showRealtimeIndicator = false,
}) => {
  const formatTimeRemaining = (seconds: number): string => {
    if (seconds <= 0) return 'Unlocked';
    
    const days = Math.floor(seconds / (24 * 3600));
    const hours = Math.floor((seconds % (24 * 3600)) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  const getRewardTypeLabel = (rewardType: RewardType): string => {
    switch (rewardType) {
      case RewardType.TIME_BASED:
        return 'Time-based';
      case RewardType.PERFORMANCE_BASED:
        return 'Performance-based';
      case RewardType.HYBRID:
        return 'Hybrid';
      default:
        return 'Unknown';
    }
  };

  const getPoolTypeIcon = (poolType: PoolType) => {
    return poolType === PoolType.NFT ? (
      <PhotoIcon className="h-5 w-5" />
    ) : (
      <CurrencyDollarIcon className="h-5 w-5" />
    );
  };

  const calculateAPY = (): number => {
    // Simplified APY calculation - in production, this would be more sophisticated
    const annualRate = Number(formatEther(pool.rewardRate)) * 365;
    const totalStaked = Number(formatEther(pool.totalStaked));
    return totalStaked > 0 ? (annualRate / totalStaked) * 100 : 0;
  };

  const stakedAmount = userStake ? (
    pool.poolType === PoolType.ERC20 
      ? Number(formatEther(userStake.amount))
      : userStake.nftTokenIds.length
  ) : 0;

  const rewardsAmount = currentRewards ? Number(formatEther(currentRewards)) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6 hover:shadow-lg transition-shadow"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
            {getPoolTypeIcon(pool.poolType)}
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Pool #{pool.poolId.toString()}
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {pool.poolType === PoolType.NFT ? 'NFT Pool' : 'Token Pool'}
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          {pool.active ? (
            <span className="px-2 py-1 bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 text-xs font-medium rounded-full">
              Active
            </span>
          ) : (
            <span className="px-2 py-1 bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 text-xs font-medium rounded-full">
              Inactive
            </span>
          )}
        </div>
      </div>

      {/* Pool Info */}
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <p className="text-sm text-gray-600 dark:text-gray-400">Reward Type</p>
          <p className="font-medium text-gray-900 dark:text-white">
            {getRewardTypeLabel(pool.rewardType)}
          </p>
        </div>
        <div>
          <p className="text-sm text-gray-600 dark:text-gray-400">Lock Period</p>
          <p className="font-medium text-gray-900 dark:text-white">
            {Math.floor(Number(pool.lockPeriod) / (24 * 3600))} days
          </p>
        </div>
        <div>
          <p className="text-sm text-gray-600 dark:text-gray-400">Total Staked</p>
          <p className="font-medium text-gray-900 dark:text-white">
            {pool.poolType === PoolType.ERC20 
              ? `${Number(formatEther(pool.totalStaked)).toFixed(2)} tokens`
              : `${pool.totalStaked.toString()} NFTs`
            }
          </p>
        </div>
        <div>
          <p className="text-sm text-gray-600 dark:text-gray-400">Est. APY</p>
          <p className="font-medium text-gray-900 dark:text-white">
            {calculateAPY().toFixed(2)}%
          </p>
        </div>
      </div>

      {/* User Position (if applicable) */}
      {isUserPosition && userStake && (
        <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mb-4">
          <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">
            Your Position
          </h4>
          
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Staked</p>
              <p className="font-medium text-gray-900 dark:text-white">
                {pool.poolType === PoolType.ERC20 
                  ? `${stakedAmount.toFixed(4)} tokens`
                  : `${stakedAmount} NFTs`
                }
              </p>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <p className="text-sm text-gray-600 dark:text-gray-400">Pending Rewards</p>
                {showRealtimeIndicator && (
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" title="Real-time updates" />
                )}
              </div>
              <p className="font-medium text-green-600 dark:text-green-400">
                {rewardsAmount.toFixed(6)} tokens
              </p>
            </div>
          </div>

          {/* Lock Status */}
          <div className="flex items-center space-x-2 mb-4">
            {canUnstake ? (
              <LockOpenIcon className="h-4 w-4 text-green-500" />
            ) : (
              <LockClosedIcon className="h-4 w-4 text-red-500" />
            )}
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {canUnstake ? 'Ready to unstake' : `Locked for ${formatTimeRemaining(timeUntilUnlock || 0)}`}
            </span>
          </div>

          {/* NFT Stakes (if applicable) */}
          {pool.poolType === PoolType.NFT && nftStakes && nftStakes.length > 0 && (
            <div className="mb-4">
              <p className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                Staked NFTs ({nftStakes.filter(nft => nft.isStaked).length})
              </p>
              <div className="flex flex-wrap gap-2">
                {nftStakes
                  .filter(nft => nft.isStaked)
                  .slice(0, 5)
                  .map((nft) => (
                    <div
                      key={nft.tokenId.toString()}
                      className="px-2 py-1 bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 text-xs rounded-full"
                    >
                      #{nft.tokenId.toString()}
                    </div>
                  ))}
                {nftStakes.filter(nft => nft.isStaked).length > 5 && (
                  <div className="px-2 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 text-xs rounded-full">
                    +{nftStakes.filter(nft => nft.isStaked).length - 5} more
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Multiplier Info */}
          {userStake.totalMultiplier > 1000n && (
            <div className="flex items-center space-x-2 mb-4">
              <StarIcon className="h-4 w-4 text-yellow-500" />
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Reward multiplier: {(Number(userStake.totalMultiplier) / 1000).toFixed(2)}x
              </span>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex space-x-3">
        <Button
          onClick={onStake}
          variant="primary"
          size="sm"
          className="flex-1"
          disabled={!pool.active}
        >
          {isUserPosition ? 'Stake More' : 'Stake'}
        </Button>
        
        {isUserPosition && onUnstake && (
          <Button
            onClick={onUnstake}
            variant="secondary"
            size="sm"
            className="flex-1"
            disabled={!canUnstake}
          >
            Unstake
          </Button>
        )}
      </div>

      {/* Pool Privileges (for NFT pools) */}
      {pool.poolType === PoolType.NFT && (
        <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          <p className="text-sm font-medium text-gray-900 dark:text-white mb-2">
            NFT Staking Privileges
          </p>
          <div className="flex flex-wrap gap-2">
            <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 text-xs rounded-full">
              Governance Voting
            </span>
            <span className="px-2 py-1 bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 text-xs rounded-full">
              Early Access
            </span>
            <span className="px-2 py-1 bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 text-xs rounded-full">
              Premium Features
            </span>
          </div>
        </div>
      )}
    </motion.div>
  );
};