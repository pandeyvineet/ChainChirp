import React, { useState, useEffect } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Heart, MessageCircle, Share2, MoreHorizontal, ExternalLink } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { useAccount, useWriteContract } from 'wagmi';

import { useWebSocket } from '../../providers/WebSocketProvider';
import { CONTRACT_ADDRESSES } from '../../config/wagmi';
import { SocialPlatformABI } from '../../abis/SocialPlatform';
import { UnifiedPost, ChainId, PostType } from '../../types/content';
import { ChainBadge } from '../Feed/ChainBadge';

// Legacy Post interface for backward compatibility
export interface Post {
  id: string;
  chainId: number;
  contractAddress: string;
  tokenId?: string;
  author: {
    address: string;
    username?: string;
    displayName?: string;
    avatar?: string;
  };
  content: {
    text?: string;
    mediaUrl?: string;
    mediaType?: 'image' | 'video' | 'audio';
  };
  metadata: {
    contentHash: string;
    postType: 'TEXT' | 'IMAGE' | 'VIDEO' | 'AUDIO';
    timestamp: Date;
  };
  engagement: {
    likes: number;
    comments: number;
    shares: number;
    hasLiked?: boolean;
    hasShared?: boolean;
  };
  rewards?: {
    earned: string;
    tokenSymbol: string;
  };
}

interface PostCardProps {
  post: Post | UnifiedPost;
  showChainBadge?: boolean;
  onEngagement?: (postId: string, type: 'like' | 'comment' | 'share') => void;
}

