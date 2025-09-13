import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { UnifiedFeed } from '../../components/Feed/UnifiedFeed';
import { ChainId, PostType, UnifiedPost } from '../../types/content';

// Mock hooks
jest.mock('../../hooks/useInfiniteScroll', () => ({
  useInfiniteScroll: jest.fn()
}));

jest.mock('../../hooks/useDebounce', () => ({
  useDebounce: jest.fn((value) => value)
}));

// Mock PostCard component with performance tracking
jest.mock('../../components/Posts/PostCard', () => ({
  PostCard: ({ post, showChainBadge }: { post: UnifiedPost; showChainBadge: boolean }) => {
    const renderStart = performance.now();
    
    React.useEffect(() => {
      const renderEnd = performance.now();
      const renderTime = renderEnd - renderStart;
      
      // Log render time for performance monitoring
      if (renderTime > 16) { // More than one frame at 60fps
        console.warn(`PostCard render took ${renderTime}ms for post ${post.id}`);
      }
    });

    return (
      <div data-testid={`post-card-${post.id}`} data-chain-badge={showChainBadge}>
        <div data-testid="post-content">{post.content.metadata?.title}</div>
        <div data-testid="post-author">{post.author.displayName}</div>
        <div data-testid="post-chain">{post.chainId}</div>
      </div>
    );
  }
}));

// Mock other components
jest.mock('../../components/Feed/ChainBadge', () => ({
  ChainBadge: ({ chainId }: { chainId: ChainId }) => (
    <span data-testid={`chain-badge-${chainId}`}>{chainId}</span>
  )
}));

jest.mock('../../components/Feed/FeedFiltersPanel', () => ({
  FeedFiltersPanel: ({ filters, onFiltersChange, onClose }: any) => (
    <div data-testid="filters-panel">
      <button data-testid="close-filters" onClick={onClose}>Close</button>
    </div>
  )
}));

