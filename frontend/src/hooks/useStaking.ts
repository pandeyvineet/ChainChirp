import { useState, useEffect, useCallback } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { CONTRACT_ADDRESSES } from '../config/wagmi';
import { StakingManager } from '../../typechain-types/contracts/core/StakingManager';
import { StakePool, UserStake, NFTStakeInfo, StakingPosition, PoolType } from '../types/staking';

export const useStaking = () => {
  const { address, chainId } = useAccount();
  const { writeContract } = useWriteContract();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stakingManagerAddress = chainId ? CONTRACT_ADDRESSES[chainId as keyof typeof CONTRACT_ADDRESSES]?.STAKING_MANAGER : undefined;

  // Get total number of pools
  const { data: totalPools, refetch: refetchTotalPools } = useReadContract({
    address: stakingManagerAddress as `0x${string}`,
    abi: StakingManagerABI,
    functionName: 'getTotalPools',
    query: {
      enabled: !!stakingManagerAddress,
    },
  });

  // Get user's pool IDs
  const { data: userPoolIds, refetch: refetchUserPoolIds } = useReadContract({
    address: stakingManagerAddress as `0x${string}`,
    abi: StakingManagerABI,
    functionName: 'getUserPoolIds',
    args: address ? [address] : undefined,
    query: {
      enabled: !!stakingManagerAddress && !!address,
    },
  });

  const stake = useCallback(async (poolId: bigint, amount: string) => {
    if (!stakingManagerAddress || !address) {
      throw new Error('Wallet not connected or contract not available');
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await writeContract({
        address: stakingManagerAddress as `0x${string}`,
        abi: StakingManagerABI,
        functionName: 'stake',
        args: [poolId, parseEther(amount)],
      });

      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to stake tokens';
      setError(errorMessage);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [stakingManagerAddress, address, writeContract]);

  const stakeNFT = useCallback(async (poolId: bigint, tokenIds: bigint[]) => {
    if (!stakingManagerAddress || !address) {
      throw new Error('Wallet not connected or contract not available');
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await writeContract({
        address: stakingManagerAddress as `0x${string}`,
        abi: StakingManagerABI,
        functionName: 'stakeNFT',
        args: [poolId, tokenIds],
      });

      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to stake NFTs';
      setError(errorMessage);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [stakingManagerAddress, address, writeContract]);

  const unstake = useCallback(async (poolId: bigint, amount: string) => {
    if (!stakingManagerAddress || !address) {
      throw new Error('Wallet not connected or contract not available');
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await writeContract({
        address: stakingManagerAddress as `0x${string}`,
        abi: StakingManagerABI,
        functionName: 'unstake',
        args: [poolId, parseEther(amount)],
      });

      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to unstake tokens';
      setError(errorMessage);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [stakingManagerAddress, address, writeContract]);

  const unstakeNFT = useCallback(async (poolId: bigint, tokenIds: bigint[]) => {
    if (!stakingManagerAddress || !address) {
      throw new Error('Wallet not connected or contract not available');
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await writeContract({
        address: stakingManagerAddress as `0x${string}`,
        abi: StakingManagerABI,
        functionName: 'unstakeNFT',
        args: [poolId, tokenIds],
      });

      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to unstake NFTs';
      setError(errorMessage);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [stakingManagerAddress, address, writeContract]);

  const claimRewards = useCallback(async (poolId: bigint) => {
    if (!stakingManagerAddress || !address) {
      throw new Error('Wallet not connected or contract not available');
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await writeContract({
        address: stakingManagerAddress as `0x${string}`,
        abi: StakingManagerABI,
        functionName: 'claimRewards',
        args: [poolId],
      });

      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to claim rewards';
      setError(errorMessage);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [stakingManagerAddress, address, writeContract]);

  const getStakePool = useCallback(async (poolId: bigint): Promise<StakePool | null> => {
    if (!stakingManagerAddress) return null;

    try {
      // For now, return mock data since we can't easily use readContract in this context
      // In a real implementation, you'd use wagmi's readContract or create separate hooks
      return {
        poolId,
        stakingToken: '0x1234567890123456789012345678901234567890',
        poolType: poolId % 2n === 0n ? PoolType.ERC20 : PoolType.NFT,
        rewardType: 0, // TIME_BASED
        rewardRate: parseEther('0.1'),
        lockPeriod: 30n * 24n * 3600n, // 30 days
        totalStaked: parseEther('1000'),
        baseMultiplier: 1000n,
        maxMultiplier: 5000n,
        active: true,
      };
    } catch (err) {
      console.error('Failed to get stake pool:', err);
      return null;
    }
  }, [stakingManagerAddress]);

  const getUserStake = useCallback(async (poolId: bigint): Promise<UserStake | null> => {
    if (!stakingManagerAddress || !address) return null;

    try {
      // Mock data for demonstration
      return {
        amount: parseEther('100'),
        nftTokenIds: poolId % 2n === 1n ? [1n, 2n, 3n] : [],
        timestamp: BigInt(Math.floor(Date.now() / 1000) - 86400), // 1 day ago
        poolId,
        pendingRewards: parseEther('5'),
        totalMultiplier: 1200n,
      };
    } catch (err) {
      console.error('Failed to get user stake:', err);
      return null;
    }
  }, [stakingManagerAddress, address]);

  const calculateRewards = useCallback(async (poolId: bigint): Promise<bigint> => {
    if (!stakingManagerAddress || !address) return 0n;

    try {
      // Mock calculation
      return parseEther('2.5');
    } catch (err) {
      console.error('Failed to calculate rewards:', err);
      return 0n;
    }
  }, [stakingManagerAddress, address]);

  const getUserNFTStakes = useCallback(async (poolId: bigint): Promise<NFTStakeInfo[]> => {
    if (!stakingManagerAddress || !address) return [];

    try {
      // Mock NFT stakes
      if (poolId % 2n === 1n) {
        return [
          { tokenId: 1n, multiplier: 1200n, stakingTime: BigInt(Math.floor(Date.now() / 1000) - 86400), isStaked: true },
          { tokenId: 2n, multiplier: 1500n, stakingTime: BigInt(Math.floor(Date.now() / 1000) - 86400), isStaked: true },
          { tokenId: 3n, multiplier: 1100n, stakingTime: BigInt(Math.floor(Date.now() / 1000) - 86400), isStaked: true },
        ];
      }
      return [];
    } catch (err) {
      console.error('Failed to get user NFT stakes:', err);
      return [];
    }
  }, [stakingManagerAddress, address]);

  const refetchData = useCallback(() => {
    refetchTotalPools();
    refetchUserPoolIds();
  }, [refetchTotalPools, refetchUserPoolIds]);

  return {
    // State
    isLoading,
    error,
    totalPools,
    userPoolIds,
    
    // Actions
    stake,
    stakeNFT,
    unstake,
    unstakeNFT,
    claimRewards,
    
    // Queries
    getStakePool,
    getUserStake,
    calculateRewards,
    getUserNFTStakes,
    
    // Utils
    refetchData,
  };
};

// Simplified ABI for the hook - in a real app, you'd import the full ABI
const StakingManagerABI = [
  {
    "inputs": [],
    "name": "getTotalPools",
    "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{"internalType": "address", "name": "user", "type": "address"}],
    "name": "getUserPoolIds",
    "outputs": [{"internalType": "uint256[]", "name": "", "type": "uint256[]"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {"internalType": "uint256", "name": "poolId", "type": "uint256"},
      {"internalType": "uint256", "name": "amount", "type": "uint256"}
    ],
    "name": "stake",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {"internalType": "uint256", "name": "poolId", "type": "uint256"},
      {"internalType": "uint256[]", "name": "tokenIds", "type": "uint256[]"}
    ],
    "name": "stakeNFT",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {"internalType": "uint256", "name": "poolId", "type": "uint256"},
      {"internalType": "uint256", "name": "amount", "type": "uint256"}
    ],
    "name": "unstake",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {"internalType": "uint256", "name": "poolId", "type": "uint256"},
      {"internalType": "uint256[]", "name": "tokenIds", "type": "uint256[]"}
    ],
    "name": "unstakeNFT",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{"internalType": "uint256", "name": "poolId", "type": "uint256"}],
    "name": "claimRewards",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{"internalType": "uint256", "name": "poolId", "type": "uint256"}],
    "name": "getStakePool",
    "outputs": [
      {
        "components": [
          {"internalType": "uint256", "name": "poolId", "type": "uint256"},
          {"internalType": "address", "name": "stakingToken", "type": "address"},
          {"internalType": "enum IStakingManager.PoolType", "name": "poolType", "type": "uint8"},
          {"internalType": "enum IStakingManager.RewardType", "name": "rewardType", "type": "uint8"},
          {"internalType": "uint256", "name": "rewardRate", "type": "uint256"},
          {"internalType": "uint256", "name": "lockPeriod", "type": "uint256"},
          {"internalType": "uint256", "name": "totalStaked", "type": "uint256"},
          {"internalType": "uint256", "name": "baseMultiplier", "type": "uint256"},
          {"internalType": "uint256", "name": "maxMultiplier", "type": "uint256"},
          {"internalType": "bool", "name": "active", "type": "bool"}
        ],
        "internalType": "struct IStakingManager.StakePool",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {"internalType": "address", "name": "user", "type": "address"},
      {"internalType": "uint256", "name": "poolId", "type": "uint256"}
    ],
    "name": "getUserStake",
    "outputs": [
      {
        "components": [
          {"internalType": "uint256", "name": "amount", "type": "uint256"},
          {"internalType": "uint256[]", "name": "nftTokenIds", "type": "uint256[]"},
          {"internalType": "uint256", "name": "timestamp", "type": "uint256"},
          {"internalType": "uint256", "name": "poolId", "type": "uint256"},
          {"internalType": "uint256", "name": "pendingRewards", "type": "uint256"},
          {"internalType": "uint256", "name": "totalMultiplier", "type": "uint256"}
        ],
        "internalType": "struct IStakingManager.UserStake",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {"internalType": "address", "name": "user", "type": "address"},
      {"internalType": "uint256", "name": "poolId", "type": "uint256"}
    ],
    "name": "calculateRewards",
    "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {"internalType": "address", "name": "user", "type": "address"},
      {"internalType": "uint256", "name": "poolId", "type": "uint256"}
    ],
    "name": "getUserNFTStakes",
    "outputs": [
      {
        "components": [
          {"internalType": "uint256", "name": "tokenId", "type": "uint256"},
          {"internalType": "uint256", "name": "multiplier", "type": "uint256"},
          {"internalType": "uint256", "name": "stakingTime", "type": "uint256"},
          {"internalType": "bool", "name": "isStaked", "type": "bool"}
        ],
        "internalType": "struct IStakingManager.NFTStakeInfo[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
] as const;

