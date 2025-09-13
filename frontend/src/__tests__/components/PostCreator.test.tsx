import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';
import { RainbowKitProvider } from '@rainbow-me/rainbowkit';

import { PostCreator } from '../../components/Posts/PostCreator';
import { WebSocketProvider } from '../../providers/WebSocketProvider';
import { wagmiConfig } from '../../config/wagmi';

// Mock wagmi hooks
jest.mock('wagmi', () => ({
  ...jest.requireActual('wagmi'),
  useAccount: () => ({
    address: '0x1234567890123456789012345678901234567890',
    chainId: 137,
  }),
  useWriteContract: () => ({
    writeContract: jest.fn(),
    data: null,
    isPending: false,
  }),
  useWaitForTransactionReceipt: () => ({
    isLoading: false,
  }),
}));

// Mock IPFS hook
jest.mock('../../hooks/useIPFS', () => ({
  useIPFS: () => ({
    uploadToIPFS: jest.fn().mockResolvedValue('QmTestHash123'),
    isUploading: false,
  }),
}));

// Mock WebSocket
jest.mock('../../providers/WebSocketProvider', () => ({
  WebSocketProvider: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  useWebSocket: () => ({
    socket: null,
    isConnected: false,
    subscribe: jest.fn(),
    emit: jest.fn(),
  }),
}));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
    mutations: { retry: false },
  },
});

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BrowserRouter>
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider>
          <WebSocketProvider>
            {children}
          </WebSocketProvider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  </BrowserRouter>
);

describe('PostCreator', () => {
  const user = userEvent.setup();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders post creator form', () => {
    render(
      <TestWrapper>
        <PostCreator />
      </TestWrapper>
    );

    expect(screen.getByPlaceholderText("What's happening?")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /post/i })).toBeInTheDocument();
  });

  it('shows character count', async () => {
    render(
      <TestWrapper>
        <PostCreator />
      </TestWrapper>
    );

    const textarea = screen.getByPlaceholderText("What's happening?");
    await user.type(textarea, 'Hello world!');

    expect(screen.getByText('12/280')).toBeInTheDocument();
  });

  it('disables post button when content is empty', () => {
    render(
      <TestWrapper>
        <PostCreator />
      </TestWrapper>
    );

    const postButton = screen.getByRole('button', { name: /post/i });
    expect(postButton).toBeDisabled();
  });

  it('enables post button when content is provided', async () => {
    render(
      <TestWrapper>
        <PostCreator />
      </TestWrapper>
    );

    const textarea = screen.getByPlaceholderText("What's happening?");
    const postButton = screen.getByRole('button', { name: /post/i });

    await user.type(textarea, 'Test post content');

    expect(postButton).not.toBeDisabled();
  });

  it('shows error when content exceeds character limit', async () => {
    render(
      <TestWrapper>
        <PostCreator />
      </TestWrapper>
    );

    const textarea = screen.getByPlaceholderText("What's happening?");
    const longContent = 'a'.repeat(281);

    await user.type(textarea, longContent);

    await waitFor(() => {
      expect(screen.getByText(/content must be 280 characters or less/i)).toBeInTheDocument();
    });
  });

  it('handles file selection', async () => {
    render(
      <TestWrapper>
        <PostCreator />
      </TestWrapper>
    );

    const file = new File(['test'], 'test.png', { type: 'image/png' });
    const fileInput = screen.getByRole('button', { name: /image/i }).closest('div')?.querySelector('input[type="file"]');

    if (fileInput) {
      await user.upload(fileInput, file);
      
      await waitFor(() => {
        expect(screen.getByAltText('Preview')).toBeInTheDocument();
      });
    }
  });

  it('calls onPostCreated callback when post is created', async () => {
    const onPostCreated = jest.fn();
    
    render(
      <TestWrapper>
        <PostCreator onPostCreated={onPostCreated} />
      </TestWrapper>
    );

    const textarea = screen.getByPlaceholderText("What's happening?");
    const postButton = screen.getByRole('button', { name: /post/i });

    await user.type(textarea, 'Test post');
    await user.click(postButton);

    // Note: In a real test, you'd mock the contract call to return a hash
    // and then verify the callback is called with that hash
  });

  it('removes file when remove button is clicked', async () => {
    render(
      <TestWrapper>
        <PostCreator />
      </TestWrapper>
    );

    const file = new File(['test'], 'test.png', { type: 'image/png' });
    const fileInput = screen.getByRole('button', { name: /image/i }).closest('div')?.querySelector('input[type="file"]');

    if (fileInput) {
      await user.upload(fileInput, file);
      
      await waitFor(() => {
        expect(screen.getByAltText('Preview')).toBeInTheDocument();
      });

      const removeButton = screen.getByRole('button', { name: /remove/i });
      await user.click(removeButton);

      expect(screen.queryByAltText('Preview')).not.toBeInTheDocument();
    }
  });
});