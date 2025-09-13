import { renderHook, act } from '@testing-library/react';
import { useAccount, useContractRead, useContractWrite, usePrepareContractWrite, useWaitForTransaction } from 'wagmi';
import { useBridge } from '../../hooks/useBridge';
import { BridgeProtocol, BridgeStatus } from '../../types/bridge';

// Mock wagmi hooks
jest.mock('wagmi', () => ({
  useAccount: jest.fn(),
  useContractRead: jest.fn(),
  useContractWrite: jest.fn(),
  usePrepareContractWrite: jest.fn(),
  useWaitForTransaction: jest.fn(),
}));

const mockUseAccount = useAccount as jest.MockedFunction<typeof useAccount>;
const mockUseContractRead = useContractRead as jest.MockedFunction<typeof useContractRead>;
const mockUseContractWrite = useContractWrite as jest.MockedFunction<typeof useContractWrite>;
const mockUsePrepareContractWrite = usePrepareContractWrite as jest.MockedFunction<typeof usePrepareContractWrite>;
const mockUseWaitForTransaction = useWaitForTransaction as jest.MockedFunction<typeof useWaitForTransaction>;

describe('useBridge', () => {
  const mockAddress = '0x1234567890123456789012345678901234567890';
  const mockWriteContract = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockUseAccount.mockReturnValue({
      address: mockAddress,
    } as any);

    mockUseContractRead.mockReturnValue({
      data: ['0xoperation1', '0xoperation2'],
    } as any);

    mockUsePrepareContractWrite.mockReturnValue({
      config: {},
    } as any);

    mockUseContractWrite.mockReturnValue({
      data: { hash: '0xhash123' },
      write: mockWriteContract,
      isLoading: false,
    } as any);

    mockUseWaitForTransaction.mockReturnValue({
      isLoading: false,
    } as any);
  });

  it('returns correct initial state', () => {
    const { result } = renderHook(() => useBridge());

    expect(result.current.bridgeOperations).toEqual([]);
    expect(result.current.notifications).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBe(null);
  });

  it('estimates bridge fee correctly', async () => {
    const { result } = renderHook(() => useBridge());

    await act(async () => {
      const estimate = await result.current.estimateBridgeFee(
        '0xtoken123',
        '100',
        1, // Ethereum
        BridgeProtocol.CHAINLINK_CCIP
      );

      expect(estimate.success).toBe(true);
      expect(estimate.fee).toBe('0.001');
      expect(estimate.estimatedTime).toBe(15);
    });
  });

  it('estimates different fees for different protocols', async () => {
    const { result } = renderHook(() => useBridge());

    await act(async () => {
      const ccipEstimate = await result.current.estimateBridgeFee(
        '0xtoken123',
        '100',
        1,
        BridgeProtocol.CHAINLINK_CCIP
      );

      const portalEstimate = await result.current.estimateBridgeFee(
        '0xtoken123',
        '100',
        1,
        BridgeProtocol.PORTAL_BRIDGE
      );

      expect(ccipEstimate.fee).toBe('0.001');
      expect(portalEstimate.fee).toBe('0.002');
      expect(portalEstimate.estimatedTime).toBe(45);
    });
  });

  it('initiates bridge operation correctly', async () => {
    const { result } = renderHook(() => useBridge());

    const formData = {
      sourceChain: 137,
      destinationChain: 1,
      token: '0xtoken123',
      amount: '100',
      protocol: BridgeProtocol.CHAINLINK_CCIP,
      recipientAddress: ''
    };

    await act(async () => {
      const operationId = await result.current.initiateBridge(formData);
      expect(operationId).toBeDefined();
      expect(result.current.bridgeOperations).toHaveLength(1);
      expect(result.current.bridgeOperations[0].status).toBe(BridgeStatus.PENDING);
    });
  });

  it('simulates bridge status updates', async () => {
    jest.useFakeTimers();
    const { result } = renderHook(() => useBridge());

    const formData = {
      sourceChain: 137,
      destinationChain: 1,
      token: '0xtoken123',
      amount: '100',
      protocol: BridgeProtocol.CHAINLINK_CCIP,
      recipientAddress: ''
    };

    await act(async () => {
      await result.current.initiateBridge(formData);
    });

    // Fast-forward to trigger status update to IN_PROGRESS
    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(result.current.bridgeOperations[0].status).toBe(BridgeStatus.IN_PROGRESS);

    // Fast-forward to trigger status update to COMPLETED
    act(() => {
      jest.advanceTimersByTime(8000);
    });

    expect(result.current.bridgeOperations[0].status).toBe(BridgeStatus.COMPLETED);
    expect(result.current.bridgeOperations[0].externalTxHash).toBeTruthy();

    jest.useRealTimers();
  });

  it('handles bridge cancellation', async () => {
    const { result } = renderHook(() => useBridge());

    const formData = {
      sourceChain: 137,
      destinationChain: 1,
      token: '0xtoken123',
      amount: '100',
      protocol: BridgeProtocol.CHAINLINK_CCIP,
      recipientAddress: ''
    };

    await act(async () => {
      const operationId = await result.current.initiateBridge(formData);
      await result.current.cancelBridge(operationId);
    });

    expect(result.current.bridgeOperations[0].status).toBe(BridgeStatus.CANCELLED);
  });

  it('handles bridge retry', async () => {
    const { result } = renderHook(() => useBridge());

    const formData = {
      sourceChain: 137,
      destinationChain: 1,
      token: '0xtoken123',
      amount: '100',
      protocol: BridgeProtocol.CHAINLINK_CCIP,
      recipientAddress: ''
    };

    await act(async () => {
      const operationId = await result.current.initiateBridge(formData);
      
      // Manually set to failed status
      result.current.bridgeOperations[0].status = BridgeStatus.FAILED;
      result.current.bridgeOperations[0].failureReason = 'Network error';
      
      await result.current.retryBridge(operationId);
    });

    expect(result.current.bridgeOperations[0].status).toBe(BridgeStatus.PENDING);
    expect(result.current.bridgeOperations[0].failureReason).toBe('');
  });

  it('returns supported tokens for different chains', () => {
    const { result } = renderHook(() => useBridge());

    const ethereumTokens = result.current.getSupportedTokens(1);
    const polygonTokens = result.current.getSupportedTokens(137);
    const unknownChainTokens = result.current.getSupportedTokens(999);

    expect(ethereumTokens).toHaveLength(2);
    expect(ethereumTokens[0].symbol).toBe('USDC');
    expect(polygonTokens).toHaveLength(1);
    expect(unknownChainTokens).toHaveLength(0);
  });

  it('manages notifications correctly', async () => {
    const { result } = renderHook(() => useBridge());

    act(() => {
      result.current.addNotification({
        type: 'success',
        title: 'Test Notification',
        message: 'Test message',
        operationId: 'test-op'
      });
    });

    expect(result.current.notifications).toHaveLength(1);
    expect(result.current.notifications[0].read).toBe(false);

    act(() => {
      result.current.markNotificationRead(result.current.notifications[0].id);
    });

    expect(result.current.notifications[0].read).toBe(true);

    act(() => {
      result.current.clearNotifications();
    });

    expect(result.current.notifications).toHaveLength(0);
  });

  it('validates form data before bridge initiation', async () => {
    const { result } = renderHook(() => useBridge());

    const invalidFormData = {
      sourceChain: 137,
      destinationChain: 1,
      token: '',
      amount: '',
      protocol: BridgeProtocol.CHAINLINK_CCIP,
      recipientAddress: ''
    };

    await expect(result.current.initiateBridge(invalidFormData)).rejects.toThrow(
      'Missing required bridge parameters'
    );
  });

  it('handles errors during bridge initiation', async () => {
    const { result } = renderHook(() => useBridge());

    // Mock an error scenario
    const originalConsoleError = console.error;
    console.error = jest.fn();

    const formData = {
      sourceChain: 137,
      destinationChain: 1,
      token: '0xtoken123',
      amount: '100',
      protocol: BridgeProtocol.CHAINLINK_CCIP,
      recipientAddress: ''
    };

    // Simulate error by making the hook throw
    jest.spyOn(Date, 'now').mockImplementation(() => {
      throw new Error('Simulated error');
    });

    await act(async () => {
      try {
        await result.current.initiateBridge(formData);
      } catch (err) {
        expect(err).toBeInstanceOf(Error);
      }
    });

    expect(result.current.error).toBeTruthy();

    // Restore
    console.error = originalConsoleError;
    jest.restoreAllMocks();
  });

  it('returns correct supported chains', () => {
    const { result } = renderHook(() => useBridge());

    expect(result.current.supportedChains).toHaveLength(5);
    expect(result.current.supportedChains.map(c => c.name)).toContain('Ethereum');
    expect(result.current.supportedChains.map(c => c.name)).toContain('Polygon');
    expect(result.current.supportedChains.map(c => c.name)).toContain('Solana');
  });
});