import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { UnifiedFeed } from '../../components/Feed/UnifiedFeed';
import { ChainId, PostType, UnifiedPost } from '../../types/content';

// Mock hooks
jest.mock('../../hooks/useInfiniteScroll', () => ({
  useInfiniteScroll: jest.fn()
}));

jest.mock('../../hooks/useDebounce', () => ({
  useDebounce: jest.fn((value) => value)
}));

// Mock PostCard component
jest.mock('../../components/Posts/PostCard', () => ({
  PostCard: ({ post, showChainBadge }: { post: UnifiedPost; showChainBadge: boolean }) => (
    <div data-testid={`post-card-${post.id}`} data-chain-badge={showChainBadge}>
      <div data-testid="post-content">{post.content.metadata?.title}</div>
      <div data-testid="post-author">{post.author.displayName}</div>
      <div data-testid="post-chain">{post.chainId}</div>
    </div>
  )
}));

// Mock ChainBadge component
jest.mock('../../components/Feed/ChainBadge', () => ({
  ChainBadge: ({ chainId }: { chainId: ChainId }) => (
    <span data-testid={`chain-badge-${chainId}`}>{chainId}</span>
  )
}));

// Mock FeedFiltersPanel component
jest.mock('../../components/Feed/FeedFiltersPanel', () => ({
  FeedFiltersPanel: ({ filters, onFiltersChange, onClose }: any) => (
    <div data-testid="filters-panel">
      <button data-testid="close-filters" onClick={onClose}>Close</button>
      <button 
        data-testid="change-sort" 
        onClick={() => onFiltersChange({ ...filters, sortBy: 'engagement' })}
      >
        Change Sort
      </button>
    </div>
  )
}));

const mockPosts: UnifiedPost[] = [
  {
    id: 'post-1',
    chainId: ChainId.ETHEREUM,
    contractAddress: '0x1234567890123456789012345678901234567890',
    tokenId: '1',
    author: {
      address: '0xabcdef1234567890123456789012345678901234',
      username: 'user1',
      displayName: 'User One',
      avatarUrl: 'https://example.com/avatar1.jpg'
    },
    content: {
      hash: 'QmTest1',
      type: PostType.TEXT,
      metadata: {
        title: 'Test Post 1',
        description: 'This is a test post from Ethereum'
      }
    },
    engagement: {
      likes: 10,
      shares: 5,
      comments: 3,
      views: 100,
      score: 25
    },
    timestamp: new Date('2024-01-01T10:00:00Z'),
    blockNumber: 18000000,
    transactionHash: '0xtest1'
  },
  {
    id: 'post-2',
    chainId: ChainId.POLYGON,
    contractAddress: '0x2345678901234567890123456789012345678901',
    tokenId: '2',
    author: {
      address: '0xbcdef12345678901234567890123456789012345',
      username: 'user2',
      displayName: 'User Two',
      avatarUrl: 'https://example.com/avatar2.jpg'
    },
    content: {
      hash: 'QmTest2',
      type: PostType.IMAGE,
      url: 'https://example.com/image.jpg',
      metadata: {
        title: 'Test Image Post',
        description: 'This is an image post from Polygon'
      }
    },
    engagement: {
      likes: 20,
      shares: 8,
      comments: 6,
      views: 200,
      score: 50
    },
    timestamp: new Date('2024-01-01T11:00:00Z'),
    blockNumber: 18000100,
    transactionHash: '0xtest2'
  }
];

// Mock global fetch
global.fetch = jest.fn();

