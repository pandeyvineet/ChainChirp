import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { PoolCard } from '../../components/Staking/PoolCard';
import { StakePool, UserStake, PoolType, RewardType } from '../../types/staking';

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}));

describe('PoolCard', () => {
  const mockPool: StakePool = {
    poolId: 1n,
    stakingToken: '0x1234567890123456789012345678901234567890',
    poolType: PoolType.ERC20,
    rewardType: RewardType.TIME_BASED,
    rewardRate: 1000000000000000000n, // 1 token per day
    lockPeriod: 2592000n, // 30 days
    totalStaked: 1000000000000000000000n, // 1000 tokens
    baseMultiplier: 1000n,
    maxMultiplier: 1000n,
    active: true,
  };

  const mockUserStake: UserStake = {
    amount: 100000000000000000000n, // 100 tokens
    nftTokenIds: [],
    timestamp: BigInt(Math.floor(Date.now() / 1000) - 86400), // 1 day ago
    poolId: 1n,
    pendingRewards: 5000000000000000000n, // 5 tokens
    totalMultiplier: 1000n,
  };

  const mockOnStake = jest.fn();
  const mockOnUnstake = jest.fn();

  it('renders pool information correctly', () => {
    render(
      <PoolCard
        pool={mockPool}
        onStake={mockOnStake}
        isUserPosition={false}
      />
    );

    expect(screen.getByText('Pool #1')).toBeInTheDocument();
    expect(screen.getByText('Token Pool')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Time-based')).toBeInTheDocument();
    expect(screen.getByText('30 days')).toBeInTheDocument();
    expect(screen.getByText('1000.00 tokens')).toBeInTheDocument();
  });

  it('renders user position when provided', () => {
    render(
      <PoolCard
        pool={mockPool}
        userStake={mockUserStake}
        currentRewards={2500000000000000000n} // 2.5 tokens
        canUnstake={true}
        timeUntilUnlock={0}
        onStake={mockOnStake}
        onUnstake={mockOnUnstake}
        isUserPosition={true}
      />
    );

    expect(screen.getByText('Your Position')).toBeInTheDocument();
    expect(screen.getByText('100.0000 tokens')).toBeInTheDocument();
    expect(screen.getByText('2.500000 tokens')).toBeInTheDocument();
    expect(screen.getByText('Ready to unstake')).toBeInTheDocument();
  });

  it('shows locked status when tokens are locked', () => {
    render(
      <PoolCard
        pool={mockPool}
        userStake={mockUserStake}
        currentRewards={2500000000000000000n}
        canUnstake={false}
        timeUntilUnlock={86400} // 1 day
        onStake={mockOnStake}
        onUnstake={mockOnUnstake}
        isUserPosition={true}
      />
    );

    expect(screen.getByText(/Locked for/)).toBeInTheDocument();
  });

  it('renders NFT pool correctly', () => {
    const nftPool: StakePool = {
      ...mockPool,
      poolType: PoolType.NFT,
      totalStaked: 50n, // 50 NFTs
    };

    const nftUserStake: UserStake = {
      ...mockUserStake,
      amount: 0n,
      nftTokenIds: [1n, 2n, 3n],
    };

    render(
      <PoolCard
        pool={nftPool}
        userStake={nftUserStake}
        currentRewards={2500000000000000000n}
        canUnstake={true}
        timeUntilUnlock={0}
        nftStakes={[
          { tokenId: 1n, multiplier: 1200n, stakingTime: BigInt(Date.now() / 1000), isStaked: true },
          { tokenId: 2n, multiplier: 1500n, stakingTime: BigInt(Date.now() / 1000), isStaked: true },
          { tokenId: 3n, multiplier: 1100n, stakingTime: BigInt(Date.now() / 1000), isStaked: true },
        ]}
        onStake={mockOnStake}
        onUnstake={mockOnUnstake}
        isUserPosition={true}
      />
    );

    expect(screen.getByText('NFT Pool')).toBeInTheDocument();
    expect(screen.getByText('50 NFTs')).toBeInTheDocument();
    expect(screen.getByText('3 NFTs')).toBeInTheDocument();
    expect(screen.getByText('Staked NFTs (3)')).toBeInTheDocument();
    expect(screen.getByText('NFT Staking Privileges')).toBeInTheDocument();
  });

  it('calls onStake when stake button is clicked', () => {
    render(
      <PoolCard
        pool={mockPool}
        onStake={mockOnStake}
        isUserPosition={false}
      />
    );

    const stakeButton = screen.getByText('Stake');
    fireEvent.click(stakeButton);

    expect(mockOnStake).toHaveBeenCalledTimes(1);
  });

  it('calls onUnstake when unstake button is clicked', () => {
    render(
      <PoolCard
        pool={mockPool}
        userStake={mockUserStake}
        currentRewards={2500000000000000000n}
        canUnstake={true}
        timeUntilUnlock={0}
        onStake={mockOnStake}
        onUnstake={mockOnUnstake}
        isUserPosition={true}
      />
    );

    const unstakeButton = screen.getByText('Unstake');
    fireEvent.click(unstakeButton);

    expect(mockOnUnstake).toHaveBeenCalledTimes(1);
  });

  it('disables unstake button when tokens are locked', () => {
    render(
      <PoolCard
        pool={mockPool}
        userStake={mockUserStake}
        currentRewards={2500000000000000000n}
        canUnstake={false}
        timeUntilUnlock={86400}
        onStake={mockOnStake}
        onUnstake={mockOnUnstake}
        isUserPosition={true}
      />
    );

    const unstakeButton = screen.getByText('Unstake');
    expect(unstakeButton).toBeDisabled();
  });

  it('disables stake button when pool is inactive', () => {
    const inactivePool: StakePool = {
      ...mockPool,
      active: false,
    };

    render(
      <PoolCard
        pool={inactivePool}
        onStake={mockOnStake}
        isUserPosition={false}
      />
    );

    expect(screen.getByText('Inactive')).toBeInTheDocument();
    const stakeButton = screen.getByText('Stake');
    expect(stakeButton).toBeDisabled();
  });

  it('shows reward multiplier when greater than 1x', () => {
    const userStakeWithMultiplier: UserStake = {
      ...mockUserStake,
      totalMultiplier: 1500n, // 1.5x multiplier
    };

    render(
      <PoolCard
        pool={mockPool}
        userStake={userStakeWithMultiplier}
        currentRewards={2500000000000000000n}
        canUnstake={true}
        timeUntilUnlock={0}
        onStake={mockOnStake}
        onUnstake={mockOnUnstake}
        isUserPosition={true}
      />
    );

    expect(screen.getByText('Reward multiplier: 1.50x')).toBeInTheDocument();
  });

  it('shows real-time indicator when provided', () => {
    render(
      <PoolCard
        pool={mockPool}
        userStake={mockUserStake}
        currentRewards={2500000000000000000n}
        canUnstake={true}
        timeUntilUnlock={0}
        onStake={mockOnStake}
        onUnstake={mockOnUnstake}
        isUserPosition={true}
        showRealtimeIndicator={true}
      />
    );

    // Check for real-time indicator (animated dot)
    const realtimeIndicator = document.querySelector('.animate-pulse');
    expect(realtimeIndicator).toBeInTheDocument();
  });

  it('calculates and displays APY correctly', () => {
    render(
      <PoolCard
        pool={mockPool}
        onStake={mockOnStake}
        isUserPosition={false}
      />
    );

    // APY calculation: (1 token/day * 365 days) / 1000 total staked * 100 = 36.5%
    expect(screen.getByText('36.50%')).toBeInTheDocument();
  });

  it('shows staked NFT details with truncation for many NFTs', () => {
    const nftPool: StakePool = {
      ...mockPool,
      poolType: PoolType.NFT,
    };

    const nftUserStake: UserStake = {
      ...mockUserStake,
      amount: 0n,
      nftTokenIds: [1n, 2n, 3n, 4n, 5n, 6n, 7n], // More than 5 NFTs
    };

    const mockNFTStakes = Array.from({ length: 7 }, (_, i) => ({
      tokenId: BigInt(i + 1),
      multiplier: 1200n,
      stakingTime: BigInt(Date.now() / 1000),
      isStaked: true,
    }));

    render(
      <PoolCard
        pool={nftPool}
        userStake={nftUserStake}
        currentRewards={2500000000000000000n}
        canUnstake={true}
        timeUntilUnlock={0}
        nftStakes={mockNFTStakes}
        onStake={mockOnStake}
        onUnstake={mockOnUnstake}
        isUserPosition={true}
      />
    );

    // Should show first 5 NFTs and "+2 more"
    expect(screen.getByText('#1')).toBeInTheDocument();
    expect(screen.getByText('#5')).toBeInTheDocument();
    expect(screen.getByText('+2 more')).toBeInTheDocument();
  });
});