export const PostCard: React.FC<PostCardProps> = ({ post, showChainBadge = false, onEngagement }) => {
  const { address, chainId } = useAccount();
  const { subscribe } = useWebSocket();
  const [engagement, setEngagement] = useState(post.engagement);
  const [isEngaging, setIsEngaging] = useState(false);

  const { writeContract } = useWriteContract();

  // Helper function to check if post is UnifiedPost
  const isUnifiedPost = (p: Post | UnifiedPost): p is UnifiedPost => {
    return 'content' in p && 'type' in (p as UnifiedPost).content;
  };

  // Normalize post data for consistent rendering
  const normalizedPost = React.useMemo(() => {
    if (isUnifiedPost(post)) {
      return {
        id: post.id,
        chainId: post.chainId,
        contractAddress: post.contractAddress,
        tokenId: post.tokenId,
        author: {
          address: post.author.address,
          username: post.author.username,
          displayName: post.author.displayName,
          avatar: post.author.avatarUrl
        },
        content: {
          text: post.content.metadata?.description || post.content.metadata?.title,
          mediaUrl: post.content.url,
          mediaType: post.content.type === PostType.IMAGE ? 'image' as const :
                    post.content.type === PostType.VIDEO ? 'video' as const :
                    post.content.type === PostType.AUDIO ? 'audio' as const : undefined
        },
        metadata: {
          contentHash: post.content.hash,
          postType: post.content.type,
          timestamp: post.timestamp
        },
        engagement: {
          likes: post.engagement.likes,
          comments: post.engagement.comments,
          shares: post.engagement.shares,
          hasLiked: false, // Would need to be fetched from user state
          hasShared: false
        }
      };
    }
    return post as Post;
  }, [post]);

  // Subscribe to real-time engagement updates
  useEffect(() => {
    const unsubscribe = subscribe(`post:${post.id}:engagement`, (data) => {
      setEngagement(prev => ({
        ...prev,
        ...data,
      }));
    });

    return unsubscribe;
  }, [post.id, subscribe]);

  const handleEngagement = async (type: 'like' | 'comment' | 'share') => {
    if (!address || !chainId) {
      toast.error('Please connect your wallet');
      return;
    }

    if (isEngaging) return;

    setIsEngaging(true);

    try {
      const contractAddress = CONTRACT_ADDRESSES[chainId]?.SOCIAL_PLATFORM;
      if (!contractAddress) {
        toast.error('Contract not deployed on this network');
        return;
      }

      // Map engagement type to contract enum
      const engagementTypeMap = {
        like: 0,
        comment: 1,
        share: 2,
      };

      writeContract({
        address: contractAddress as `0x${string}`,
        abi: SocialPlatformABI,
        functionName: 'engageWithPost',
        args: [BigInt(post.id), engagementTypeMap[type]],
      });

      // Optimistic update
      setEngagement(prev => {
        const newEngagement = { ...prev };
        
        switch (type) {
          case 'like':
            newEngagement.likes += prev.hasLiked ? -1 : 1;
            newEngagement.hasLiked = !prev.hasLiked;
            break;
          case 'share':
            newEngagement.shares += prev.hasShared ? -1 : 1;
            newEngagement.hasShared = !prev.hasShared;
            break;
          case 'comment':
            // Comment handling would open a modal or navigate to post detail
            break;
        }
        
        return newEngagement;
      });

      onEngagement?.(post.id, type);

    } catch (error) {
      console.error('Error engaging with post:', error);
      toast.error('Failed to engage with post');
      
      // Revert optimistic update on error
      setEngagement(post.engagement);
    } finally {
      setIsEngaging(false);
    }
  };

  const formatAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  const getChainName = (chainId: number) => {
    const chainNames: Record<number, string> = {
      1: 'Ethereum',
      137: 'Polygon',
      80001: 'Mumbai',
      56: 'BSC',
      101: 'Solana'
    };
    return chainNames[chainId] || `Chain ${chainId}`;
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 hover:shadow-md transition-shadow"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
            {normalizedPost.author.avatar ? (
              <img
                src={normalizedPost.author.avatar}
                alt={normalizedPost.author.displayName || normalizedPost.author.address}
                className="w-10 h-10 rounded-full object-cover"
              />
            ) : (
              <span className="text-white font-medium text-sm">
                {(normalizedPost.author.displayName || normalizedPost.author.address).charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="font-medium text-gray-900 dark:text-white">
                {normalizedPost.author.displayName || formatAddress(normalizedPost.author.address)}
              </h3>
              {showChainBadge && (
                <ChainBadge chainId={normalizedPost.chainId as ChainId} size="sm" />
              )}
              {!showChainBadge && (
                <span className="text-xs px-2 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded-full">
                  {getChainName(normalizedPost.chainId)}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {formatDistanceToNow(normalizedPost.metadata.timestamp, { addSuffix: true })}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {normalizedPost.tokenId && (
            <a
              href={`https://opensea.io/assets/${normalizedPost.contractAddress}/${normalizedPost.tokenId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              title="View NFT on OpenSea"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <button className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="mb-4">
        {normalizedPost.content.text && (
          <p className="text-gray-900 dark:text-white mb-3 whitespace-pre-wrap">
            {normalizedPost.content.text}
          </p>
        )}

        {normalizedPost.content.mediaUrl && (
          <div className="rounded-lg overflow-hidden">
            {normalizedPost.content.mediaType === 'image' && (
              <img
                src={normalizedPost.content.mediaUrl}
                alt="Post content"
                className="w-full max-h-96 object-cover"
                loading="lazy"
              />
            )}
            {normalizedPost.content.mediaType === 'video' && (
              <video
                src={normalizedPost.content.mediaUrl}
                controls
                className="w-full max-h-96"
                preload="metadata"
              />
            )}
            {normalizedPost.content.mediaType === 'audio' && (
              <audio
                src={normalizedPost.content.mediaUrl}
                controls
                className="w-full"
                preload="metadata"
              />
            )}
          </div>
        )}
      </div>

      {/* Rewards */}
      {post.rewards && (
        <div className="mb-4 p-3 bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600 dark:text-gray-400">Rewards Earned</span>
            <span className="font-medium text-purple-600 dark:text-purple-400">
              {post.rewards.earned} {post.rewards.tokenSymbol}
            </span>
          </div>
        </div>
      )}

      {/* Engagement Actions */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
        <div className="flex items-center space-x-6">
          <button
            onClick={() => handleEngagement('like')}
            disabled={isEngaging}
            className={`flex items-center space-x-2 text-sm transition-colors ${
              engagement.hasLiked
                ? 'text-red-500 hover:text-red-600'
                : 'text-gray-500 hover:text-red-500 dark:text-gray-400 dark:hover:text-red-400'
            }`}
          >
            <Heart
              className={`h-5 w-5 ${engagement.hasLiked ? 'fill-current' : ''}`}
            />
            <span>{engagement.likes}</span>
          </button>

          <button
            onClick={() => handleEngagement('comment')}
            disabled={isEngaging}
            className="flex items-center space-x-2 text-sm text-gray-500 hover:text-blue-500 dark:text-gray-400 dark:hover:text-blue-400 transition-colors"
          >
            <MessageCircle className="h-5 w-5" />
            <span>{engagement.comments}</span>
          </button>

          <button
            onClick={() => handleEngagement('share')}
            disabled={isEngaging}
            className={`flex items-center space-x-2 text-sm transition-colors ${
              engagement.hasShared
                ? 'text-green-500 hover:text-green-600'
                : 'text-gray-500 hover:text-green-500 dark:text-gray-400 dark:hover:text-green-400'
            }`}
          >
            <Share2 className="h-5 w-5" />
            <span>{engagement.shares}</span>
          </button>
        </div>

        {/* Engagement Score */}
        <div className="text-sm text-gray-500 dark:text-gray-400">
          Score: {engagement.likes + engagement.comments * 2 + engagement.shares * 3}
        </div>
      </div>
    </motion.article>
  );
};