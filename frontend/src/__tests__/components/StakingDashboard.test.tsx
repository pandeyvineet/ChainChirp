import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

describe('StakingDashboard', () => {
  const mockStakingHook = {
    isLoading: false,
    error: null,
    totalPools: 3n,
    userPoolIds: [1n, 2n],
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
    mockUseStaking.mockReturnValue(mockStakingHook);
    mockUseWebSocket.mockReturnValue({
      socket: {
        on: jest.fn(),
        off: jest.fn(),
        emit: jest.fn(),
      },
      isConnected: true,
    } as any);
  });

  it('renders connect wallet message when not connected', () => {
    mockUseAccount.mockReturnValue({
      address: undefined,
      isConnected: false,
    } as any);

    render(<StakingDashboard />);

    expect(screen.getByText('Connect Your Wallet')).toBeInTheDocument();
    expect(screen.getByText('Please connect your wallet to view your staking positions and available pools.')).toBeInTheDocument();
  });

  it('renders dashboard when wallet is connected', async () => {
    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
      isConnected: true,
    } as any);

    // Mock the async functions
    mockStakingHook.getStakePool.mockResolvedValue({
      poolId: 1n,
      stakingToken: '0x1234567890123456789012345678901234567890',
      poolType: 0, // ERC20
      rewardType: 0, // TIME_BASED
      rewardRate: 1000000000000000000n, // 1 token
      lockPeriod: 2592000n, // 30 days
      totalStaked: 1000000000000000000000n, // 1000 tokens
      baseMultiplier: 1000n,
      maxMultiplier: 5000n,
      active: true,
    });

    mockStakingHook.getUserStake.mockResolvedValue({
      amount: 100000000000000000000n, // 100 tokens
      nftTokenIds: [],
      timestamp: BigInt(Math.floor(Date.now() / 1000) - 86400),
      poolId: 1n,
      pendingRewards: 5000000000000000000n, // 5 tokens
      totalMultiplier: 1000n,
    });

    mockStakingHook.calculateRewards.mockResolvedValue(2500000000000000000n); // 2.5 tokens
    mockStakingHook.getUserNFTStakes.mockResolvedValue([]);

    render(<StakingDashboard />);

    expect(screen.getByText('Staking Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Stake your tokens and NFTs to earn rewards and unlock platform privileges')).toBeInTheDocument();
    
    // Check for stats cards
    expect(screen.getByText('Total Staked')).toBeInTheDocument();
    expect(screen.getByText('Pending Rewards')).toBeInTheDocument();
    expect(screen.getByText('Active Positions')).toBeInTheDocument();
  });

  it('shows loading state', () => {
    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
      isConnected: true,
    } as any);

    mockUseStaking.mockReturnValue({
      ...mockStakingHook,
      isLoading: true,
    });

    render(<StakingDashboard />);

    // The loading spinner should be present (though we can't easily test the LoadingSpinner component itself)
    expect(screen.getByText('Staking Dashboard')).toBeInTheDocument();
  });

  it('shows error state', () => {
    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
      isConnected: true,
    } as any);

    mockUseStaking.mockReturnValue({
      ...mockStakingHook,
      error: 'Failed to load staking data',
    });

    render(<StakingDashboard />);

    expect(screen.getByText('Error')).toBeInTheDocument();
  });

  it('shows empty state when no pools available', async () => {
    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
      isConnected: true,
    } as any);

    mockUseStaking.mockReturnValue({
      ...mockStakingHook,
      totalPools: 0n,
      userPoolIds: [],
    });

    render(<StakingDashboard />);

    await waitFor(() => {
      expect(screen.getByText('No Staking Pools Available')).toBeInTheDocument();
    });
  });

  it('handles real-time reward updates via WebSocket', async () => {
    const mockSocket = {
      on: jest.fn(),
      off: jest.fn(),
      emit: jest.fn(),
    };

    mockUseWebSocket.mockReturnValue({
      socket: mockSocket,
      isConnected: true,
    } as any);

    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
      isConnected: true,
    } as any);

    render(<StakingDashboard />);

    // Verify WebSocket event listeners are set up
    expect(mockSocket.on).toHaveBeenCalledWith('rewardUpdate', expect.any(Function));
    expect(mockSocket.on).toHaveBeenCalledWith('stakingUpdate', expect.any(Function));
  });

  it('displays enhanced stats with locked/unlocked positions', async () => {
    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
      isConnected: true,
    } as any);

    // Mock multiple positions with different lock states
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
      timestamp: poolId === 1n 
        ? BigInt(Math.floor(Date.now() / 1000) - 86400) // Locked (1 day ago)
        : BigInt(Math.floor(Date.now() / 1000) - 2592000 - 86400), // Unlocked (past lock period)
      poolId,
      pendingRewards: 5000000000000000000n,
      totalMultiplier: 1000n,
    }));

    mockStakingHook.calculateRewards.mockResolvedValue(2500000000000000000n);
    mockStakingHook.getUserNFTStakes.mockResolvedValue([]);

    render(<StakingDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Locked Positions')).toBeInTheDocument();
      expect(screen.getByText('Ready to Unstake')).toBeInTheDocument();
    });
  });

  it('handles filtering and sorting of pools', async () => {
    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
      isConnected: true,
    } as any);

    render(<StakingDashboard />);

    // Check for filter controls
    expect(screen.getByDisplayValue('All Pools')).toBeInTheDocument();
    expect(screen.getByDisplayValue('APY')).toBeInTheDocument();

    // Test filter change
    const filterSelect = screen.getByDisplayValue('All Pools');
    fireEvent.change(filterSelect, { target: { value: 'active' } });
    expect(filterSelect).toHaveValue('active');

    // Test sort change
    const sortSelect = screen.getByDisplayValue('APY');
    fireEvent.change(sortSelect, { target: { value: 'tvl' } });
    expect(sortSelect).toHaveValue('tvl');
  });

  it('toggles analytics panel', async () => {
    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
      isConnected: true,
    } as any);

    render(<StakingDashboard />);

    // Find and click analytics toggle button
    const analyticsButton = screen.getByTitle('Toggle analytics');
    fireEvent.click(analyticsButton);

    await waitFor(() => {
      expect(screen.getByText('Staking Analytics')).toBeInTheDocument();
    });
  });

  it('displays real-time indicators for live updates', async () => {
    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
      isConnected: true,
    } as any);

    mockStakingHook.getStakePool.mockResolvedValue({
      poolId: 1n,
      stakingToken: '0x1234567890123456789012345678901234567890',
      poolType: 0,
      rewardType: 0,
      rewardRate: 1000000000000000000n,
      lockPeriod: 2592000n,
      totalStaked: 1000000000000000000000n,
      baseMultiplier: 1000n,
      maxMultiplier: 5000n,
      active: true,
    });

    mockStakingHook.getUserStake.mockResolvedValue({
      amount: 100000000000000000000n,
      nftTokenIds: [],
      timestamp: BigInt(Math.floor(Date.now() / 1000) - 86400),
      poolId: 1n,
      pendingRewards: 5000000000000000000n,
      totalMultiplier: 1000n,
    });

    mockStakingHook.calculateRewards.mockResolvedValue(2500000000000000000n);
    mockStakingHook.getUserNFTStakes.mockResolvedValue([]);

    render(<StakingDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Live updates')).toBeInTheDocument();
    });
  });

  it('handles refresh functionality', async () => {
    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
      isConnected: true,
    } as any);

    render(<StakingDashboard />);

    const refreshButton = screen.getByTitle('Refresh data');
    fireEvent.click(refreshButton);

    expect(mockStakingHook.refetchData).toHaveBeenCalled();
  });
});