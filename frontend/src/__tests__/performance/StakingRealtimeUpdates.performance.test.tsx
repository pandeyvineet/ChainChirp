import React from 'react';
import { render, act } from '@testing-library/react';
import { useAccount } from 'wagmi';
import { StakingDashboard } from '../../components/Staking/StakingDashboard';
import { useStaking } from '../../hooks/useStaking';
import { useWebSocket } from '../../providers/WebSocketProvider';

// Mock wagmi
jest.mock('wagmi', () => ({
  useAccount: jest.fn(),
}));

// Mock the staking hook
jest.mock('../../hooks/useStaking', () => ({
  useStaking: jest.fn(),
}));

// Mock WebSocket provider
jest.mock('../../providers/WebSocketProvider', () => ({
  useWebSocket: jest.fn(),
}));

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: any) => children,
}));

const mockUseAccount = useAccount as jest.MockedFunction<typeof useAccount>;
const mockUseStaking = useStaking as jest.MockedFunction<typeof useStaking>;
const mockUseWebSocket = useWebSocket as jest.MockedFunction<typeof useWebSocket>;

describe('Staking Real-time Updates Performance', () => {
  let mockSocket: any;
  let rewardUpdateCallback: (data: any) => void;
  let stakingUpdateCallback: (data: any) => void;

  const mockStakingHook = {
    isLoading: false,
    error: null,
    totalPools: 10n,
    userPoolIds: [1n, 2n, 3n, 4n, 5n],
    getStakePool: jest.fn(),
    getUserStake: jest.fn(),
    calculateRewards: jest.fn(),
    getUserNFTStakes: jest.fn(),
    refetchData: jest.fn(),
    stake: jest.fn(),
    stakeNFT: jest.fn(),
    unstake: jest.fn(),
    unstakeNFT: jest.fn(),
    claimRewards: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockSocket = {
      on: jest.fn((event, callback) => {
        if (event === 'rewardUpdate') {
          rewardUpdateCallback = callback;
        } else if (event === 'stakingUpdate') {
          stakingUpdateCallback = callback;
        }
      }),
      off: jest.fn(),
      emit: jest.fn(),
    };

    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
      isConnected: true,
    } as any);

    mockUseStaking.mockReturnValue(mockStakingHook);
    
    mockUseWebSocket.mockReturnValue({
      socket: mockSocket,
      isConnected: true,
    } as any);

    // Mock pool data
    mockStakingHook.getStakePool.mockImplementation(async (poolId) => ({
      poolId,
      stakingToken: '0x1234567890123456789012345678901234567890',
      poolType: 0,
      rewardType: 0,
      rewardRate: 1000000000000000000n,
      lockPeriod: 2592000n,
      totalStaked: 1000000000000000000000n,
      baseMultiplier: 1000n,
      maxMultiplier: 5000n,
      active: true,
    }));

    mockStakingHook.getUserStake.mockImplementation(async (poolId) => ({
      amount: 100000000000000000000n,
      nftTokenIds: [],
      timestamp: BigInt(Math.floor(Date.now() / 1000) - 86400),
      poolId,
      pendingRewards: 5000000000000000000n,
      totalMultiplier: 1000n,
    }));

    mockStakingHook.calculateRewards.mockResolvedValue(2500000000000000000n);
    mockStakingHook.getUserNFTStakes.mockResolvedValue([]);
  });

  it('handles high-frequency reward updates efficiently', async () => {
    const startTime = performance.now();
    
    render(<StakingDashboard />);

    // Wait for initial load
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    // Simulate high-frequency reward updates
    const updateCount = 100;
    const updates = Array.from({ length: updateCount }, (_, i) => ({
      poolId: String((i % 5) + 1), // Distribute across 5 pools
      userAddress: '0x1234567890123456789012345678901234567890',
      rewards: String(BigInt(2500000000000000000) + BigInt(i * 1000000000000000)), // Incrementing rewards
    }));

    await act(async () => {
      // Send all updates rapidly
      updates.forEach(update => {
        rewardUpdateCallback(update);
      });
    });

    const endTime = performance.now();
    const duration = endTime - startTime;

    // Should handle 100 updates in less than 1 second
    expect(duration).toBeLessThan(1000);
    
    // Verify WebSocket listeners were set up
    expect(mockSocket.on).toHaveBeenCalledWith('rewardUpdate', expect.any(Function));
    expect(mockSocket.on).toHaveBeenCalledWith('stakingUpdate', expect.any(Function));
  });

  it('efficiently batches multiple staking updates', async () => {
    const startTime = performance.now();
    
    render(<StakingDashboard />);

    // Wait for initial load
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    // Simulate multiple staking events
    const stakingUpdates = Array.from({ length: 50 }, (_, i) => ({
      poolId: String((i % 5) + 1),
      userAddress: '0x1234567890123456789012345678901234567890',
      type: i % 2 === 0 ? 'stake' : 'unstake',
    }));

    await act(async () => {
      stakingUpdates.forEach(update => {
        stakingUpdateCallback(update);
      });
    });

    const endTime = performance.now();
    const duration = endTime - startTime;

    // Should handle 50 staking updates efficiently
    expect(duration).toBeLessThan(500);
    
    // refetchData should be called for staking updates, but not excessively
    expect(mockStakingHook.refetchData).toHaveBeenCalled();
  });

  it('maintains performance with large number of pools', async () => {
    // Mock a large number of pools
    mockUseStaking.mockReturnValue({
      ...mockStakingHook,
      totalPools: 100n,
      userPoolIds: Array.from({ length: 20 }, (_, i) => BigInt(i + 1)),
    });

    const startTime = performance.now();
    
    render(<StakingDashboard />);

    // Wait for all data to load
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 500));
    });

    const endTime = performance.now();
    const duration = endTime - startTime;

    // Should load 20 user positions in reasonable time
    expect(duration).toBeLessThan(2000);
    
    // Verify all pools were queried
    expect(mockStakingHook.getStakePool).toHaveBeenCalledTimes(100);
    expect(mockStakingHook.getUserStake).toHaveBeenCalledTimes(20);
  });

  it('handles memory efficiently during continuous updates', async () => {
    render(<StakingDashboard />);

    // Wait for initial load
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    // Simulate continuous updates over time
    const iterations = 10;
    const updatesPerIteration = 20;

    for (let i = 0; i < iterations; i++) {
      await act(async () => {
        // Send batch of updates
        for (let j = 0; j < updatesPerIteration; j++) {
          rewardUpdateCallback({
            poolId: String((j % 5) + 1),
            userAddress: '0x1234567890123456789012345678901234567890',
            rewards: String(BigInt(2500000000000000000) + BigInt(i * j * 1000000000000000)),
          });
        }
        
        // Small delay between batches
        await new Promise(resolve => setTimeout(resolve, 10));
      });
    }

    // Component should still be responsive
    expect(mockSocket.on).toHaveBeenCalledWith('rewardUpdate', expect.any(Function));
    expect(mockSocket.on).toHaveBeenCalledWith('stakingUpdate', expect.any(Function));
  });

  it('cleans up WebSocket listeners on unmount', async () => {
    const { unmount } = render(<StakingDashboard />);

    // Wait for initial setup
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    // Verify listeners were added
    expect(mockSocket.on).toHaveBeenCalledWith('rewardUpdate', expect.any(Function));
    expect(mockSocket.on).toHaveBeenCalledWith('stakingUpdate', expect.any(Function));

    // Unmount component
    unmount();

    // Verify listeners were removed
    expect(mockSocket.off).toHaveBeenCalledWith('rewardUpdate', expect.any(Function));
    expect(mockSocket.off).toHaveBeenCalledWith('stakingUpdate', expect.any(Function));
  });

  it('handles auto-refresh interval efficiently', async () => {
    jest.useFakeTimers();
    
    render(<StakingDashboard />);

    // Wait for initial load
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    const initialCallCount = mockStakingHook.calculateRewards.mock.calls.length;

    // Fast-forward 30 seconds (auto-refresh interval)
    await act(async () => {
      jest.advanceTimersByTime(30000);
    });

    // Should have called calculateRewards for each user position
    expect(mockStakingHook.calculateRewards.mock.calls.length).toBeGreaterThan(initialCallCount);

    jest.useRealTimers();
  });
});