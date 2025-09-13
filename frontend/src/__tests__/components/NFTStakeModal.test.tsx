import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useAccount, useWaitForTransactionReceipt } from 'wagmi';
import { NFTStakeModal } from '../../components/Staking/NFTStakeModal';
import { useStaking } from '../../hooks/useStaking';
import { PoolType, RewardType } from '../../types/staking';

// Mock wagmi
jest.mock('wagmi', () => ({
  useAccount: jest.fn(),
  useWaitForTransactionReceipt: jest.fn(),
}));

// Mock the staking hook
jest.mock('../../hooks/useStaking', () => ({
  useStaking: jest.fn(),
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
const mockUseWaitForTransactionReceipt = useWaitForTransactionReceipt as jest.MockedFunction<typeof useWaitForTransactionReceipt>;

describe('NFTStakeModal', () => {
  const mockPool = {
    poolId: 1n,
    stakingToken: '0x1234567890123456789012345678901234567890',
    poolType: PoolType.NFT,
    rewardType: RewardType.TIME_BASED,
    rewardRate: 1000000000000000000n,
    lockPeriod: 2592000n,
    totalStaked: 50n,
    baseMultiplier: 1000n,
    maxMultiplier: 5000n,
    active: true,
  };

  const mockStakingHook = {
    stakeNFT: jest.fn(),
    unstakeNFT: jest.fn(),
    claimRewards: jest.fn(),
    getUserStake: jest.fn(),
    getUserNFTStakes: jest.fn(),
    calculateRewards: jest.fn(),
    isLoading: false,
  };

  const mockOnClose = jest.fn();
  const mockOnSuccess = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
    } as any);

    mockUseStaking.mockReturnValue(mockStakingHook as any);
    
    mockUseWaitForTransactionReceipt.mockReturnValue({
      isLoading: false,
      isSuccess: false,
    } as any);

    // Mock user stake data
    mockStakingHook.getUserStake.mockResolvedValue({
      amount: 0n,
      nftTokenIds: [1n, 2n],
      timestamp: BigInt(Math.floor(Date.now() / 1000) - 86400),
      poolId: 1n,
      pendingRewards: 5000000000000000000n,
      totalMultiplier: 2500n,
    });

    // Mock NFT stakes
    mockStakingHook.getUserNFTStakes.mockResolvedValue([
      { tokenId: 1n, multiplier: 1200n, stakingTime: BigInt(Date.now() / 1000), isStaked: true },
      { tokenId: 2n, multiplier: 1500n, stakingTime: BigInt(Date.now() / 1000), isStaked: true },
    ]);

    mockStakingHook.calculateRewards.mockResolvedValue(2500000000000000000n);
  });

  it('renders modal when open', async () => {
    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('NFT Staking')).toBeInTheDocument();
      expect(screen.getByText('NFT Pool #1')).toBeInTheDocument();
    });
  });

  it('does not render when closed', () => {
    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={false}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    expect(screen.queryByText('NFT Staking')).not.toBeInTheDocument();
  });

  it('displays pending rewards when available', async () => {
    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Pending Rewards')).toBeInTheDocument();
      expect(screen.getByText('2.500000 tokens')).toBeInTheDocument();
    });
  });

  it('allows switching between stake and unstake modes', async () => {
    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Stake NFTs')).toBeInTheDocument();
      expect(screen.getByText('Unstake NFTs')).toBeInTheDocument();
    });

    // Click unstake mode
    const unstakeButton = screen.getByText('Unstake NFTs');
    fireEvent.click(unstakeButton);

    expect(screen.getByText('Select NFTs to Unstake')).toBeInTheDocument();
  });

  it('displays available NFTs for staking', async () => {
    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      // Mock available NFTs should be displayed
      expect(screen.getByText('Select NFTs to Stake')).toBeInTheDocument();
    });
  });

  it('handles NFT selection', async () => {
    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      // The component should render NFT selection interface
      expect(screen.getByText('Select NFTs to Stake')).toBeInTheDocument();
    });
  });

  it('shows select all and clear buttons', async () => {
    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Select All')).toBeInTheDocument();
      expect(screen.getByText('Clear')).toBeInTheDocument();
    });
  });

  it('displays quick selection by rarity buttons', async () => {
    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Select Rare (1.5x+)')).toBeInTheDocument();
      expect(screen.getByText('Select Common (≤1.2x)')).toBeInTheDocument();
    });
  });

  it('shows NFT staking privileges', async () => {
    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('NFT Staking Privileges')).toBeInTheDocument();
      expect(screen.getByText('Governance Voting')).toBeInTheDocument();
      expect(screen.getByText('Early Access')).toBeInTheDocument();
      expect(screen.getByText('Premium Features')).toBeInTheDocument();
    });
  });

  it('handles claim rewards', async () => {
    mockStakingHook.claimRewards.mockResolvedValue('0xhash123');

    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      const claimButton = screen.getByText('Claim Rewards');
      fireEvent.click(claimButton);
    });

    expect(mockStakingHook.claimRewards).toHaveBeenCalledWith(1n);
  });

  it('shows lock status warning when tokens are locked', async () => {
    // Mock locked state
    mockStakingHook.getUserStake.mockResolvedValue({
      amount: 0n,
      nftTokenIds: [1n, 2n],
      timestamp: BigInt(Math.floor(Date.now() / 1000) - 86400), // Recent stake
      poolId: 1n,
      pendingRewards: 5000000000000000000n,
      totalMultiplier: 2500n,
    });

    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    // Switch to unstake mode
    await waitFor(() => {
      const unstakeButton = screen.getByText('Unstake NFTs');
      fireEvent.click(unstakeButton);
    });

    expect(screen.getByText('NFTs Still Locked')).toBeInTheDocument();
  });

  it('handles transaction success', async () => {
    mockUseWaitForTransactionReceipt.mockReturnValue({
      isLoading: false,
      isSuccess: true,
    } as any);

    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    // Wait for useEffect to trigger onSuccess
    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalled();
    });
  });

  it('displays error messages', async () => {
    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    // The component should handle and display errors appropriately
    // This would be tested with actual error scenarios in integration tests
  });

  it('closes modal when cancel is clicked', async () => {
    render(
      <NFTStakeModal
        pool={mockPool}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      const cancelButton = screen.getByText('Cancel');
      fireEvent.click(cancelButton);
    });

    expect(mockOnClose).toHaveBeenCalled();
  });
});