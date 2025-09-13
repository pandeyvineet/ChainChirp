import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BridgePage } from '../../pages/BridgePage';
import { useBridge } from '../../hooks/useBridge';
import { BridgeProtocol, BridgeStatus } from '../../types/bridge';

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

describe('Bridge Integration Tests', () => {
  const mockBridgeHook = {
    bridgeOperations: [],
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
    supportedChains: [
      {
        chainId: 1,
        name: 'Ethereum',
        symbol: 'ETH',
        rpcUrl: 'https://mainnet.infura.io/v3/',
        blockExplorer: 'https://etherscan.io',
        icon: '/icons/ethereum.svg',
        isTestnet: false
      },
      {
        chainId: 137,
        name: 'Polygon',
        symbol: 'MATIC',
        rpcUrl: 'https://polygon-rpc.com',
        blockExplorer: 'https://polygonscan.com',
        icon: '/icons/polygon.svg',
        isTestnet: false
      }
    ]
  };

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

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens),
      estimateBridgeFee: jest.fn().mockResolvedValue({
        fee: '0.001',
        estimatedTime: 15,
        gasLimit: '200000',
        success: true
      })
    });
  });

  it('renders bridge page with stats and interface', () => {
    render(<BridgePage />);

    expect(screen.getByText('Cross-Chain Bridge')).toBeInTheDocument();
    expect(screen.getByText('Transfer your tokens seamlessly between different blockchains')).toBeInTheDocument();
    expect(screen.getByText('Total Operations')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });

  it('displays correct stats based on bridge operations', () => {
    const mockOperations = [
      {
        operationId: '0x1',
        user: '0x123',
        token: '0x456',
        amount: '1000',
        sourceChainId: 137,
        destinationChainId: 1,
        protocol: BridgeProtocol.CHAINLINK_CCIP,
        status: BridgeStatus.COMPLETED,
        timestamp: Date.now(),
        completedAt: Date.now(),
        externalTxHash: '0x789',
        failureReason: ''
      },
      {
        operationId: '0x2',
        user: '0x123',
        token: '0x456',
        amount: '500',
        sourceChainId: 1,
        destinationChainId: 137,
        protocol: BridgeProtocol.CHAINLINK_CCIP,
        status: BridgeStatus.IN_PROGRESS,
        timestamp: Date.now(),
        completedAt: 0,
        externalTxHash: '',
        failureReason: ''
      }
    ];

    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: mockOperations,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens)
    });

    render(<BridgePage />);

    expect(screen.getByText('2')).toBeInTheDocument(); // Total operations
    expect(screen.getByText('1')).toBeInTheDocument(); // In progress
    expect(screen.getByText('1')).toBeInTheDocument(); // Completed
  });

  it('switches between bridge and history tabs', () => {
    render(<BridgePage />);

    // Initially on bridge tab
    expect(screen.getByText('Bridge Tokens')).toHaveClass('bg-white');
    expect(screen.getByText('From')).toBeInTheDocument(); // Bridge interface

    // Switch to history tab
    fireEvent.click(screen.getByText('Transaction History'));

    expect(screen.getByText('Transaction History')).toHaveClass('bg-white');
    expect(screen.getByText('No Bridge Operations')).toBeInTheDocument(); // Empty history
  });

  it('shows notification badge on history tab', () => {
    const mockNotifications = [
      {
        id: '1',
        operationId: '0x123',
        type: 'success' as const,
        title: 'Bridge Completed',
        message: 'Your bridge operation completed successfully',
        timestamp: Date.now(),
        read: false
      }
    ];

    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      notifications: mockNotifications,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens)
    });

    render(<BridgePage />);

    // Should show notification badge
    expect(screen.getByText('1')).toBeInTheDocument(); // Notification count
  });

  it('displays recent operations in sidebar when on bridge tab', () => {
    const mockOperations = [
      {
        operationId: '0x1',
        user: '0x123',
        token: '0x456',
        amount: '1000',
        sourceChainId: 137,
        destinationChainId: 1,
        protocol: BridgeProtocol.CHAINLINK_CCIP,
        status: BridgeStatus.COMPLETED,
        timestamp: Date.now(),
        completedAt: Date.now(),
        externalTxHash: '0x789',
        failureReason: ''
      }
    ];

    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: mockOperations,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens)
    });

    render(<BridgePage />);

    expect(screen.getByText('Recent Operations')).toBeInTheDocument();
  });

  it('shows supported networks in sidebar', () => {
    render(<BridgePage />);

    expect(screen.getByText('Supported Networks')).toBeInTheDocument();
    expect(screen.getByText('Ethereum')).toBeInTheDocument();
    expect(screen.getByText('Polygon')).toBeInTheDocument();
    expect(screen.getByText('BSC')).toBeInTheDocument();
    expect(screen.getByText('Arbitrum')).toBeInTheDocument();
    expect(screen.getByText('Solana')).toBeInTheDocument();
  });

  it('displays security information', () => {
    render(<BridgePage />);

    expect(screen.getByText('Security First')).toBeInTheDocument();
    expect(screen.getByText('Multi-signature validation')).toBeInTheDocument();
    expect(screen.getByText('Time-locked operations')).toBeInTheDocument();
    expect(screen.getByText('Emergency pause mechanisms')).toBeInTheDocument();
  });

  it('completes full bridge workflow', async () => {
    const mockInitiateBridge = jest.fn().mockResolvedValue('0xoperationId');
    const mockEstimate = jest.fn().mockResolvedValue({
      fee: '0.001',
      estimatedTime: 15,
      gasLimit: '200000',
      success: true
    });

    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      initiateBridge: mockInitiateBridge,
      estimateBridgeFee: mockEstimate,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens)
    });

    render(<BridgePage />);

    // Fill bridge form
    const amountInput = screen.getByPlaceholderText('0.0');
    fireEvent.change(amountInput, { target: { value: '100' } });

    // Wait for estimate
    await waitFor(() => {
      expect(mockEstimate).toHaveBeenCalled();
    });

    // Submit bridge
    const submitButton = screen.getByRole('button', { name: /Bridge.*tokens/ });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockInitiateBridge).toHaveBeenCalledWith({
        sourceChain: 137,
        destinationChain: 1,
        token: mockTokens[0].address,
        amount: '100',
        protocol: BridgeProtocol.CHAINLINK_CCIP,
        recipientAddress: ''
      });
    });
  });

  it('handles bridge errors gracefully', () => {
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      error: 'Bridge operation failed',
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens)
    });

    render(<BridgePage />);

    expect(screen.getByText('Bridge operation failed')).toBeInTheDocument();
  });

  it('shows loading state during bridge operations', () => {
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      isLoading: true,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens)
    });

    render(<BridgePage />);

    expect(screen.getByText('Initiating Bridge...')).toBeInTheDocument();
  });

  it('updates stats when operations change', () => {
    const { rerender } = render(<BridgePage />);

    // Initially no operations
    expect(screen.getByText('0')).toBeInTheDocument(); // Total operations

    // Add operations
    const mockOperations = [
      {
        operationId: '0x1',
        user: '0x123',
        token: '0x456',
        amount: '1000',
        sourceChainId: 137,
        destinationChainId: 1,
        protocol: BridgeProtocol.CHAINLINK_CCIP,
        status: BridgeStatus.COMPLETED,
        timestamp: Date.now(),
        completedAt: Date.now(),
        externalTxHash: '0x789',
        failureReason: ''
      }
    ];

    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: mockOperations,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens)
    });

    rerender(<BridgePage />);

    expect(screen.getByText('1')).toBeInTheDocument(); // Total operations updated
  });

  it('navigates to history tab from view all operations', () => {
    const mockOperations = Array.from({ length: 6 }, (_, i) => ({
      operationId: `0x${i}`,
      user: '0x123',
      token: '0x456',
      amount: '1000',
      sourceChainId: 137,
      destinationChainId: 1,
      protocol: BridgeProtocol.CHAINLINK_CCIP,
      status: BridgeStatus.COMPLETED,
      timestamp: Date.now(),
      completedAt: Date.now(),
      externalTxHash: '0x789',
      failureReason: ''
    }));

    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      bridgeOperations: mockOperations,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens)
    });

    // Mock window.location.href
    delete (window as any).location;
    window.location = { href: '' } as any;

    render(<BridgePage />);

    // Should show "View All Operations" button in recent operations
    const viewAllButton = screen.getByText(/View All Operations/);
    fireEvent.click(viewAllButton);

    expect(window.location.href).toBe('/bridge?tab=history');
  });
});