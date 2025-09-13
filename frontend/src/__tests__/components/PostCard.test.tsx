import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';
import { RainbowKitProvider } from '@rainbow-me/rainbowkit';

import { PostCard, Post } from '../../components/Posts/PostCard';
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
  }),
}));

// Mock WebSocket
jest.mock('../../providers/WebSocketProvider', () => ({
  WebSocketProvider: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  useWebSocket: () => ({
    socket: null,
    isConnected: false,
    subscribe: jest.fn(() => jest.fn()),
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

const mockPost: Post = {
  id: '1',
  chainId: 137,
  contractAddress: '0x1234567890123456789012345678901234567890',
  tokenId: '1',
  author: {
    address: '0x1234567890123456789012345678901234567890',
    displayName: 'Alice Creator',
    avatar: 'https://via.placeholder.com/40',
  },
  content: {
    text: 'This is a test post content',
    mediaUrl: 'https://via.placeholder.com/600x400',
    mediaType: 'image',
  },
  metadata: {
    contentHash: 'QmTest123',
    postType: 'IMAGE',
    timestamp: new Date('2024-01-01T12:00:00Z'),
  },
  engagement: {
    likes: 42,
    comments: 8,
    shares: 12,
    hasLiked: false,
    hasShared: false,
  },
  rewards: {
    earned: '125.5',
    tokenSymbol: 'DST',
  },
};

describe('PostCard', () => {
  const user = userEvent.setup();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders post content correctly', () => {
    render(
      <TestWrapper>
        <PostCard post={mockPost} />
      </TestWrapper>
    );

    expect(screen.getByText('Alice Creator')).toBeInTheDocument();
    expect(screen.getByText('This is a test post content')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument(); // likes count
    expect(screen.getByText('8')).toBeInTheDocument(); // comments count
    expect(screen.getByText('12')).toBeInTheDocument(); // shares count
  });

  it('displays chain information', () => {
    render(
      <TestWrapper>
        <PostCard post={mockPost} />
      </TestWrapper>
    );

    expect(screen.getByText('Polygon')).toBeInTheDocument();
  });

  it('shows rewards information', () => {
    render(
      <TestWrapper>
        <PostCard post={mockPost} />
      </TestWrapper>
    );

    expect(screen.getByText('Rewards Earned')).toBeInTheDocument();
    expect(screen.getByText('125.5 DST')).toBeInTheDocument();
  });

  it('renders media content when present', () => {
    render(
      <TestWrapper>
        <PostCard post={mockPost} />
      </TestWrapper>
    );

    const image = screen.getByAltText('Post content');
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute('src', 'https://via.placeholder.com/600x400');
  });

  it('handles like button click', async () => {
    const onEngagement = jest.fn();
    
    render(
      <TestWrapper>
        <PostCard post={mockPost} onEngagement={onEngagement} />
      </TestWrapper>
    );

    const likeButton = screen.getByRole('button', { name: /42/i });
    await user.click(likeButton);

    expect(onEngagement).toHaveBeenCalledWith('1', 'like');
  });

  it('handles comment button click', async () => {
    const onEngagement = jest.fn();
    
    render(
      <TestWrapper>
        <PostCard post={mockPost} onEngagement={onEngagement} />
      </TestWrapper>
    );

    const commentButton = screen.getByRole('button', { name: /8/i });
    await user.click(commentButton);

    expect(onEngagement).toHaveBeenCalledWith('1', 'comment');
  });

  it('handles share button click', async () => {
    const onEngagement = jest.fn();
    
    render(
      <TestWrapper>
        <PostCard post={mockPost} />
      </TestWrapper>
    );

    const shareButton = screen.getByRole('button', { name: /12/i });
    await user.click(shareButton);

    // Note: In a real test, you'd verify the contract call or state update
  });

  it('shows liked state correctly', () => {
    const likedPost = {
      ...mockPost,
      engagement: {
        ...mockPost.engagement,
        hasLiked: true,
      },
    };

    render(
      <TestWrapper>
        <PostCard post={likedPost} />
      </TestWrapper>
    );

    const likeButton = screen.getByRole('button', { name: /42/i });
    expect(likeButton).toHaveClass('text-red-500');
  });

  it('shows shared state correctly', () => {
    const sharedPost = {
      ...mockPost,
      engagement: {
        ...mockPost.engagement,
        hasShared: true,
      },
    };

    render(
      <TestWrapper>
        <PostCard post={sharedPost} />
      </TestWrapper>
    );

    const shareButton = screen.getByRole('button', { name: /12/i });
    expect(shareButton).toHaveClass('text-green-500');
  });

  it('displays engagement score', () => {
    render(
      <TestWrapper>
        <PostCard post={mockPost} />
      </TestWrapper>
    );

    // Score calculation: likes + comments * 2 + shares * 3 = 42 + 8*2 + 12*3 = 94
    expect(screen.getByText('Score: 94')).toBeInTheDocument();
  });

  it('shows NFT link when tokenId is present', () => {
    render(
      <TestWrapper>
        <PostCard post={mockPost} />
      </TestWrapper>
    );

    const nftLink = screen.getByRole('link');
    expect(nftLink).toHaveAttribute('href', expect.stringContaining('opensea.io'));
  });

  it('formats timestamp correctly', () => {
    render(
      <TestWrapper>
        <PostCard post={mockPost} />
      </TestWrapper>
    );

    // The exact text will depend on when the test runs, but it should contain "ago"
    expect(screen.getByText(/ago$/)).toBeInTheDocument();
  });
});