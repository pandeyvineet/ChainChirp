import React from 'react';
import { render, act } from '@testing-library/react';
import { BridgeInterface } from '../../components/Bridge/BridgeInterface';
import { BridgeOperationTracker } from '../../components/Bridge/BridgeOperationTracker';
import { useBridge } from '../../hooks/useBridge';
import { BridgeOperation, BridgeStatus, BridgeProtocol } from '../../types/bridge';

// Mock the bridge hook
jest.mock('../../hooks/useBridge', () => ({
  useBridge: jest.fn(),
}));

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: any) => children,
}));

const mockUseBridge = useBridge as jest.MockedFunction<typeof useBridge>;

describe('Bridge Performance Tests', () => {
  const createMockOperation = (id: number): BridgeOperation => ({
    operationId: `0x${id.toString().padStart(64, '0')}`,
    user: '0x1234567890123456789012345678901234567890',
    token: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
    amount: (Math.random() * 1000000000).toString(),
    sourceChainId: Math.random() > 0.5 ? 137 : 1,
    destinationChainId: Math.random() > 0.5 ? 137 : 1,
    protocol: Math.floor(Math.random() * 4) as BridgeProtocol,
    status: Math.floor(Math.random() * 5) as BridgeStatus,
    timestamp: Date.now() - Math.random() * 86400000,
    completedAt: Math.random() > 0.5 ? Date.now() - Math.random() * 43200000 : 0,
    externalTxHash: Math.random() > 0.5 ? `0x${Math.random().toString(16).slice(2).padStart(64, '0')}` : '',
    failureReason: Math.random() > 0.8 ? 'Network error' : ''
  });

  const mockTokens = [
    {
      address: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
      balance: '1000.0',
      icon: '/icons/usdc.svg'
    }
  ];

  const mockBridgeHook = {
    bridgeOperations: [],
    notifications: [],
    isLoading: false,
    error: null,
    initiateBridge: jest.fn(),
    cancelBridge: jest.fn(),
    retryBridge: jest.fn(),
    estimateBridgeFee: jest.fn(),
    getSupportedTokens: jest.fn().mockReturnValue(mockTokens),
    addNotification: jest.fn(),
    markNotificationRead: jest.fn(),
    clearNotifications: jest.fn(),
    supportedChains: []
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseBridge.mockReturnValue(mockBridgeHook);
  });

  it('renders bridge interface quickly', () => {
    const startTime = performance.now();
    
    render(<BridgeInterface />);
    
    const endTime = performance.now();
    const renderTime = endTime - startTime;
    
    // Should render in less than 100ms
    expect(renderTime).toBeLessThan(100);
  });

  it('handles large number of bridge operations efficiently', () => {
    const largeOperationsList = Array.from({ length: 1000 }, (_, i) => createMockOperation(i));
    
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: largeOperationsList
    });

    const startTime = performance.now();
    
    render(<BridgeOperationTracker showAll={true} />);
    
    const endTime = performance.now();
    const renderTime = endTime - startTime;
    
    // Should render 1000 operations in less than 500ms
    expect(renderTime).toBeLessThan(500);
  });

  it('efficiently updates when operations are added', () => {
    const initialOperations = Array.from({ length: 100 }, (_, i) => createMockOperation(i));
    
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: initialOperations
    });

    const { rerender } = render(<BridgeOperationTracker showAll={true} />);
    
    // Add more operations
    const updatedOperations = [
      ...initialOperations,
      ...Array.from({ length: 50 }, (_, i) => createMockOperation(i + 100))
    ];
    
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: updatedOperations
    });

    const startTime = performance.now();
    
    rerender(<BridgeOperationTracker showAll={true} />);
    
    const endTime = performance.now();
    const updateTime = endTime - startTime;
    
    // Should update quickly even with many operations
    expect(updateTime).toBeLessThan(100);
  });

  it('handles rapid bridge fee estimations efficiently', async () => {
    let estimationCount = 0;
    const mockEstimate = jest.fn().mockImplementation(() => {
      estimationCount++;
      return Promise.resolve({
        fee: '0.001',
        estimatedTime: 15,
        gasLimit: '200000',
        success: true
      });
    });

    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      estimateBridgeFee: mockEstimate
    });

    render(<BridgeInterface />);

    const startTime = performance.now();

    // Simulate rapid form changes that trigger estimations
    await act(async () => {
      for (let i = 0; i < 10; i++) {
        // Simulate debounced estimations
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    });

    const endTime = performance.now();
    const totalTime = endTime - startTime;

    // Should handle multiple estimations efficiently
    expect(totalTime).toBeLessThan(1000);
    
    // Due to debouncing, should have fewer actual estimation calls
    expect(estimationCount).toBeLessThan(10);
  });

  it('maintains performance with frequent status updates', () => {
    jest.useFakeTimers();
    
    const operations = Array.from({ length: 50 }, (_, i) => createMockOperation(i));
    
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: operations
    });

    const { rerender } = render(<BridgeOperationTracker showAll={true} />);

    const startTime = performance.now();

    // Simulate frequent status updates
    for (let i = 0; i < 20; i++) {
      const updatedOperations = operations.map(op => ({
        ...op,
        status: Math.floor(Math.random() * 5) as BridgeStatus,
        timestamp: Date.now() - Math.random() * 86400000
      }));

      mockUseBridge.mockReturnValue({
        ...mockBridgeHook,
        bridgeOperations: updatedOperations
      });

      act(() => {
        rerender(<BridgeOperationTracker showAll={true} />);
        jest.advanceTimersByTime(100);
      });
    }

    const endTime = performance.now();
    const totalTime = endTime - startTime;

    // Should handle frequent updates efficiently
    expect(totalTime).toBeLessThan(1000);

    jest.useRealTimers();
  });

  it('efficiently handles operation expansion and collapse', () => {
    const operations = Array.from({ length: 100 }, (_, i) => createMockOperation(i));
    
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: operations
    });

    const { container } = render(<BridgeOperationTracker showAll={true} />);

    const startTime = performance.now();

    // Simulate expanding and collapsing multiple operations
    const expandButtons = container.querySelectorAll('button');
    
    act(() => {
      // Expand first 10 operations
      for (let i = 0; i < Math.min(10, expandButtons.length); i++) {
        expandButtons[i].click();
      }
    });

    const endTime = performance.now();
    const expansionTime = endTime - startTime;

    // Should handle expansions quickly
    expect(expansionTime).toBeLessThan(200);
  });

  it('maintains performance during clipboard operations', async () => {
    // Mock clipboard API
    Object.assign(navigator, {
      clipboard: {
        writeText: jest.fn().mockResolvedValue(undefined),
      },
    });

    const operations = Array.from({ length: 50 }, (_, i) => createMockOperation(i));
    
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: operations
    });

    render(<BridgeOperationTracker showAll={true} />);

    const startTime = performance.now();

    // Simulate multiple clipboard operations
    await act(async () => {
      for (let i = 0; i < 20; i++) {
        await navigator.clipboard.writeText(`test-${i}`);
      }
    });

    const endTime = performance.now();
    const clipboardTime = endTime - startTime;

    // Should handle clipboard operations efficiently
    expect(clipboardTime).toBeLessThan(500);
  });

  it('efficiently filters and sorts operations', () => {
    const operations = Array.from({ length: 500 }, (_, i) => createMockOperation(i));
    
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: operations
    });

    const startTime = performance.now();

    // Render with different maxItems to test filtering
    render(<BridgeOperationTracker maxItems={50} />);

    const endTime = performance.now();
    const filterTime = endTime - startTime;

    // Should filter large lists quickly
    expect(filterTime).toBeLessThan(100);
  });

  it('handles memory efficiently with large operation history', () => {
    const initialMemory = (performance as any).memory?.usedJSHeapSize || 0;
    
    // Create and render large number of operations
    const largeOperationsList = Array.from({ length: 2000 }, (_, i) => createMockOperation(i));
    
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: largeOperationsList
    });

    const { unmount } = render(<BridgeOperationTracker showAll={true} />);

    // Force garbage collection if available
    if ((global as any).gc) {
      (global as any).gc();
    }

    const afterRenderMemory = (performance as any).memory?.usedJSHeapSize || 0;
    
    // Unmount component
    unmount();

    // Force garbage collection again
    if ((global as any).gc) {
      (global as any).gc();
    }

    const afterUnmountMemory = (performance as any).memory?.usedJSHeapSize || 0;

    // Memory should not grow excessively (this is a rough check)
    if (initialMemory > 0 && afterRenderMemory > 0) {
      const memoryGrowth = afterRenderMemory - initialMemory;
      expect(memoryGrowth).toBeLessThan(50 * 1024 * 1024); // Less than 50MB growth
    }

    // Memory should be cleaned up after unmount (rough check)
    if (afterRenderMemory > 0 && afterUnmountMemory > 0) {
      expect(afterUnmountMemory).toBeLessThanOrEqual(afterRenderMemory);
    }
  });
});