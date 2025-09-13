import { useState, useEffect, useCallback } from 'react';
import { DecentralSocialSDK } from '../../DecentralSocialSDK';
import { Post, CreatePostRequest, GetPostsRequest, PostsResponse } from '../../types/content';

export interface UsePostsOptions extends GetPostsRequest {
  autoRefresh?: boolean;
  refreshInterval?: number;
}

export interface UsePostsReturn {
  posts: Post[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  createPost: (request: CreatePostRequest) => Promise<Post>;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  engage: (postId: string, type: 'like' | 'share' | 'comment', metadata?: any) => Promise<void>;
}

export function usePosts(sdk: DecentralSocialSDK, options: UsePostsOptions = {}): UsePostsReturn {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);

  const loadPosts = useCallback(async (reset = false) => {
    try {
      setLoading(true);
      setError(null);

      const currentOffset = reset ? 0 : offset;
      const response = await sdk.posts.getFeed({
        ...options,
        offset: currentOffset,
        limit: options.limit || 20
      });

      if (reset) {
        setPosts(response.posts);
        setOffset(response.posts.length);
      } else {
        setPosts(prev => [...prev, ...response.posts]);
        setOffset(prev => prev + response.posts.length);
      }

      setHasMore(response.pagination.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load posts');
    } finally {
      setLoading(false);
    }
  }, [sdk, options, offset]);

  const createPost = useCallback(async (request: CreatePostRequest): Promise<Post> => {
    try {
      setError(null);
      const newPost = await sdk.posts.create(request);
      setPosts(prev => [newPost, ...prev]);
      return newPost;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create post';
      setError(errorMessage);
      throw new Error(errorMessage);
    }
  }, [sdk]);

  const loadMore = useCallback(async () => {
    if (!loading && hasMore) {
      await loadPosts(false);
    }
  }, [loading, hasMore, loadPosts]);

  const refresh = useCallback(async () => {
    setOffset(0);
    await loadPosts(true);
  }, [loadPosts]);

  const engage = useCallback(async (postId: string, type: 'like' | 'share' | 'comment', metadata?: any) => {
    try {
      setError(null);
      const result = await sdk.posts.engage(postId, { type, metadata });
      
      // Update the post in the local state
      setPosts(prev => prev.map(post => 
        post.postId === postId 
          ? { ...post, engagement: result.updatedEngagement }
          : post
      ));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to engage with post');
    }
  }, [sdk]);

  // Initial load
  useEffect(() => {
    loadPosts(true);
  }, [sdk, JSON.stringify(options)]);

  // Auto refresh
  useEffect(() => {
    if (options.autoRefresh && options.refreshInterval) {
      const interval = setInterval(refresh, options.refreshInterval);
      return () => clearInterval(interval);
    }
  }, [options.autoRefresh, options.refreshInterval, refresh]);

  return {
    posts,
    loading,
    error,
    hasMore,
    createPost,
    loadMore,
    refresh,
    engage
  };
}