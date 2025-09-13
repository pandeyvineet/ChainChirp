import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Edit3, ExternalLink, Copy, Check } from 'lucide-react';
import { useAccount } from 'wagmi';
import { toast } from 'react-hot-toast';

import { PostCard, Post } from '../components/Posts/PostCard';

interface UserProfile {
  address: string;
  username?: string;
  displayName?: string;
  bio?: string;
  avatar?: string;
  coverImage?: string;
  socialLinks?: {
    twitter?: string;
    discord?: string;
    website?: string;
  };
  stats: {
    posts: number;
    followers: number;
    following: number;
    totalRewards: string;
    nftsOwned: number;
  };
  verificationStatus: 'none' | 'verified' | 'premium';
  joinDate: Date;
}

export const ProfilePage: React.FC = () => {
  const { address: profileAddress } = useParams<{ address: string }>();
  const { address: connectedAddress } = useAccount();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'posts' | 'nfts' | 'rewards'>('posts');
  const [copied, setCopied] = useState(false);

  const isOwnProfile = profileAddress === connectedAddress;
  const displayAddress = profileAddress || connectedAddress;

  useEffect(() => {
    if (!displayAddress) return;

    // Mock profile data - replace with actual API call
    const mockProfile: UserProfile = {
      address: displayAddress,
      displayName: 'Alice Creator',
      username: 'alice_creates',
      bio: '🎨 Digital artist & NFT creator\n🌟 Building the future of decentralized social media\n💎 Collector of rare digital assets',
      avatar: 'https://via.placeholder.com/120',
      coverImage: 'https://via.placeholder.com/800x200',
      socialLinks: {
        twitter: 'https://twitter.com/alice_creates',
        discord: 'alice_creates#1234',
        website: 'https://alicecreates.art',
      },
      stats: {
        posts: 142,
        followers: 1250,
        following: 389,
        totalRewards: '12,450.75',
        nftsOwned: 67,
      },
      verificationStatus: 'verified',
      joinDate: new Date('2023-01-15'),
    };

    const mockPosts: Post[] = [
      {
        id: '1',
        chainId: 137,
        contractAddress: '0x1234567890123456789012345678901234567890',
        tokenId: '1',
        author: {
          address: displayAddress,
          displayName: mockProfile.displayName,
          avatar: mockProfile.avatar,
        },
        content: {
          text: 'Just finished this amazing piece! What do you think? 🎨',
          mediaUrl: 'https://via.placeholder.com/600x400',
          mediaType: 'image',
        },
        metadata: {
          contentHash: 'QmTest123',
          postType: 'IMAGE',
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
        },
        engagement: {
          likes: 89,
          comments: 23,
          shares: 12,
          hasLiked: false,
          hasShared: false,
        },
        rewards: {
          earned: '156.8',
          tokenSymbol: 'DST',
        },
      },
    ];

    setProfile(mockProfile);
    setPosts(mockPosts);
    setIsLoading(false);
  }, [displayAddress]);

  const copyAddress = async () => {
    if (!displayAddress) return;
    
    try {
      await navigator.clipboard.writeText(displayAddress);
      setCopied(true);
      toast.success('Address copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast.error('Failed to copy address');
    }
  };

  const formatAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="animate-pulse">
          <div className="h-48 bg-gray-300 dark:bg-gray-600 rounded-lg mb-6" />
          <div className="flex items-center space-x-4 mb-6">
            <div className="w-24 h-24 bg-gray-300 dark:bg-gray-600 rounded-full" />
            <div className="space-y-2">
              <div className="h-6 bg-gray-300 dark:bg-gray-600 rounded w-48" />
              <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-32" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-4xl mx-auto text-center py-12">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
          Profile not found
        </h2>
        <p className="text-gray-600 dark:text-gray-400">
          The profile you're looking for doesn't exist or hasn't been created yet.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Cover Image */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="relative h-48 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg mb-6 overflow-hidden"
      >
        {profile.coverImage && (
          <img
            src={profile.coverImage}
            alt="Cover"
            className="w-full h-full object-cover"
          />
        )}
        {isOwnProfile && (
          <button className="absolute top-4 right-4 p-2 bg-black bg-opacity-50 text-white rounded-full hover:bg-opacity-70">
            <Edit3 className="h-4 w-4" />
          </button>
        )}
      </motion.div>

      {/* Profile Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6"
      >
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center space-x-4">
            <div className="relative">
              <img
                src={profile.avatar || 'https://via.placeholder.com/120'}
                alt={profile.displayName || profile.address}
                className="w-24 h-24 rounded-full object-cover border-4 border-white dark:border-gray-800"
              />
              {profile.verificationStatus === 'verified' && (
                <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                  <Check className="h-4 w-4 text-white" />
                </div>
              )}
            </div>
            
            <div>
              <div className="flex items-center space-x-2 mb-1">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                  {profile.displayName || formatAddress(profile.address)}
                </h1>
              </div>
              
              {profile.username && (
                <p className="text-gray-600 dark:text-gray-400 mb-2">
                  @{profile.username}
                </p>
              )}
              
              <div className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400">
                <span>{formatAddress(profile.address)}</span>
                <button
                  onClick={copyAddress}
                  className="p-1 hover:text-gray-700 dark:hover:text-gray-300"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-green-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {isOwnProfile && (
            <button className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors">
              Edit Profile
            </button>
          )}
        </div>

        {profile.bio && (
          <p className="text-gray-700 dark:text-gray-300 mb-4 whitespace-pre-line">
            {profile.bio}
          </p>
        )}

        {/* Social Links */}
        {profile.socialLinks && (
          <div className="flex items-center space-x-4 mb-4">
            {profile.socialLinks.website && (
              <a
                href={profile.socialLinks.website}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center space-x-1 text-sm text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Website</span>
              </a>
            )}
            {profile.socialLinks.twitter && (
              <a
                href={profile.socialLinks.twitter}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-blue-500 hover:text-blue-600"
              >
                Twitter
              </a>
            )}
            {profile.socialLinks.discord && (
              <span className="text-sm text-indigo-500">
                {profile.socialLinks.discord}
              </span>
            )}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          <div className="text-center">
            <div className="text-xl font-bold text-gray-900 dark:text-white">
              {profile.stats.posts}
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400">Posts</div>
          </div>
          <div className="text-center">
            <div className="text-xl font-bold text-gray-900 dark:text-white">
              {profile.stats.followers.toLocaleString()}
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400">Followers</div>
          </div>
          <div className="text-center">
            <div className="text-xl font-bold text-gray-900 dark:text-white">
              {profile.stats.following.toLocaleString()}
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400">Following</div>
          </div>
          <div className="text-center">
            <div className="text-xl font-bold text-gray-900 dark:text-white">
              {profile.stats.totalRewards}
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400">DST Earned</div>
          </div>
          <div className="text-center">
            <div className="text-xl font-bold text-gray-900 dark:text-white">
              {profile.stats.nftsOwned}
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400">NFTs</div>
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="mb-6">
        <nav className="flex space-x-8">
          {['posts', 'nfts', 'rewards'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`py-2 px-1 border-b-2 font-medium text-sm capitalize transition-colors ${
                activeTab === tab
                  ? 'border-purple-500 text-purple-600 dark:text-purple-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {activeTab === 'posts' && (
          <div className="space-y-6">
            {posts.length > 0 ? (
              posts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))
            ) : (
              <div className="text-center py-12">
                <p className="text-gray-500 dark:text-gray-400">
                  No posts yet
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'nfts' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Mock NFT grid */}
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden"
              >
                <div className="aspect-square bg-gradient-to-br from-purple-400 to-pink-400" />
                <div className="p-4">
                  <h3 className="font-medium text-gray-900 dark:text-white mb-1">
                    NFT #{i + 1}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Collection Name
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'rewards' && (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
              Reward History
            </h3>
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between py-3 border-b border-gray-200 dark:border-gray-700 last:border-b-0"
                >
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">
                      Engagement Reward
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Post liked by 10 users
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-green-600 dark:text-green-400">
                      +25.5 DST
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      2 hours ago
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};