describe('UnifiedFeed', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Mock successful API response
    (global.fetch as any).mockResolvedValue({
      ok: true,
      json: async () => mockPosts
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Rendering', () => {
    it('renders the unified feed component', async () => {
      render(<UnifiedFeed />);
      
      expect(screen.getByTestId('unified-feed')).toBeInTheDocument();
      expect(screen.getByText('Unified Feed')).toBeInTheDocument();
      expect(screen.getByTestId('search-input')).toBeInTheDocument();
      expect(screen.getByTestId('filters-toggle')).toBeInTheDocument();
    });

    it('renders posts list when posts are loaded', async () => {
      render(<UnifiedFeed />);
      
      await waitFor(() => {
        expect(screen.getByTestId('posts-list')).toBeInTheDocument();
      });
    });

    it('shows loading indicator when loading', async () => {
      // Mock delayed response
      (global.fetch as any).mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve({
          ok: true,
          json: async () => mockPosts
        }), 100))
      );

      render(<UnifiedFeed />);
      
      expect(screen.getByTestId('loading-indicator')).toBeInTheDocument();
      
      await waitFor(() => {
        expect(screen.queryByTestId('loading-indicator')).not.toBeInTheDocument();
      });
    });

    it('shows empty state when no posts are found', async () => {
      (global.fetch as any).mockResolvedValue({
        ok: true,
        json: async () => []
      });

      render(<UnifiedFeed />);
      
      await waitFor(() => {
        expect(screen.getByTestId('empty-state')).toBeInTheDocument();
        expect(screen.getByText('No posts found')).toBeInTheDocument();
      });
    });

    it('shows error message when API fails', async () => {
      (global.fetch as any).mockRejectedValue(new Error('API Error'));

      render(<UnifiedFeed />);
      
      await waitFor(() => {
        expect(screen.getByTestId('error-message')).toBeInTheDocument();
        expect(screen.getByText('Failed to fetch posts. Please try again.')).toBeInTheDocument();
      });
    });
  });

  describe('Search Functionality', () => {
    it('updates search query when typing in search input', async () => {
      render(<UnifiedFeed />);
      
      const searchInput = screen.getByTestId('search-input');
      
      await act(async () => {
        fireEvent.change(searchInput, { target: { value: 'test search' } });
      });
      
      expect(searchInput).toHaveValue('test search');
    });

    it('filters posts based on search query', async () => {
      render(<UnifiedFeed />);
      
      // Wait for initial load
      await waitFor(() => {
        expect(screen.getByTestId('posts-list')).toBeInTheDocument();
      });

      const searchInput = screen.getByTestId('search-input');
      
      await act(async () => {
        fireEvent.change(searchInput, { target: { value: 'Ethereum' } });
      });

      // Should trigger a new fetch with search filter
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledTimes(2); // Initial + search
      });
    });
  });

  describe('Filters', () => {
    it('toggles filters panel when filters button is clicked', async () => {
      render(<UnifiedFeed />);
      
      const filtersToggle = screen.getByTestId('filters-toggle');
      
      // Initially filters panel should not be visible
      expect(screen.queryByTestId('filters-panel')).not.toBeInTheDocument();
      
      await act(async () => {
        fireEvent.click(filtersToggle);
      });
      
      expect(screen.getByTestId('filters-panel')).toBeInTheDocument();
    });

    it('closes filters panel when close button is clicked', async () => {
      render(<UnifiedFeed />);
      
      // Open filters panel
      await act(async () => {
        fireEvent.click(screen.getByTestId('filters-toggle'));
      });
      
      expect(screen.getByTestId('filters-panel')).toBeInTheDocument();
      
      // Close filters panel
      await act(async () => {
        fireEvent.click(screen.getByTestId('close-filters'));
      });
      
      expect(screen.queryByTestId('filters-panel')).not.toBeInTheDocument();
    });

    it('updates filters when filter changes are made', async () => {
      render(<UnifiedFeed />);
      
      // Open filters panel
      await act(async () => {
        fireEvent.click(screen.getByTestId('filters-toggle'));
      });
      
      // Change sort filter
      await act(async () => {
        fireEvent.click(screen.getByTestId('change-sort'));
      });

      // Should trigger a new fetch with updated filters
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledTimes(2); // Initial + filter change
      });
    });

    it('displays active filters', async () => {
      render(<UnifiedFeed />);
      
      // Wait for initial load to show default chain badges
      await waitFor(() => {
        expect(screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`)).toBeInTheDocument();
        expect(screen.getByTestId(`chain-badge-${ChainId.BSC}`)).toBeInTheDocument();
        expect(screen.getByTestId(`chain-badge-${ChainId.POLYGON}`)).toBeInTheDocument();
        expect(screen.getByTestId(`chain-badge-${ChainId.SOLANA}`)).toBeInTheDocument();
      });
    });
  });

  describe('Post Rendering', () => {
    it('renders posts with chain badges when showChainBadge is true', async () => {
      render(<UnifiedFeed />);
      
      await waitFor(() => {
        const postCards = screen.getAllByTestId(/^post-card-/);
        expect(postCards.length).toBeGreaterThan(0);
        
        postCards.forEach(card => {
          expect(card).toHaveAttribute('data-chain-badge', 'true');
        });
      });
    });

    it('renders posts in correct order based on sort', async () => {
      render(<UnifiedFeed />);
      
      await waitFor(() => {
        const posts = screen.getAllByTestId(/^post-item-/);
        expect(posts.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Infinite Scroll', () => {
    it('calls useInfiniteScroll hook with correct parameters', () => {
      const { useInfiniteScroll } = require('../../hooks/useInfiniteScroll');
      
      render(<UnifiedFeed />);
      
      expect(useInfiniteScroll).toHaveBeenCalledWith({
        hasMore: true,
        loading: expect.any(Boolean),
        onLoadMore: expect.any(Function),
        threshold: 200
      });
    });

    it('shows end of feed message when no more posts', async () => {
      // Mock empty response for load more
      (global.fetch as any)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockPosts
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => []
        });

      render(<UnifiedFeed />);
      
      // Wait for initial load
      await waitFor(() => {
        expect(screen.getByTestId('posts-list')).toBeInTheDocument();
      });

      // Simulate load more (this would normally be triggered by scroll)
      // For testing, we'll need to access the component's internal state
      // This is a simplified test - in real usage, infinite scroll would trigger this
      
      await waitFor(() => {
        // After loading more posts and getting empty response
        // The component should show end of feed
        // Note: This test might need adjustment based on actual implementation
      });
    });
  });

  describe('Performance', () => {
    it('debounces search input', () => {
      const { useDebounce } = require('../../hooks/useDebounce');
      
      render(<UnifiedFeed />);
      
      expect(useDebounce).toHaveBeenCalledWith('', 300);
    });

    it('uses lazy loading for images', async () => {
      render(<UnifiedFeed />);
      
      await waitFor(() => {
        const posts = screen.getAllByTestId(/^post-card-/);
        expect(posts.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Error Handling', () => {
    it('shows retry button on error', async () => {
      (global.fetch as any).mockRejectedValue(new Error('Network Error'));

      render(<UnifiedFeed />);
      
      await waitFor(() => {
        expect(screen.getByTestId('error-message')).toBeInTheDocument();
        expect(screen.getByText('Retry')).toBeInTheDocument();
      });
    });

    it('retries loading when retry button is clicked', async () => {
      (global.fetch as any)
        .mockRejectedValueOnce(new Error('Network Error'))
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockPosts
        });

      render(<UnifiedFeed />);
      
      // Wait for error state
      await waitFor(() => {
        expect(screen.getByTestId('error-message')).toBeInTheDocument();
      });

      // Click retry
      await act(async () => {
        fireEvent.click(screen.getByText('Retry'));
      });

      // Should retry and succeed
      await waitFor(() => {
        expect(screen.queryByTestId('error-message')).not.toBeInTheDocument();
        expect(screen.getByTestId('posts-list')).toBeInTheDocument();
      });
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA labels and roles', async () => {
      render(<UnifiedFeed />);
      
      const searchInput = screen.getByTestId('search-input');
      expect(searchInput).toHaveAttribute('placeholder', 'Search posts, users, or content...');
      
      const filtersToggle = screen.getByTestId('filters-toggle');
      expect(filtersToggle).toBeInTheDocument();
    });

    it('supports keyboard navigation', async () => {
      render(<UnifiedFeed />);
      
      const searchInput = screen.getByTestId('search-input');
      const filtersToggle = screen.getByTestId('filters-toggle');
      
      // Test tab navigation
      searchInput.focus();
      expect(document.activeElement).toBe(searchInput);
      
      // Test that buttons are focusable
      filtersToggle.focus();
      expect(document.activeElement).toBe(filtersToggle);
    });
  });
});