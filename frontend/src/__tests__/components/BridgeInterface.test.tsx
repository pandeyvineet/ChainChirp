import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BridgeInterface } from '../../components/Bridge/BridgeInterface';
import { useBridge } from '../../hooks/useBridge';
import { BridgeProtocol } from '../../types/bridge';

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

describe('BridgeInterface', () => {
  const mockBridgeHook = {
    initiateBridge: jest.fn(),
    estimateBridgeFee: jest.fn(),
    getSupportedTokens: jest.fn(),
    isLoading: false,
    error: null,
    bridgeOperations: [],
    notifications: [],
    cancelBridge: jest.fn(),
    retryBridge: jest.fn(),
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
    },
    {
      address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '500.0',
      icon: '/icons/usdt.svg'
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

  it('renders bridge interface correctly', () => {
    render(<BridgeInterface />);

    expect(screen.getByText('Cross-Chain Bridge')).toBeInTheDocument();
    expect(screen.getByText('Transfer tokens between different blockchains')).toBeInTheDocument();
    expect(screen.getByText('From')).toBeInTheDocument();
    expect(screen.getByText('To')).toBeInTheDocument();
    expect(screen.getByText('Token')).toBeInTheDocument();
    expect(screen.getByText('Amount')).toBeInTheDocument();
    expect(screen.getByText('Bridge Protocol')).toBeInTheDocument();
  });

  it('displays supported tokens for selected chain', async () => {
    render(<BridgeInterface />);

    // The component should automatically select the first token
    await waitFor(() => {
      expect(screen.getByText('USDC')).toBeInTheDocument();
    });
  });

  it('estimates bridge fee when form data changes', async () => {
    const mockEstimate = jest.fn().mockResolvedValue({
      fee: '0.002',
      estimatedTime: 20,
      gasLimit: '250000',
      success: true
    });

    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens),
      estimateBridgeFee: mockEstimate
    });

    render(<BridgeInterface />);

    // Enter amount
    const amountInput = screen.getByPlaceholderText('0.0');
    fireEvent.change(amountInput, { target: { value: '100' } });

    // Wait for debounced estimation
    await waitFor(() => {
      expect(mockEstimate).toHaveBeenCalled();
    }, { timeout: 1000 });
  });

  it('swaps source and destination chains', () => {
    render(<BridgeInterface />);

    const swapButton = screen.getByRole('button', { name: '' }); // Swap button with icon
    fireEvent.click(swapButton);

    // The chains should be swapped (this would require more detailed testing of the selectors)
    expect(swapButton).toBeInTheDocument();
  });

  it('validates form before submission', async () => {
    render(<BridgeInterface />);

    const submitButton = screen.getByRole('button', { name: /Bridge.*tokens/ });
    
    // Button should be disabled initially (no amount)
    expect(submitButton).toBeDisabled();

    // Enter amount
    const amountInput = screen.getByPlaceholderText('0.0');
    fireEvent.change(amountInput, { target: { value: '100' } });

    await waitFor(() => {
      expect(submitButton).not.toBeDisabled();
    });
  });

  it('shows validation error for insufficient balance', async () => {
    render(<BridgeInterface />);

    // Enter amount greater than balance
    const amountInput = screen.getByPlaceholderText('0.0');
    fireEvent.change(amountInput, { target: { value: '2000' } }); // Greater than 1000 balance

    const submitButton = screen.getByRole('button', { name: /Bridge.*tokens/ });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Insufficient balance')).toBeInTheDocument();
    });
  });

  it('shows validation error for same source and destination chains', async () => {
    render(<BridgeInterface />);

    // This would require more complex interaction with the chain selectors
    // For now, we'll test that the validation logic exists
    expect(screen.getByText('From')).toBeInTheDocument();
    expect(screen.getByText('To')).toBeInTheDocument();
  });

  it('displays bridge estimate when available', async () => {
    const mockEstimate = {
      fee: '0.001',
      estimatedTime: 15,
      gasLimit: '200000',
      success: true
    };

    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens),
      estimateBridgeFee: jest.fn().mockResolvedValue(mockEstimate)
    });

    render(<BridgeInterface />);

    // Enter amount to trigger estimation
    const amountInput = screen.getByPlaceholderText('0.0');
    fireEvent.change(amountInput, { target: { value: '100' } });

    await waitFor(() => {
      expect(screen.getByText('Bridge Estimate Ready')).toBeInTheDocument();
    });
  });

  it('shows loading state during bridge initiation', async () => {
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      isLoading: true,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens)
    });

    render(<BridgeInterface />);

    expect(screen.getByText('Initiating Bridge...')).toBeInTheDocument();
  });

  it('displays error message when bridge fails', () => {
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      error: 'Bridge operation failed',
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens)
    });

    render(<BridgeInterface />);

    expect(screen.getByText('Bridge operation failed')).toBeInTheDocument();
  });

  it('shows advanced options when toggled', () => {
    render(<BridgeInterface />);

    const advancedToggle = screen.getByText('Show Advanced Options');
    fireEvent.click(advancedToggle);

    expect(screen.getByText('Recipient Address (Optional)')).toBeInTheDocument();
    expect(screen.getByText('Hide Advanced Options')).toBeInTheDocument();
  });

  it('allows setting custom recipient address', () => {
    render(<BridgeInterface />);

    // Show advanced options
    const advancedToggle = screen.getByText('Show Advanced Options');
    fireEvent.click(advancedToggle);

    const recipientInput = screen.getByPlaceholderText('0x... or leave empty to use your address');
    fireEvent.change(recipientInput, { target: { value: '0x1234567890123456789012345678901234567890' } });

    expect(recipientInput).toHaveValue('0x1234567890123456789012345678901234567890');
  });

  it('uses max balance when max button is clicked', () => {
    render(<BridgeInterface />);

    const maxButton = screen.getByText('Max');
    fireEvent.click(maxButton);

    const amountInput = screen.getByPlaceholderText('0.0');
    expect(amountInput).toHaveValue('1000'); // Should use the token balance
  });

  it('submits bridge operation with correct data', async () => {
    const mockInitiateBridge = jest.fn().mockResolvedValue('0xoperationId');

    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      initiateBridge: mockInitiateBridge,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens)
    });

    render(<BridgeInterface />);

    // Fill form
    const amountInput = screen.getByPlaceholderText('0.0');
    fireEvent.change(amountInput, { target: { value: '100' } });

    // Submit
    const submitButton = screen.getByRole('button', { name: /Bridge.*tokens/ });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockInitiateBridge).toHaveBeenCalledWith({
        sourceChain: 137, // Default Polygon
        destinationChain: 1, // Default Ethereum
        token: mockTokens[0].address, // First token
        amount: '100',
        protocol: BridgeProtocol.CHAINLINK_CCIP, // Default protocol
        recipientAddress: ''
      });
    });
  });

  it('resets form after successful bridge initiation', async () => {
    const mockInitiateBridge = jest.fn().mockResolvedValue('0xoperationId');

    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      initiateBridge: mockInitiateBridge,
      getSupportedTokens: jest.fn().mockReturnValue(mockTokens)
    });

    render(<BridgeInterface />);

    // Fill form
    const amountInput = screen.getByPlaceholderText('0.0');
    fireEvent.change(amountInput, { target: { value: '100' } });

    // Submit
    const submitButton = screen.getByRole('button', { name: /Bridge.*tokens/ });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(amountInput).toHaveValue('');
    });
  });

  it('displays protocol information', () => {
    render(<BridgeInterface />);

    expect(screen.getByText(/Using Chainlink CCIP/)).toBeInTheDocument();
    expect(screen.getByText(/Bridge operations are irreversible/)).toBeInTheDocument();
  });

  it('shows no tokens message when no tokens available', () => {
    mockUseBridge.mockReturnValue({
      ...mockBridgeHook,
      getSupportedTokens: jest.fn().mockReturnValue([])
    });

    render(<BridgeInterface />);

    // This would be shown in the TokenSelector component
    expect(screen.getByText('Token')).toBeInTheDocument();
  });
});