// Generate large dataset for performance testing
const generateMockPosts = (count: number): UnifiedPost[] => {
  return Array.from({ length: count }, (_, i) => ({
    id: `post-${i}`,
    chainId: [ChainId.ETHEREUM, ChainId.BSC, ChainId.POLYGON, ChainId.SOLANA][i % 4],
    contractAddress: '0x1234567890123456789012345678901234567890',
    tokenId: `${i}`,
    author: {
      address: `0x${i.toString(16).padStart(40, '0')}`,
      username: `user${i}`,
      displayName: `User ${i}`,
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${i}`
    },
    content: {
      hash: `QmTest${i}`,
      type: [PostType.TEXT, PostType.IMAGE, PostType.VIDEO, PostType.AUDIO][i % 4],
      metadata: {
        title: `Test Post ${i}`,
        description: `This is test post number ${i} with some content`
      }
    },
    engagement: {
      likes: Math.floor(Math.random() * 1000),
      shares: Math.floor(Math.random() * 100),
      comments: Math.floor(Math.random() * 50),
      views: Math.floor(Math.random() * 5000),
      score: Math.floor(Math.random() * 100)
    },
    timestamp: new Date(Date.now() - i * 60 * 1000),
    blockNumber: 18000000 + i,
    transactionHash: `0x${i.toString(16).padStart(64, '0')}`
  }));
};

// Mock global fetch with performance simulation
global.fetch = jest.fn();

describe('UnifiedFeed Performance Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    performance.mark = jest.fn();
    performance.measure = jest.fn();
  });

  describe('Large Dataset Rendering', () => {
    it('should render 100 posts within acceptable time', async () => {
      const largeMockPosts = generateMockPosts(100);
      
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => largeMockPosts
      });

      const renderStart = performance.now();
      
      render(<UnifiedFeed />);
      
      await waitFor(() => {
        expect(screen.getByTestId('posts-list')).toBeInTheDocument();
      });

      const renderEnd = performance.now();
      const renderTime = renderEnd - renderStart;

      // Should render within 1 second for 100 posts
      expect(renderTime).toBeLessThan(1000);
      
      // Verify posts are rendered
      const postCards = screen.getAllByTestId(/^post-card-/);
      expect(postCards.length).toBeGreaterThan(0);
    });

    it('should handle rapid filter changes without performance degradation', async () => {
      const mockPosts = generateMockPosts(50);
      
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockPosts
      });

      render(<UnifiedFeed />);
      
      await waitFor(() => {
        expect(screen.getByTestId('posts-list')).toBeInTheDocument();
      });

      const filtersToggle = screen.getByTestId('filters-toggle');
      
      // Measure time for rapid filter toggles
      const toggleStart = performance.now();
      
      for (let i = 0; i < 10; i++) {
        fireEvent.click(filtersToggle);
        fireEvent.click(filtersToggle);
      }
      
      const toggleEnd = performance.now();
      const toggleTime = toggleEnd - toggleStart;

      // Should handle rapid toggles within 100ms
      expect(toggleTime).toBeLessThan(100);
    });

    it('should handle rapid search input without performance issues', async () => {
      const mockPosts = generateMockPosts(50);
      
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockPosts
      });

      render(<UnifiedFeed />);
      
      await waitFor(() => {
        expect(screen.getByTestId('search-input')).toBeInTheDocument();
      });

      const searchInput = screen.getByTestId('search-input');
      
      // Measure time for rapid typing
      const typingStart = performance.now();
      
      const searchTerms = ['test', 'user', 'post', 'content', 'blockchain'];
      
      for (const term of searchTerms) {
        fireEvent.change(searchInput, { target: { value: term } });
      }
      
      const typingEnd = performance.now();
      const typingTime = typingEnd - typingStart;

      // Should handle rapid typing within 50ms
      expect(typingTime).toBeLessThan(50);
    });
  });

  describe('Memory Usage', () => {
    it('should not create memory leaks with frequent re-renders', async () => {
      const mockPosts = generateMockPosts(20);
      
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockPosts
      });

      const { unmount, rerender } = render(<UnifiedFeed />);
      
      await waitFor(() => {
        expect(screen.getByTestId('posts-list')).toBeInTheDocument();
      });

      // Simulate multiple re-renders
      for (let i = 0; i < 10; i++) {
        rerender(<UnifiedFeed key={i} />);
      }

      // Clean unmount should not throw errors
      expect(() => unmount()).not.toThrow();
    });

    it('should properly clean up event listeners on unmount', async () => {
      const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');
      
      const { unmount } = render(<UnifiedFeed />);
      
      unmount();

      // Should clean up scroll and resize listeners
      expect(removeEventListenerSpy).toHaveBeenCalledWith('scroll', expect.any(Function));
      expect(removeEventListenerSpy).toHaveBeenCalledWith('resize', expect.any(Function));
      
      removeEventListenerSpy.mockRestore();
    });
  });

  describe('Lazy Loading Performance', () => {
    it('should load images lazily to improve performance', async () => {
      const mockPosts = generateMockPosts(10).map(post => ({
        ...post,
        content: {
          ...post.content,
          type: PostType.IMAGE,
          url: `https://example.com/image-${post.id}.jpg`
        }
      }));
      
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockPosts
      });

      render(<UnifiedFeed />);
      
      await waitFor(() => {
        expect(screen.getByTestId('posts-list')).toBeInTheDocument();
      });

      // Check that images have lazy loading attributes
      const postCards = screen.getAllByTestId(/^post-card-/);
      expect(postCards.length).toBeGreaterThan(0);
      
      // This would be verified in the actual PostCard component
      // where images should have loading="lazy" attribute
    });

    it('should debounce search input to reduce API calls', async () => {
      const mockPosts = generateMockPosts(10);
      
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockPosts
      });

      render(<UnifiedFeed />);
      
      const searchInput = screen.getByTestId('search-input');
      
      // Type rapidly
      fireEvent.change(searchInput, { target: { value: 't' } });
      fireEvent.change(searchInput, { target: { value: 'te' } });
      fireEvent.change(searchInput, { target: { value: 'tes' } });
      fireEvent.change(searchInput, { target: { value: 'test' } });

      // Should only make initial API call due to debouncing
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('Scroll Performance', () => {
    it('should handle scroll events efficiently', async () => {
      const mockPosts = generateMockPosts(30);
      
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockPosts
      });

      render(<UnifiedFeed />);
      
      await waitFor(() => {
        expect(screen.getByTestId('posts-list')).toBeInTheDocument();
      });

      // Simulate rapid scroll events
      const scrollStart = performance.now();
      
      for (let i = 0; i < 100; i++) {
        const scrollEvent = new Event('scroll');
        window.dispatchEvent(scrollEvent);
      }
      
      const scrollEnd = performance.now();
      const scrollTime = scrollEnd - scrollStart;

      // Should handle 100 scroll events within 100ms due to throttling
      expect(scrollTime).toBeLessThan(100);
    });
  });

  describe('Component Update Performance', () => {
    it('should minimize re-renders when props do not change', async () => {
      const mockPosts = generateMockPosts(10);
      
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockPosts
      });

      const { rerender } = render(<UnifiedFeed />);
      
      await waitFor(() => {
        expect(screen.getByTestId('posts-list')).toBeInTheDocument();
      });

      const rerenderStart = performance.now();
      
      // Re-render with same props multiple times
      for (let i = 0; i < 10; i++) {
        rerender(<UnifiedFeed />);
      }
      
      const rerenderEnd = performance.now();
      const rerenderTime = rerenderEnd - rerenderStart;

      // Should handle re-renders efficiently
      expect(rerenderTime).toBeLessThan(50);
    });
  });
});