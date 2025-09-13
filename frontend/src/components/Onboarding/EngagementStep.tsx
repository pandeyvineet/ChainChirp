import React, { useState, useEffect } from 'react';
import { OnboardingStep } from '../../types/onboarding';

interface EngagementStepProps {
  step: OnboardingStep;
  onValidationDataChange: (data: any) => void;
  validationData?: any;
}

interface MockPost {
  id: string;
  author: string;
  content: string;
  likes: number;
  shares: number;
  comments: number;
  isLiked: boolean;
  isShared: boolean;
  hasCommented: boolean;
}

export const EngagementStep: React.FC<EngagementStepProps> = ({
  step,
  onValidationDataChange,
  validationData
}) => {
  const [posts, setPosts] = useState<MockPost[]>([
    {
      id: '1',
      author: 'CryptoArtist',
      content: 'Just minted my first NFT on this platform! The process was so smooth and user-friendly. Love how I actually own my content here! 🎨✨',
      likes: 24,
      shares: 8,
      comments: 12,
      isLiked: false,
      isShared: false,
      hasCommented: false
    },
    {
      id: '2',
      author: 'Web3Explorer',
      content: 'Amazing to see how this platform makes Web3 accessible to everyone. No more complex wallet setups - just connect and start creating! 🚀',
      likes: 18,
      shares: 5,
      comments: 7,
      isLiked: false,
      isShared: false,
      hasCommented: false
    },
    {
      id: '3',
      author: 'ContentCreator',
      content: 'The reward system here is incredible! I earned tokens just for engaging with the community. This is the future of social media! 💰',
      likes: 31,
      shares: 12,
      comments: 15,
      isLiked: false,
      isShared: false,
      hasCommented: false
    }
  ]);

  const [engagementCount, setEngagementCount] = useState(0);
  const [showRewardAnimation, setShowRewardAnimation] = useState(false);
  const [totalTokensEarned, setTotalTokensEarned] = useState(0);

  useEffect(() => {
    onValidationDataChange({
      engagementMade: engagementCount >= 3,
      engagementCount,
      tokensEarned: totalTokensEarned
    });
  }, [engagementCount, totalTokensEarned, onValidationDataChange]);

  const handleLike = (postId: string) => {
    setPosts(prev => prev.map(post => {
      if (post.id === postId && !post.isLiked) {
        setEngagementCount(count => count + 1);
        setTotalTokensEarned(tokens => tokens + 5);
        showReward(5);
        return { ...post, isLiked: true, likes: post.likes + 1 };
      }
      return post;
    }));
  };

  const handleShare = (postId: string) => {
    setPosts(prev => prev.map(post => {
      if (post.id === postId && !post.isShared) {
        setEngagementCount(count => count + 1);
        setTotalTokensEarned(tokens => tokens + 10);
        showReward(10);
        return { ...post, isShared: true, shares: post.shares + 1 };
      }
      return post;
    }));
  };

  const handleComment = (postId: string) => {
    setPosts(prev => prev.map(post => {
      if (post.id === postId && !post.hasCommented) {
        setEngagementCount(count => count + 1);
        setTotalTokensEarned(tokens => tokens + 15);
        showReward(15);
        return { ...post, hasCommented: true, comments: post.comments + 1 };
      }
      return post;
    }));
  };

  const showReward = (amount: number) => {
    setShowRewardAnimation(true);
    setTimeout(() => setShowRewardAnimation(false), 2000);
  };

  const getEngagementProgress = () => {
    const progress = Math.min((engagementCount / 3) * 100, 100);
    return progress;
  };

  return (
    <div className="space-y-6">
      {/* Engagement Explanation */}
      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-green-900">Earn While You Engage</h3>
            <p className="mt-2 text-sm text-green-800">
              Unlike traditional social media, here you earn tokens for meaningful engagement. 
              Like, share, and comment on posts to earn rewards and support creators!
            </p>
          </div>
        </div>
      </div>

      {/* Progress Tracker */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold text-gray-900">Engagement Progress</h3>
          <div className="flex items-center space-x-2">
            <svg className="w-5 h-5 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
              <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z" clipRule="evenodd" />
            </svg>
            <span className="font-semibold text-gray-900">{totalTokensEarned} tokens earned</span>
          </div>
        </div>
        
        <div className="mb-3">
          <div className="flex justify-between text-sm text-gray-600 mb-1">
            <span>Complete 3 engagements to continue</span>
            <span>{engagementCount}/3</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-gradient-to-r from-green-500 to-blue-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${getEngagementProgress()}%` }}
            />
          </div>
        </div>

        {engagementCount >= 3 && (
          <div className="bg-green-100 border border-green-300 rounded-lg p-3">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm font-medium text-green-800">
                Great job! You've completed the engagement challenge.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Reward Animation */}
      {showRewardAnimation && (
        <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-50">
          <div className="bg-yellow-400 text-yellow-900 px-6 py-3 rounded-full shadow-lg animate-bounce">
            <div className="flex items-center">
              <svg className="w-6 h-6 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z" clipRule="evenodd" />
              </svg>
              <span className="font-bold">+{totalTokensEarned > 0 ? (totalTokensEarned >= 15 ? 15 : totalTokensEarned >= 10 ? 10 : 5) : 0} tokens!</span>
            </div>
          </div>
        </div>
      )}

      {/* Mock Posts Feed */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-900">Community Posts</h3>
        <p className="text-sm text-gray-600">
          Try engaging with these posts to earn your first tokens! Each action rewards you differently.
        </p>

        {posts.map((post) => (
          <div key={post.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            {/* Post Header */}
            <div className="flex items-center mb-3">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center text-white font-semibold">
                {post.author[0]}
              </div>
              <div className="ml-3">
                <h4 className="font-semibold text-gray-900">{post.author}</h4>
                <p className="text-xs text-gray-500">2 hours ago</p>
              </div>
            </div>

            {/* Post Content */}
            <p className="text-gray-800 mb-4">{post.content}</p>

            {/* Engagement Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
              <div className="flex items-center space-x-6">
                {/* Like Button */}
                <button
                  onClick={() => handleLike(post.id)}
                  disabled={post.isLiked}
                  className={`flex items-center space-x-2 transition-colors ${
                    post.isLiked
                      ? 'text-red-500'
                      : 'text-gray-500 hover:text-red-500'
                  }`}
                >
                  <svg className="w-5 h-5" fill={post.isLiked ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                  <span className="text-sm">{post.likes}</span>
                  {!post.isLiked && <span className="text-xs text-green-600">(+5 tokens)</span>}
                </button>

                {/* Share Button */}
                <button
                  onClick={() => handleShare(post.id)}
                  disabled={post.isShared}
                  className={`flex items-center space-x-2 transition-colors ${
                    post.isShared
                      ? 'text-blue-500'
                      : 'text-gray-500 hover:text-blue-500'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
                  </svg>
                  <span className="text-sm">{post.shares}</span>
                  {!post.isShared && <span className="text-xs text-green-600">(+10 tokens)</span>}
                </button>

                {/* Comment Button */}
                <button
                  onClick={() => handleComment(post.id)}
                  disabled={post.hasCommented}
                  className={`flex items-center space-x-2 transition-colors ${
                    post.hasCommented
                      ? 'text-green-500'
                      : 'text-gray-500 hover:text-green-500'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <span className="text-sm">{post.comments}</span>
                  {!post.hasCommented && <span className="text-xs text-green-600">(+15 tokens)</span>}
                </button>
              </div>

              {/* Engagement Status */}
              <div className="flex items-center space-x-2">
                {post.isLiked && (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    Liked
                  </span>
                )}
                {post.isShared && (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    Shared
                  </span>
                )}
                {post.hasCommented && (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    Commented
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Engagement Tips */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-medium text-blue-900 mb-2">💡 Engagement Tips</h4>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• <strong>Like (5 tokens):</strong> Show appreciation for content you enjoy</li>
          <li>• <strong>Share (10 tokens):</strong> Help spread great content to more people</li>
          <li>• <strong>Comment (15 tokens):</strong> Start meaningful conversations with creators</li>
          <li>• Quality engagement earns more rewards than quantity</li>
        </ul>
      </div>
    </div>
  );
};