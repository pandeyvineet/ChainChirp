import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatEther } from 'viem';
import { useAccount, useWaitForTransactionReceipt } from 'wagmi';
import { 
  XMarkIcon,
  PhotoIcon,
  StarIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  PlusIcon,
  MinusIcon
} from '@heroicons/react/24/outline';

import { StakePool, UserStake, NFTStakeInfo } from '../../types/staking';
import { useStaking } from '../../hooks/useStaking';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { Modal } from '../UI/Modal';

interface NFTStakeModalProps {
  pool: StakePool;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface NFTItem {
  tokenId: bigint;
  multiplier: bigint;
  isStaked: boolean;
  selected: boolean;
}

export const NFTStakeModal: React.FC<NFTStakeModalProps> = ({
  pool,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { address } = useAccount();
  const { stakeNFT, unstakeNFT, claimRewards, getUserStake, getUserNFTStakes, calculateRewards, isLoading } = useStaking();
  const [userStake, setUserStake] = useState<UserStake | null>(null);
  const [nftStakes, setNftStakes] = useState<NFTStakeInfo[]>([]);
  const [currentRewards, setCurrentRewards] = useState<bigint>(0n);
  const [availableNFTs, setAvailableNFTs] = useState<NFTItem[]>([]);
  const [selectedNFTs, setSelectedNFTs] = useState<bigint[]>([]);
  const [txHash, setTxHash] = useState<`0x${string}` | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<'stake' | 'unstake' | 'claim'>('stake');
  const [mode, setMode] = useState<'stake' | 'unstake'>('stake');

  // Wait for transaction confirmation
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  // Load user stake data and NFTs
  useEffect(() => {
    const loadData = async () => {
      if (!address) return;
      
      const stake = await getUserStake(pool.poolId);
      const nftStakeInfo = await getUserNFTStakes(pool.poolId);
      const rewards = await calculateRewards(pool.poolId);
      
      setUserStake(stake);
      setNftStakes(nftStakeInfo);
      setCurrentRewards(rewards);

      // Mock available NFTs - in a real app, you'd fetch from the NFT contract
      // This would query the user's NFT balance for the pool's staking token
      const mockAvailableNFTs: NFTItem[] = [
        { tokenId: 1n, multiplier: 1200n, isStaked: false, selected: false },
        { tokenId: 2n, multiplier: 1500n, isStaked: false, selected: false },
        { tokenId: 3n, multiplier: 1100n, isStaked: false, selected: false },
        { tokenId: 4n, multiplier: 2000n, isStaked: false, selected: false },
        { tokenId: 5n, multiplier: 1300n, isStaked: false, selected: false },
      ];

      // Mark NFTs as staked if they're in the user's stakes
      const updatedNFTs = mockAvailableNFTs.map(nft => ({
        ...nft,
        isStaked: nftStakeInfo.some(stake => stake.tokenId === nft.tokenId && stake.isStaked)
      }));

      setAvailableNFTs(updatedNFTs);
    };

    if (isOpen) {
      loadData();
    }
  }, [isOpen, address, pool.poolId, getUserStake, getUserNFTStakes, calculateRewards]);

  React.useEffect(() => {
    if (isSuccess) {
      onSuccess();
    }
  }, [isSuccess, onSuccess]);

  const handleNFTSelect = (tokenId: bigint) => {
    const nft = availableNFTs.find(n => n.tokenId === tokenId);
    if (!nft) return;

    // Can't select staked NFTs for staking, or unstaked NFTs for unstaking
    if ((mode === 'stake' && nft.isStaked) || (mode === 'unstake' && !nft.isStaked)) {
      return;
    }

    setSelectedNFTs(prev => {
      if (prev.includes(tokenId)) {
        return prev.filter(id => id !== tokenId);
      } else {
        return [...prev, tokenId];
      }
    });
  };

  const handleStakeNFTs = async () => {
    if (selectedNFTs.length === 0) {
      setError('Please select NFTs to stake');
      return;
    }

    setError(null);
    setAction('stake');

    try {
      const hash = await stakeNFT(pool.poolId, selectedNFTs);
      setTxHash(hash);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stake NFTs');
    }
  };

  const handleUnstakeNFTs = async () => {
    if (selectedNFTs.length === 0) {
      setError('Please select NFTs to unstake');
      return;
    }

    setError(null);
    setAction('unstake');

    try {
      const hash = await unstakeNFT(pool.poolId, selectedNFTs);
      setTxHash(hash);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unstake NFTs');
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

  const calculateTotalMultiplier = (): number => {
    return selectedNFTs.reduce((total, tokenId) => {
      const nft = availableNFTs.find(n => n.tokenId === tokenId);
      return total + (nft ? Number(nft.multiplier) : 0);
    }, 0);
  };

  const stakedNFTs = availableNFTs.filter(nft => nft.isStaked);
  const unstakedNFTs = availableNFTs.filter(nft => !nft.isStaked);

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="NFT Staking">
      <div className="space-y-6">
        {/* Pool Info */}
        <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
          <div className="flex items-center space-x-3 mb-3">
            <div className="p-2 bg-purple-100 dark:bg-purple-900 rounded-lg">
              <PhotoIcon className="h-5 w-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white">
                NFT Pool #{pool.poolId.toString()}
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Stake NFTs for enhanced rewards and privileges
              </p>
            </div>
          </div>
          
          {userStake && (
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-600 dark:text-gray-400">Staked NFTs</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {userStake.nftTokenIds.length} NFTs
                </p>
              </div>
              <div>
                <p className="text-gray-600 dark:text-gray-400">Total Multiplier</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {(Number(userStake.totalMultiplier) / 1000).toFixed(2)}x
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

        {/* Mode Toggle */}
        <div className="flex bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
          <button
            onClick={() => {
              setMode('stake');
              setSelectedNFTs([]);
            }}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              mode === 'stake'
                ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Stake NFTs
          </button>
          <button
            onClick={() => {
              setMode('unstake');
              setSelectedNFTs([]);
            }}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              mode === 'unstake'
                ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
            disabled={!canUnstake}
          >
            Unstake NFTs
          </button>
        </div>

        {/* Lock Status Warning */}
        {mode === 'unstake' && !canUnstake && (
          <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <ClockIcon className="h-5 w-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
              <div>
                <h4 className="font-medium text-yellow-800 dark:text-yellow-200">
                  NFTs Still Locked
                </h4>
                <p className="text-sm text-yellow-700 dark:text-yellow-300 mt-1">
                  Your NFTs will be available for unstaking in {formatTimeRemaining(timeUntilUnlock)}.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* NFT Selection */}
        {((mode === 'stake' && unstakedNFTs.length > 0) || (mode === 'unstake' && stakedNFTs.length > 0 && canUnstake)) && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-medium text-gray-900 dark:text-white">
                {mode === 'stake' ? 'Select NFTs to Stake' : 'Select NFTs to Unstake'}
              </h4>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    const nftsToSelect = mode === 'stake' ? unstakedNFTs : stakedNFTs;
                    setSelectedNFTs(nftsToSelect.map(nft => nft.tokenId));
                  }}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
                >
                  Select All
                </button>
                <button
                  onClick={() => setSelectedNFTs([])}
                  className="text-xs text-gray-600 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 max-h-80 overflow-y-auto">
              {(mode === 'stake' ? unstakedNFTs : stakedNFTs).map((nft) => (
                <motion.div
                  key={nft.tokenId.toString()}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  onClick={() => handleNFTSelect(nft.tokenId)}
                  className={`relative p-3 border-2 rounded-lg cursor-pointer transition-all ${
                    selectedNFTs.includes(nft.tokenId)
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 shadow-md'
                      : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 hover:shadow-sm'
                  }`}
                >
                  <div className="aspect-square bg-gradient-to-br from-purple-100 to-blue-100 dark:from-purple-900 dark:to-blue-900 rounded-lg mb-2 flex items-center justify-center relative overflow-hidden">
                    <PhotoIcon className="h-8 w-8 text-gray-400" />
                    {/* Rarity indicator */}
                    {Number(nft.multiplier) > 1500 && (
                      <div className="absolute top-1 right-1 w-2 h-2 bg-yellow-500 rounded-full" title="Rare NFT" />
                    )}
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      #{nft.tokenId.toString()}
                    </p>
                    <div className="flex items-center justify-center space-x-1 mt-1">
                      <StarIcon className={`h-3 w-3 ${
                        Number(nft.multiplier) > 1500 ? 'text-yellow-500' : 
                        Number(nft.multiplier) > 1200 ? 'text-blue-500' : 'text-gray-400'
                      }`} />
                      <span className="text-xs text-gray-600 dark:text-gray-400">
                        {(Number(nft.multiplier) / 1000).toFixed(2)}x
                      </span>
                    </div>
                    {/* Staking duration for staked NFTs */}
                    {mode === 'unstake' && nftStakes.find(stake => stake.tokenId === nft.tokenId) && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        Staked {Math.floor((Date.now() / 1000 - Number(nftStakes.find(stake => stake.tokenId === nft.tokenId)?.stakingTime || 0)) / 86400)}d ago
                      </p>
                    )}
                  </div>
                  {selectedNFTs.includes(nft.tokenId) && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="absolute top-2 right-2 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center"
                    >
                      <CheckCircleIcon className="h-3 w-3 text-white" />
                    </motion.div>
                  )}
                </motion.div>
              ))}
            </div>
            
            {/* Quick selection by rarity */}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={() => {
                  const nftsToSelect = mode === 'stake' ? unstakedNFTs : stakedNFTs;
                  const rareNFTs = nftsToSelect.filter(nft => Number(nft.multiplier) > 1500);
                  setSelectedNFTs(rareNFTs.map(nft => nft.tokenId));
                }}
                className="px-3 py-1 text-xs bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200 rounded-full hover:bg-yellow-200 dark:hover:bg-yellow-800 transition-colors"
              >
                Select Rare (1.5x+)
              </button>
              <button
                onClick={() => {
                  const nftsToSelect = mode === 'stake' ? unstakedNFTs : stakedNFTs;
                  const commonNFTs = nftsToSelect.filter(nft => Number(nft.multiplier) <= 1200);
                  setSelectedNFTs(commonNFTs.map(nft => nft.tokenId));
                }}
                className="px-3 py-1 text-xs bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-full hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                Select Common (≤1.2x)
              </button>
            </div>
          </div>
        )}

        {/* Selected NFTs Summary */}
        {selectedNFTs.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4"
          >
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-medium text-blue-800 dark:text-blue-200">
                Selected NFTs ({selectedNFTs.length})
              </h4>
              <div className="text-right">
                <p className="text-sm text-blue-700 dark:text-blue-300">
                  Total Multiplier: {(calculateTotalMultiplier() / 1000).toFixed(2)}x
                </p>
                <p className="text-xs text-blue-600 dark:text-blue-400">
                  Avg: {selectedNFTs.length > 0 ? (calculateTotalMultiplier() / selectedNFTs.length / 1000).toFixed(2) : '0.00'}x per NFT
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mb-3">
              {selectedNFTs.map((tokenId) => {
                const nft = availableNFTs.find(n => n.tokenId === tokenId);
                return (
                  <span
                    key={tokenId.toString()}
                    className={`px-2 py-1 text-xs rounded-full ${
                      nft && Number(nft.multiplier) > 1500
                        ? 'bg-yellow-100 dark:bg-yellow-800 text-yellow-800 dark:text-yellow-200'
                        : nft && Number(nft.multiplier) > 1200
                        ? 'bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-200'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200'
                    }`}
                  >
                    #{tokenId.toString()} ({nft ? (Number(nft.multiplier) / 1000).toFixed(2) : '1.00'}x)
                  </span>
                );
              })}
            </div>
            
            {/* Estimated rewards boost */}
            <div className="bg-white dark:bg-gray-800 rounded-md p-3">
              <p className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                Estimated Reward Boost
              </p>
              <p className="text-lg font-bold text-green-600 dark:text-green-400">
                +{((calculateTotalMultiplier() / 1000 - selectedNFTs.length) * 100).toFixed(1)}%
              </p>
              <p className="text-xs text-gray-600 dark:text-gray-400">
                Compared to base staking rewards
              </p>
            </div>
          </motion.div>
        )}

        {/* Privileges Info */}
        <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4">
          <h4 className="font-medium text-purple-800 dark:text-purple-200 mb-2">
            NFT Staking Privileges
          </h4>
          <div className="flex flex-wrap gap-2">
            <span className="px-2 py-1 bg-purple-100 dark:bg-purple-800 text-purple-800 dark:text-purple-200 text-xs rounded-full">
              Governance Voting
            </span>
            <span className="px-2 py-1 bg-purple-100 dark:bg-purple-800 text-purple-800 dark:text-purple-200 text-xs rounded-full">
              Early Access
            </span>
            <span className="px-2 py-1 bg-purple-100 dark:bg-purple-800 text-purple-800 dark:text-purple-200 text-xs rounded-full">
              Premium Features
            </span>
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
          {mode === 'stake' && (
            <Button
              onClick={handleStakeNFTs}
              variant="primary"
              className="flex-1"
              disabled={isLoading || isConfirming || selectedNFTs.length === 0}
            >
              {isLoading && action === 'stake' ? (
                <div className="flex items-center space-x-2">
                  <LoadingSpinner size="sm" />
                  <span>Staking...</span>
                </div>
              ) : (
                `Stake ${selectedNFTs.length} NFT${selectedNFTs.length !== 1 ? 's' : ''}`
              )}
            </Button>
          )}
          {mode === 'unstake' && canUnstake && (
            <Button
              onClick={handleUnstakeNFTs}
              variant="primary"
              className="flex-1"
              disabled={isLoading || isConfirming || selectedNFTs.length === 0}
            >
              {isLoading && action === 'unstake' ? (
                <div className="flex items-center space-x-2">
                  <LoadingSpinner size="sm" />
                  <span>Unstaking...</span>
                </div>
              ) : (
                `Unstake ${selectedNFTs.length} NFT${selectedNFTs.length !== 1 ? 's' : ''}`
              )}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};