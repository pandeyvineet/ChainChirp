import { renderHook, act } from '@testing-library/react';
import { useAccount, useReadContract, useWriteContract } from 'wagmi';
import { useStaking } from '../../hooks/useStaking';

// Mock wagmi hooks
jest.mock('wagmi', () => ({
  useAccount: jest.fn(),
  useReadContract: jest.fn(),
  useWriteContract: jest.fn(),
  useWaitForTransactionReceipt: jest.fn(),
}));

// Mock CONTRACT_ADDRESSES
jest.mock('../../config/wagmi', () => ({
  CONTRACT_ADDRESSES: {
    137: { // Polygon
      STAKING_MANAGER: '0x1234567890123456789012345678901234567890',
    },
  },
}));

const mockUseAccount = useAccount as jest.MockedFunction<typeof useAccount>;
const mockUseReadContract = useReadContract as jest.MockedFunction<typeof useReadContract>;
const mockUseWriteContract = useWriteContract as jest.MockedFunction<typeof useWriteContract>;

describe('useStaking', () => {
  const mockWriteContract = jest.fn();
  const mockRefetch = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockUseAccount.mockReturnValue({
      address: '0x1234567890123456789012345678901234567890',
      chainId: 137, // Polygon
    } as any);

    mockUseReadContract.mockImplementation(({ functionName }) => {
      if (functionName === 'getTotalPools') {
        return { data: 3n, refetch: mockRefetch };
      }
      if (functionName === 'getUserPoolIds') {
        return { data: [1n, 2n], refetch: mockRefetch };
      }
      return { data: undefined, refetch: mockRefetch };
    });

    mockUseWriteContract.mockReturnValue({
      writeContract: mockWriteContract,
    });
  });

  it('returns correct initial state', () => {
    const { result } = renderHook(() => useStaking());

    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBe(null);
    expect(result.current.totalPools).toBe(3n);
    expect(result.current.userPoolIds).toEqual([1n, 2n]);
  });

  it('handles stake function correctly', async () => {
    mockWriteContract.mockResolvedValue('0xhash123');

    const { result } = renderHook(() => useStaking());

    await act(async () => {
      const hash = await result.current.stake(1n, '100');
      expect(hash).toBe('0xhash123');
    });

    expect(mockWriteContract).toHaveBeenCalledWith({
      address: '0x1234567890123456789012345678901234567890',
      abi: expect.any(Array),
      functionName: 'stake',
      args: [1n, expect.any(BigInt)],
    });
  });

  it('handles stakeNFT function correctly', async () => {
    mockWriteContract.mockResolvedValue('0xhash456');

    const { result } = renderHook(() => useStaking());

    await act(async () => {
      const hash = await result.current.stakeNFT(1n, [1n, 2n, 3n]);
      expect(hash).toBe('0xhash456');
    });

    expect(mockWriteContract).toHaveBeenCalledWith({
      address: '0x1234567890123456789012345678901234567890',
      abi: expect.any(Array),
      functionName: 'stakeNFT',
      args: [1n, [1n, 2n, 3n]],
    });
  });

  it('handles unstake function correctly', async () => {
    mockWriteContract.mockResolvedValue('0xhash789');

    const { result } = renderHook(() => useStaking());

    await act(async () => {
      const hash = await result.current.unstake(1n, '50');
      expect(hash).toBe('0xhash789');
    });

    expect(mockWriteContract).toHaveBeenCalledWith({
      address: '0x1234567890123456789012345678901234567890',
      abi: expect.any(Array),
      functionName: 'unstake',
      args: [1n, expect.any(BigInt)],
    });
  });

  it('handles unstakeNFT function correctly', async () => {
    mockWriteContract.mockResolvedValue('0xhash101');

    const { result } = renderHook(() => useStaking());

    await act(async () => {
      const hash = await result.current.unstakeNFT(1n, [1n, 2n]);
      expect(hash).toBe('0xhash101');
    });

    expect(mockWriteContract).toHaveBeenCalledWith({
      address: '0x1234567890123456789012345678901234567890',
      abi: expect.any(Array),
      functionName: 'unstakeNFT',
      args: [1n, [1n, 2n]],
    });
  });

  it('handles claimRewards function correctly', async () => {
    mockWriteContract.mockResolvedValue('0xhash202');

    const { result } = renderHook(() => useStaking());

    await act(async () => {
      const hash = await result.current.claimRewards(1n);
      expect(hash).toBe('0xhash202');
    });

    expect(mockWriteContract).toHaveBeenCalledWith({
      address: '0x1234567890123456789012345678901234567890',
      abi: expect.any(Array),
      functionName: 'claimRewards',
      args: [1n],
    });
  });

  it('throws error when wallet not connected', async () => {
    mockUseAccount.mockReturnValue({
      address: undefined,
      chainId: undefined,
    } as any);

    const { result } = renderHook(() => useStaking());

    await expect(result.current.stake(1n, '100')).rejects.toThrow(
      'Wallet not connected or contract not available'
    );
  });

  it('handles contract errors correctly', async () => {
    mockWriteContract.mockRejectedValue(new Error('Contract error'));

    const { result } = renderHook(() => useStaking());

    await expect(result.current.stake(1n, '100')).rejects.toThrow('Contract error');
    expect(result.current.error).toBe('Contract error');
  });

  it('returns mock data for getStakePool', async () => {
    const { result } = renderHook(() => useStaking());

    const pool = await result.current.getStakePool(1n);
    
    expect(pool).toBeDefined();
    expect(pool?.poolId).toBe(1n);
    expect(pool?.active).toBe(true);
  });

  it('returns mock data for getUserStake', async () => {
    const { result } = renderHook(() => useStaking());

    const userStake = await result.current.getUserStake(1n);
    
    expect(userStake).toBeDefined();
    expect(userStake?.poolId).toBe(1n);
  });

  it('returns mock data for calculateRewards', async () => {
    const { result } = renderHook(() => useStaking());

    const rewards = await result.current.calculateRewards(1n);
    
    expect(rewards).toBeGreaterThan(0n);
  });

  it('returns mock data for getUserNFTStakes', async () => {
    const { result } = renderHook(() => useStaking());

    const nftStakes = await result.current.getUserNFTStakes(1n);
    
    expect(Array.isArray(nftStakes)).toBe(true);
  });

  it('refetches data correctly', () => {
    const { result } = renderHook(() => useStaking());

    act(() => {
      result.current.refetchData();
    });

    expect(mockRefetch).toHaveBeenCalledTimes(2); // Once for totalPools, once for userPoolIds
  });
});