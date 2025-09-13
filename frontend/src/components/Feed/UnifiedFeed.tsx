import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ChevronDownIcon, FunnelIcon } from '@heroicons/react/24/outline';
import { UnifiedPost, ChainId, PostType, FeedFilters, CHAIN_NAMES, CHAIN_COLORS } from '../../types/content';
import { PostCard } from '../Posts/PostCard';
import { ChainBadge } from './ChainBadge';
import { FeedFiltersPanel } from './FeedFiltersPanel';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';
import { useDebounce } from '../../hooks/useDebounce';

interface UnifiedFeedProps {
  className?: string;
}

const POSTS_PER_PAGE = 20;
const SCROLL_THRESHOLD = 200;

export const UnifiedFeed: React.FC<UnifiedFeedProps> = ({ className = '' }) => {
  const [posts, setPosts] = useState<UnifiedPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<FeedFilters>({
    chainIds: [ChainId.ETHEREUM, ChainId.BSC, ChainId.POLYGON, ChainId.SOLANA],
    postTypes: [PostType.TEXT, PostType.IMAGE, PostType.VIDEO, PostType.AUDIO],
    sortBy: 'chronological',
    timeRange: 'all'
  });

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  // Mock API call - replace with actual API integration
  const fetchPosts = useCallback(async (offset: number = 0, reset: boolean = false): Promise<UnifiedPost[]> => {
    try {
      setLoading(true);
      setError(null);

      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 500));

      // Mock data generation
      const mockPosts: UnifiedPost[] = Array.from({ length: POSTS_PER_PAGE }, (_, i) => {
        const chainIds = filters.chainIds;
        const randomChainId = chainIds[Math.floor(Math.random() * chainIds.length)];
        const postTypes = filters.postTypes;
        const randomPostType = postTypes[Math.floor(Math.random() * postTypes.length)];
        
        return {
          id: `post-${offset + i}`,
          chainId: randomChainId,
          contractAddress: '0x1234567890123456789012345678901234567890',
          tokenId: `${offset + i}`,
          author: {
            address: `0x${Math.random().toString(16).substr(2, 40)}`,
            username: `user${offset + i}`,
            displayName: `User ${offset + i}`,
            avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${offset + i}`
          },
          content: {
            hash: `Qm${Math.random().toString(36).substr(2, 44)}`,
            type: randomPostType,
            url: randomPostType !== PostType.TEXT ? `https://example.com/content/${offset + i}` : undefined,
            metadata: {
              title: `Sample ${randomPostType.toLowerCase()} post ${offset + i}`,
              description: `This is a sample ${randomPostType.toLowerCase()} post from ${CHAIN_NAMES[randomChainId]}`
            }
          },
          engagement: {
            likes: Math.floor(Math.random() * 1000),
            shares: Math.floor(Math.random() * 100),
            comments: Math.floor(Math.random() * 50),
            views: Math.floor(Math.random() * 5000),
            score: Math.floor(Math.random() * 100)
          },
          timestamp: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
          blockNumber: 18000000 + Math.floor(Math.random() * 100000),
          transactionHash: `0x${Math.random().toString(16).substr(2, 64)}`
        };
      });

      // Apply search filter
      let filteredPosts = mockPosts;
      if (debouncedSearchQuery) {
        filteredPosts = mockPosts.filter(post => 
          post.content.metadata?.title?.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
          post.content.metadata?.description?.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
          post.author.username?.toLowerCase().includes(debouncedSearchQuery.toLowerCase())
        );
      }

      // Apply sorting
      filteredPosts.sort((a, b) => {
        switch (filters.sortBy) {
          case 'engagement':
            return b.engagement.score - a.engagement.score;
          case 'trending':
            // Simple trending algorithm based on recent engagement
            const aScore = a.engagement.score * (1 / Math.max(1, (Date.now() - a.timestamp.getTime()) / (1000 * 60 * 60)));
            const bScore = b.engagement.score * (1 / Math.max(1, (Date.now() - b.timestamp.getTime()) / (1000 * 60 * 60)));
            return bScore - aScore;
          case 'chronological':
          default:
            return b.timestamp.getTime() - a.timestamp.getTime();
        }
      });

      return filteredPosts;
    } catch (err) {
      setError('Failed to fetch posts. Please try again.');
      return [];
    } finally {
      setLoading(false);
    }
  }, [filters, debouncedSearchQuery]);

  const loadMorePosts = useCallback(async () => {
    if (loading || !hasMore) return;

    const newPosts = await fetchPosts(posts.length);
    if (newPosts.length === 0) {
      setHasMore(false);
    } else {
      setPosts(prev => [...prev, ...newPosts]);
    }
  }, [fetchPosts, loading, hasMore, posts.length]);

  const refreshFeed = useCallback(async () => {
    setPosts([]);
    setHasMore(true);
    const newPosts = await fetchPosts(0, true);
    setPosts(newPosts);
    if (newPosts.length < POSTS_PER_PAGE) {
      setHasMore(false);
    }
  }, [fetchPosts]);

  // Initialize feed
  useEffect(() => {
    refreshFeed();
  }, [filters, debouncedSearchQuery]);

  // Infinite scroll hook
  useInfiniteScroll({
    hasMore,
    loading,
    onLoadMore: loadMorePosts,
    threshold: SCROLL_THRESHOLD
  });

  const filteredPosts = useMemo(() => {
    return posts.filter(post => {
      // Apply time range filter
      if (filters.timeRange !== 'all') {
        const now = Date.now();
        const postTime = post.timestamp.getTime();
        const timeRanges = {
          '24h': 24 * 60 * 60 * 1000,
          '7d': 7 * 24 * 60 * 60 * 1000,
          '30d': 30 * 24 * 60 * 60 * 1000
        };
        
        if (now - postTime > timeRanges[filters.timeRange]) {
          return false;
        }
      }

      return true;
    });
  }, [posts, filters.timeRange]);

  const handleFiltersChange = useCallback((newFilters: FeedFilters) => {
    setFilters(newFilters);
  }, []);

  return (
    <div className={`unified-feed ${className}`} data-testid="unified-feed">
      {/* Feed Header */}
      <div className="feed-header bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-4 sticky top-0 z-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Unified Feed
          </h2>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
            data-testid="filters-toggle"
          >
            <FunnelIcon className="w-4 h-4" />
            Filters
            <ChevronDownIcon className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <input
            type="text"
            placeholder="Search posts, users, or content..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-4 py-2 pl-10 pr-4 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            data-testid="search-input"
          />
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Active Filters Display */}
        <div className="flex flex-wrap gap-2 mt-3">
          {filters.chainIds.map(chainId => (
            <ChainBadge key={chainId} chainId={chainId} size="sm" />
          ))}
          {filters.sortBy !== 'chronological' && (
            <span className="px-2 py-1 text-xs font-medium bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-full">
              Sort: {filters.sortBy}
            </span>
          )}
          {filters.timeRange !== 'all' && (
            <span className="px-2 py-1 text-xs font-medium bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 rounded-full">
              {filters.timeRange}
            </span>
          )}
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <FeedFiltersPanel
          filters={filters}
          onFiltersChange={handleFiltersChange}
          onClose={() => setShowFilters(false)}
        />
      )}

      {/* Feed Content */}
      <div className="feed-content">
        {error && (
          <div className="error-message bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 m-4" data-testid="error-message">
            <p className="text-red-800 dark:text-red-200">{error}</p>
            <button
              onClick={refreshFeed}
              className="mt-2 px-3 py-1 text-sm font-medium text-red-800 dark:text-red-200 bg-red-100 dark:bg-red-800/30 rounded hover:bg-red-200 dark:hover:bg-red-800/50 transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {filteredPosts.length === 0 && !loading && !error && (
          <div className="empty-state text-center py-12" data-testid="empty-state">
            <div className="text-gray-400 dark:text-gray-600 mb-4">
              <svg className="w-16 h-16 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No posts found</h3>
            <p className="text-gray-500 dark:text-gray-400">Try adjusting your filters or search terms.</p>
          </div>
        )}

        {/* Posts List */}
        <div className="posts-list space-y-4 p-4" data-testid="posts-list">
          {filteredPosts.map((post, index) => (
            <div key={post.id} className="post-item" data-testid={`post-item-${index}`}>
              <PostCard post={post} showChainBadge={true} />
            </div>
          ))}
        </div>

        {/* Loading Indicator */}
        {loading && (
          <div className="loading-indicator flex justify-center py-8" data-testid="loading-indicator">
            <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
              <span>Loading more posts...</span>
            </div>
          </div>
        )}

        {/* End of Feed */}
        {!hasMore && filteredPosts.length > 0 && (
          <div className="end-of-feed text-center py-8 text-gray-500 dark:text-gray-400" data-testid="end-of-feed">
            <p>You've reached the end of the feed</p>
          </div>
        )}
      </div>
    </div>
  );
};