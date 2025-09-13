import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useAccount } from 'wagmi';
import { formatEther } from 'viem';
import { 
  ChartBarIcon, 
  CurrencyDollarIcon, 
  ClockIcon,
  StarIcon,
  PlusIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  FunnelIcon,
  ArrowPathIcon,
  EyeIcon,
  Cog6ToothIcon
} from '@heroicons/react/24/outline';

import { useStaking } from '../../hooks/useStaking';
import { StakePool, UserStake, PoolType, RewardType, StakingPosition } from '../../types/staking';
import { PoolCard } from './PoolCard';
import { StakeModal } from './StakeModal';
import { UnstakeModal } from './UnstakeModal';
import { NFTStakeModal } from './NFTStakeModal';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { ErrorMessage } from '../UI/ErrorMessage';
import { useWebSocket } from '../../providers/WebSocketProvider';

export const StakingDashboard: React.FC = () => {
  const { address } = useAccount();
  const { socket } = useWebSocket();
  const { 
    isLoading, 
    error, 
    totalPools, 
    userPoolIds,
    getStakePool,
    getUserStake,
    calculateRewards,
    getUserNFTStakes,
    refetchData
  } = useStaking();

  const [stakingPositions, setStakingPositions] = useState<StakingPosition[]>([]);
  const [allPools, setAllPools] = useState<StakePool[]>([]);
  const [selectedPool, setSelectedPool] = useState<StakePool | null>(null);
  const [modalType, setModalType] = useState<'stake' | 'unstake' | 'nft-stake' | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [filterType, setFilterType] = useState<'all' | 'active' | 'locked' | 'unlocked'>('all');
  const [sortBy, setSortBy] = useState<'apy' | 'tvl' | 'rewards' | 'lockPeriod'>('apy');
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [realtimeRewards, setRealtimeRewards] = useState<Map<bigint, bigint>>(new Map());
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  // Real-time reward updates via WebSocket
  useEffect(() => {
    if (!socket || !address) return;

    const handleRewardUpdate = (data: { poolId: string; userAddress: string; rewards: string }) => {
      if (data.userAddress.toLowerCase() === address.toLowerCase()) {
        setRealtimeRewards(prev => {
          const newMap = new Map(prev);
          newMap.set(BigInt(data.poolId), BigInt(data.rewards));
          return newMap;
        });
        setLastUpdate(new Date());
      }
    };

    const handleStakingUpdate = (data: { poolId: string; userAddress: string; type: string }) => {
      if (data.userAddress.toLowerCase() === address.toLowerCase()) {
        // Refresh data when staking events occur
        refetchData();
        setLastUpdate(new Date());
      }
    };

    socket.on('rewardUpdate', handleRewardUpdate);
    socket.on('stakingUpdate', handleStakingUpdate);

    return () => {
      socket.off('rewardUpdate', handleRewardUpdate);
      socket.off('stakingUpdate', handleStakingUpdate);
    };
  }, [socket, address, refetchData]);

  // Auto-refresh rewards every 30 seconds
  useEffect(() => {
    if (!address || stakingPositions.length === 0) return;

    const interval = setInterval(async () => {
      const updatedRewards = new Map<bigint, bigint>();
      
      for (const position of stakingPositions) {
        try {
          const rewards = await calculateRewards(position.pool.poolId);
          updatedRewards.set(position.pool.poolId, rewards);
        } catch (err) {
          console.error(`Failed to update rewards for pool ${position.pool.poolId}:`, err);
        }
      }
      
      setRealtimeRewards(updatedRewards);
      setLastUpdate(new Date());
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [address, stakingPositions, calculateRewards]);

  // Load all pools and user positions
  const loadData = useCallback(async () => {
    if (!totalPools || !address) return;

    setIsLoadingData(true);
    try {
      // Load all pools
      const pools: StakePool[] = [];
      for (let i = 1; i <= Number(totalPools); i++) {
        const pool = await getStakePool(BigInt(i));
        if (pool) {
          pools.push(pool);
        }
      }
      setAllPools(pools);

      // Load user positions
      if (userPoolIds && userPoolIds.length > 0) {
        const positions: StakingPosition[] = [];
        
        for (const poolId of userPoolIds) {
          const pool = pools.find(p => p.poolId === poolId);
          if (!pool) continue;

          const userStake = await getUserStake(poolId);
          if (!userStake) continue;

          const currentRewards = realtimeRewards.get(poolId) || await calculateRewards(poolId);
          const nftStakes = pool.poolType === PoolType.NFT ? await getUserNFTStakes(poolId) : undefined;
          
          // Calculate time until unlock
          const lockEndTime = Number(userStake.timestamp) + Number(pool.lockPeriod);
          const timeUntilUnlock = Math.max(0, lockEndTime - Math.floor(Date.now() / 1000));
          const canUnstake = timeUntilUnlock === 0;

          positions.push({
            pool,
            userStake,
            nftStakes,
            currentRewards,
            canUnstake,
            timeUntilUnlock,
          });
        }
        
        setStakingPositions(positions);
      }
    } catch (err) {
      console.error('Failed to load staking data:', err);
    } finally {
      setIsLoadingData(false);
    }
  }, [totalPools, userPoolIds, address, getStakePool, getUserStake, calculateRewards, getUserNFTStakes, realtimeRewards]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStake = (pool: StakePool) => {
    setSelectedPool(pool);
    setModalType(pool.poolType === PoolType.NFT ? 'nft-stake' : 'stake');
  };

  const handleUnstake = (pool: StakePool) => {
    setSelectedPool(pool);
    setModalType(pool.poolType === PoolType.NFT ? 'nft-stake' : 'unstake');
  };

  const closeModal = () => {
    setSelectedPool(null);
    setModalType(null);
  };

  const handleTransactionSuccess = () => {
    refetchData();
    closeModal();
    // Trigger immediate reward refresh
    setTimeout(() => loadData(), 2000);
  };

  const handleRefresh = () => {
    refetchData();
    loadData();
  };

  // Filter and sort pools
  const getFilteredPools = (pools: StakePool[]) => {
    let filtered = pools.filter(pool => {
      switch (filterType) {
        case 'active':
          return pool.active;
        case 'locked':
          return stakingPositions.some(pos => pos.pool.poolId === pool.poolId && !pos.canUnstake);
        case 'unlocked':
          return stakingPositions.some(pos => pos.pool.poolId === pool.poolId && pos.canUnstake);
        default:
          return true;
      }
    });

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case 'apy':
          return calculateAPY(b) - calculateAPY(a);
        case 'tvl':
          return Number(b.totalStaked - a.totalStaked);
        case 'lockPeriod':
          return Number(a.lockPeriod - b.lockPeriod);
        default:
          return 0;
      }
    });
  };

  const calculateAPY = (pool: StakePool): number => {
    const annualRate = Number(formatEther(pool.rewardRate)) * 365;
    const totalStaked = Number(formatEther(pool.totalStaked));
    return totalStaked > 0 ? (annualRate / totalStaked) * 100 : 0;
  };

  // Calculate total stats with real-time updates
  const totalStaked = stakingPositions.reduce((sum, pos) => {
    if (pos.pool.poolType === PoolType.ERC20) {
      return sum + Number(formatEther(pos.userStake.amount));
    }
    return sum + pos.userStake.nftTokenIds.length;
  }, 0);

  const totalRewards = stakingPositions.reduce((sum, pos) => {
    const realtimeReward = realtimeRewards.get(pos.pool.poolId);
    const rewards = realtimeReward || pos.currentRewards;
    return sum + Number(formatEther(rewards));
  }, 0);

  const activePositions = stakingPositions.length;
  const lockedPositions = stakingPositions.filter(pos => !pos.canUnstake).length;
  const unlockedPositions = stakingPositions.filter(pos => pos.canUnstake).length;

  if (!address) {
    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="text-center py-12">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            Connect Your Wallet
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Please connect your wallet to view your staking positions and available pools.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              Staking Dashboard
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Stake your tokens and NFTs to earn rewards and unlock platform privileges
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <div className="text-right">
              <p className="text-xs text-gray-500 dark:text-gray-400">Last updated</p>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {lastUpdate.toLocaleTimeString()}
              </p>
            </div>
            <button
              onClick={handleRefresh}
              className="p-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
              title="Refresh data"
            >
              <ArrowPathIcon className="h-5 w-5" />
            </button>
            <button
              onClick={() => setShowAnalytics(!showAnalytics)}
              className={`p-2 transition-colors ${
                showAnalytics 
                  ? 'text-blue-600 dark:text-blue-400' 
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
              title="Toggle analytics"
            >
              <ChartBarIcon className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-4 mb-6">
          <div className="flex items-center space-x-2">
            <FunnelIcon className="h-4 w-4 text-gray-500" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as any)}
              className="text-sm border border-gray-300 dark:border-gray-600 rounded-md px-3 py-1 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              <option value="all">All Pools</option>
              <option value="active">Active Only</option>
              <option value="locked">Locked Positions</option>
              <option value="unlocked">Unlocked Positions</option>
            </select>
          </div>
          
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-500">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="text-sm border border-gray-300 dark:border-gray-600 rounded-md px-3 py-1 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              <option value="apy">APY</option>
              <option value="tvl">Total Staked</option>
              <option value="rewards">Rewards</option>
              <option value="lockPeriod">Lock Period</option>
            </select>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Total Staked
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {totalStaked.toFixed(2)}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Across {activePositions} pools
              </p>
            </div>
            <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-full">
              <CurrencyDollarIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Pending Rewards
              </p>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                {totalRewards.toFixed(6)}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Real-time tracking
              </p>
            </div>
            <div className="p-3 bg-green-100 dark:bg-green-900 rounded-full">
              <ChartBarIcon className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Locked Positions
              </p>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                {lockedPositions}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Still earning rewards
              </p>
            </div>
            <div className="p-3 bg-red-100 dark:bg-red-900 rounded-full">
              <ClockIcon className="h-6 w-6 text-red-600 dark:text-red-400" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Ready to Unstake
              </p>
              <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                {unlockedPositions}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Available for withdrawal
              </p>
            </div>
            <div className="p-3 bg-purple-100 dark:bg-purple-900 rounded-full">
              <StarIcon className="h-6 w-6 text-purple-600 dark:text-purple-400" />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Analytics Panel */}
      {showAnalytics && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700 mb-8"
        >
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Staking Analytics
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">
                Average APY
              </p>
              <p className="text-xl font-bold text-blue-600 dark:text-blue-400">
                {stakingPositions.length > 0 
                  ? (stakingPositions.reduce((sum, pos) => sum + calculateAPY(pos.pool), 0) / stakingPositions.length).toFixed(2)
                  : '0.00'
                }%
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">
                Total Multiplier
              </p>
              <p className="text-xl font-bold text-purple-600 dark:text-purple-400">
                {stakingPositions.reduce((sum, pos) => sum + Number(pos.userStake.totalMultiplier), 0) / 1000}x
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">
                Estimated Daily Rewards
              </p>
              <p className="text-xl font-bold text-green-600 dark:text-green-400">
                {(totalRewards * 365 / 30).toFixed(4)} tokens
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Loading State */}
      {(isLoading || isLoadingData) && (
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="mb-6">
          <ErrorMessage message={error} />
        </div>
      )}

      {/* User Positions */}
      {!isLoadingData && stakingPositions.length > 0 && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Your Staking Positions ({stakingPositions.length})
            </h2>
            <div className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span>Live updates</span>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {stakingPositions.map((position) => {
              const realtimeReward = realtimeRewards.get(position.pool.poolId);
              const currentRewards = realtimeReward || position.currentRewards;
              
              return (
                <PoolCard
                  key={position.pool.poolId.toString()}
                  pool={position.pool}
                  userStake={position.userStake}
                  currentRewards={currentRewards}
                  canUnstake={position.canUnstake}
                  timeUntilUnlock={position.timeUntilUnlock}
                  nftStakes={position.nftStakes}
                  onStake={() => handleStake(position.pool)}
                  onUnstake={() => handleUnstake(position.pool)}
                  isUserPosition={true}
                  showRealtimeIndicator={realtimeReward !== undefined}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Available Pools */}
      {!isLoadingData && allPools.length > 0 && (
        <div>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
            Available Staking Pools
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {getFilteredPools(allPools)
              .filter(pool => !stakingPositions.some(pos => pos.pool.poolId === pool.poolId))
              .map((pool) => (
                <PoolCard
                  key={pool.poolId.toString()}
                  pool={pool}
                  onStake={() => handleStake(pool)}
                  isUserPosition={false}
                />
              ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isLoadingData && allPools.length === 0 && (
        <div className="text-center py-12">
          <ClockIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
            No Staking Pools Available
          </h3>
          <p className="text-gray-600 dark:text-gray-400">
            Staking pools will appear here once they are created by the platform administrators.
          </p>
        </div>
      )}

      {/* Modals */}
      {modalType === 'stake' && selectedPool && (
        <StakeModal
          pool={selectedPool}
          isOpen={true}
          onClose={closeModal}
          onSuccess={handleTransactionSuccess}
        />
      )}

      {modalType === 'unstake' && selectedPool && (
        <UnstakeModal
          pool={selectedPool}
          isOpen={true}
          onClose={closeModal}
          onSuccess={handleTransactionSuccess}
        />
      )}

      {modalType === 'nft-stake' && selectedPool && (
        <NFTStakeModal
          pool={selectedPool}
          isOpen={true}
          onClose={closeModal}
          onSuccess={handleTransactionSuccess}
        />
      )}
    </div>
  );
};