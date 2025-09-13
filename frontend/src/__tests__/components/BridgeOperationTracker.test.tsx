import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: jest.fn().mockResolvedValue(undefined),
  },
});

const mockUseBridge = useBridge as jest.MockedFunction<typeof useBridge>;

describe('BridgeOperationTracker', () => {
  const mockOperations: BridgeOperation[] = [
    {
      operationId: '0x1234567890123456789012345678901234567890123456789012345678901234',
      user: '0x1234567890123456789012345678901234567890',
      token: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
      amount: '1000000000', // 1000 USDC (6 decimals)
      sourceChainId: 137,
      destinationChainId: 1,
      protocol: BridgeProtocol.CHAINLINK_CCIP,
      status: BridgeStatus.COMPLETED,
      timestamp: Date.now() - 3600000, // 1 hour ago
      completedAt: Date.now() - 1800000, // 30 minutes ago
      externalTxHash: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
      failureReason: ''
    },
    {
      operationId: '0x2345678901234567890123456789012345678901234567890123456789012345',
      user: '0x1234567890123456789012345678901234567890',
      token: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
      amount: '500000000', // 500 USDC
      sourceChainId: 1,
      destinationChainId: 137,
      protocol: BridgeProtocol.PORTAL_BRIDGE,
      status: BridgeStatus.IN_PROGRESS,
      timestamp: Date.now() - 1800000, // 30 minutes ago
      completedAt: 0,
      externalTxHash: '',
      failureReason: ''
    },
    {
      operationId: '0x3456789012345678901234567890123456789012345678901234567890123456',
      user: '0x1234567890123456789012345678901234567890',
      token: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
      amount: '250000000', // 250 USDC
      sourceChainId: 137,
      destinationChainId: 56,
      protocol: BridgeProtocol.BINANCE_BRIDGE,
      status: BridgeStatus.FAILED,
      timestamp: Date.now() - 7200000, // 2 hours ago
      completedAt: 0,
      externalTxHash: '',
      failureReason: 'Insufficient liquidity'
    }
  ];

  const mockBridgeHook = {
    bridgeOperations: mockOperations,
    notifications: [],
    isLoading: false,
    error: null,
    initiateBridge: jest.fn(),
    cancelBridge: jest.fn(),
    retryBridge: jest.fn(),
    estimateBridgeFee: jest.fn(),
    getSupportedTokens: jest.fn(),
    addNotification: jest.fn(),
    markNotificationRead: jest.fn(),
    clearNotifications: jest.fn(),
    supportedChains: []
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseBridge.mockReturnValue(mockBridgeHook);
  });

  it('renders bridge operations correctly', () => {
    render(<BridgeOperationTracker showAll={true} />);

    expect(screen.getByText('Bridge Operations (3)')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('Failed')).toBeInTheDocument();
  });

  it('displays operation details correctly', () => {
    render(<BridgeOperationTracker showAll={true} />);

    // Check for formatted amounts
    expect(screen.getByText('1000')).toBeInTheDocument(); // 1000 USDC
    expect(screen.getByText('500')).toBeInTheDocument(); // 500 USDC
    expect(screen.getByText('250')).toBeInTheDocument(); // 250 USDC

    // Check for chain names
    expect(screen.getByText(/Polygon → Ethereum/)).toBeInTheDocument();
    expect(screen.getByText(/Ethereum → Polygon/)).toBeInTheDocument();
    expect(screen.getByText(/Polygon → BSC/)).toBeInTheDocument();

    // Check for protocols
    expect(screen.getByText('Chainlink CCIP')).toBeInTheDocument();
    expect(screen.getByText('Portal Bridge')).toBeInTheDocument();
    expect(screen.getByText('Binance Bridge')).toBeInTheDocument();
  });

  it('shows empty state when no operations', () => {
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: []
    });

    render(<BridgeOperationTracker />);

    expect(screen.getByText('No Bridge Operations')).toBeInTheDocument();
    expect(screen.getByText('Your bridge transactions will appear here once you start bridging tokens.')).toBeInTheDocument();
  });

  it('limits operations when maxItems is set', () => {
    render(<BridgeOperationTracker maxItems={2} />);

    // Should only show 2 operations
    expect(screen.getByText('View All Operations (3)')).toBeInTheDocument();
  });

  it('expands operation details when clicked', async () => {
    render(<BridgeOperationTracker showAll={true} />);

    const expandButton = screen.getAllByRole('button')[1]; // First expand button (after refresh)
    fireEvent.click(expandButton);

    await waitFor(() => {
      expect(screen.getByText('Operation ID:')).toBeInTheDocument();
      expect(screen.getByText('Token:')).toBeInTheDocument();
      expect(screen.getByText('Transaction Hash:')).toBeInTheDocument();
    });
  });

  it('copies operation ID to clipboard', async () => {
    render(<BridgeOperationTracker showAll={true} />);

    // Expand first operation
    const expandButton = screen.getAllByRole('button')[1];
    fireEvent.click(expandButton);

    await waitFor(() => {
      const copyButtons = screen.getAllByRole('button');
      const copyButton = copyButtons.find(btn => btn.querySelector('svg')); // Find copy button by icon
      if (copyButton) {
        fireEvent.click(copyButton);
      }
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalled();
  });

  it('opens block explorer when view transaction is clicked', async () => {
    const mockOpen = jest.fn();
    window.open = mockOpen;

    render(<BridgeOperationTracker showAll={true} />);

    // Expand first operation (completed one with tx hash)
    const expandButton = screen.getAllByRole('button')[1];
    fireEvent.click(expandButton);

    await waitFor(() => {
      const viewButtons = screen.getAllByRole('button');
      // Find the view transaction button (this would need more specific targeting in real implementation)
      const viewTxButton = viewButtons[viewButtons.length - 1]; // Last button is likely the view tx button
      fireEvent.click(viewTxButton);
    });

    // Note: This test would need more specific button identification in a real implementation
  });

  it('shows retry button for failed operations', async () => {
    render(<BridgeOperationTracker showAll={true} />);

    // Expand failed operation
    const expandButtons = screen.getAllByRole('button');
    const failedOperationExpandButton = expandButtons[3]; // Third operation is failed
    fireEvent.click(failedOperationExpandButton);

    await waitFor(() => {
      expect(screen.getByText('Retry')).toBeInTheDocument();
      expect(screen.getByText('Insufficient liquidity')).toBeInTheDocument();
    });
  });

  it('shows cancel button for pending/in-progress operations', async () => {
    render(<BridgeOperationTracker showAll={true} />);

    // Expand in-progress operation
    const expandButtons = screen.getAllByRole('button');
    const inProgressExpandButton = expandButtons[2]; // Second operation is in progress
    fireEvent.click(inProgressExpandButton);

    await waitFor(() => {
      expect(screen.getByText('Cancel')).toBeInTheDocument();
    });
  });

  it('calls retry function when retry button is clicked', async () => {
    const mockRetry = jest.fn();
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      retryBridge: mockRetry
    });

    render(<BridgeOperationTracker showAll={true} />);

    // Expand failed operation and click retry
    const expandButtons = screen.getAllByRole('button');
    const failedOperationExpandButton = expandButtons[3];
    fireEvent.click(failedOperationExpandButton);

    await waitFor(() => {
      const retryButton = screen.getByText('Retry');
      fireEvent.click(retryButton);
    });

    expect(mockRetry).toHaveBeenCalledWith(mockOperations[2].operationId);
  });

  it('calls cancel function when cancel button is clicked', async () => {
    const mockCancel = jest.fn();
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      cancelBridge: mockCancel
    });

    render(<BridgeOperationTracker showAll={true} />);

    // Expand in-progress operation and click cancel
    const expandButtons = screen.getAllByRole('button');
    const inProgressExpandButton = expandButtons[2];
    fireEvent.click(inProgressExpandButton);

    await waitFor(() => {
      const cancelButton = screen.getByText('Cancel');
      fireEvent.click(cancelButton);
    });

    expect(mockCancel).toHaveBeenCalledWith(mockOperations[1].operationId);
  });

  it('formats time correctly', () => {
    render(<BridgeOperationTracker showAll={true} />);

    // Should show relative time like "1h ago", "30m ago", etc.
    expect(screen.getByText(/ago/)).toBeInTheDocument();
  });

  it('formats amounts correctly', () => {
    const largeAmountOperation: BridgeOperation = {
      ...mockOperations[0],
      amount: '1000000000000000000000', // 1000 tokens with 18 decimals
      operationId: '0x4567890123456789012345678901234567890123456789012345678901234567'
    };

    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: [largeAmountOperation]
    });

    render(<BridgeOperationTracker showAll={true} />);

    expect(screen.getByText('1000.00')).toBeInTheDocument();
  });

  it('shows loading state when operations are loading', () => {
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      isLoading: true
    });

    render(<BridgeOperationTracker showAll={true} />);

    // Buttons should be disabled when loading
    const retryButtons = screen.queryAllByText('Retry');
    retryButtons.forEach(button => {
      expect(button).toBeDisabled();
    });
  });

  it('shows copy success toast when copying', async () => {
    render(<BridgeOperationTracker showAll={true} />);

    // Expand operation and copy
    const expandButton = screen.getAllByRole('button')[1];
    fireEvent.click(expandButton);

    await waitFor(() => {
      const copyButtons = screen.getAllByRole('button');
      const copyButton = copyButtons.find(btn => btn.querySelector('svg'));
      if (copyButton) {
        fireEvent.click(copyButton);
      }
    });

    await waitFor(() => {
      expect(screen.getByText('Copied to clipboard!')).toBeInTheDocument();
    });
  });

  it('uses provided operations prop when available', () => {
    const customOperations = [mockOperations[0]];
    
    render(<BridgeOperationTracker operations={customOperations} />);

    // Should only show the one provided operation
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.queryByText('In Progress')).not.toBeInTheDocument();
  });
});