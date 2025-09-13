import React, { useState, useEffect } from 'react';
import { OnboardingStep } from '../../types/onboarding';

interface FirstPostStepProps {
  step: OnboardingStep;
  onValidationDataChange: (data: any) => void;
  validationData?: any;
}

export const FirstPostStep: React.FC<FirstPostStepProps> = ({
  step,
  onValidationDataChange,
  validationData
}) => {
  const [postContent, setPostContent] = useState('');
  const [postType, setPostType] = useState<'text' | 'image' | 'video'>('text');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [postCreated, setPostCreated] = useState(false);
  const [showNFTExplanation, setShowNFTExplanation] = useState(false);

  useEffect(() => {
    onValidationDataChange({
      postCreated,
      postData: {
        content: postContent,
        type: postType,
        file: selectedFile
      }
    });
  }, [postCreated, postContent, postType, selectedFile, onValidationDataChange]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file size (max 50MB)
      if (file.size > 50 * 1024 * 1024) {
        alert('File must be less than 50MB');
        return;
      }
      
      setSelectedFile(file);
      
      // Auto-detect post type based on file
      if (file.type.startsWith('image/')) {
        setPostType('image');
      } else if (file.type.startsWith('video/')) {
        setPostType('video');
      }
    }
  };

  const handleCreatePost = async () => {
    if (!postContent.trim() && !selectedFile) return;

    setIsCreating(true);
    try {
      // Simulate post creation
      await new Promise(resolve => setTimeout(resolve, 2000));
      setPostCreated(true);
    } catch (error) {
      console.error('Error creating post:', error);
    } finally {
      setIsCreating(false);
    }
  };

  const postTypeOptions = [
    {
      type: 'text' as const,
      label: 'Text Post',
      icon: '📝',
      description: 'Share your thoughts and ideas'
    },
    {
      type: 'image' as const,
      label: 'Image Post',
      icon: '🖼️',
      description: 'Share photos and visual content'
    },
    {
      type: 'video' as const,
      label: 'Video Post',
      icon: '🎥',
      description: 'Share videos and multimedia'
    }
  ];

  if (postCreated) {
    return (
      <div className="text-center py-8">
        <div className="text-6xl mb-4">🎉</div>
        <h3 className="text-2xl font-bold text-gray-900 mb-4">
          Congratulations on your first post!
        </h3>
        <p className="text-gray-600 mb-6">
          Your content has been minted as an NFT and you now own it forever.
        </p>
        
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-center mb-3">
            <svg className="w-8 h-8 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-lg font-semibold text-green-900">NFT Minted Successfully!</span>
          </div>
          <div className="text-sm text-green-800 space-y-1">
            <p>• Your post is now a unique digital asset that you own</p>
            <p>• You'll earn tokens when others engage with your content</p>
            <p>• You can license or sell your content in the marketplace</p>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="font-medium text-blue-900 mb-2">What happens next?</h4>
          <ul className="text-sm text-blue-800 text-left space-y-1">
            <li>• Your post will appear in the community feed</li>
            <li>• Other users can like, share, and comment on your content</li>
            <li>• You'll start earning tokens based on engagement</li>
            <li>• Your NFT will be visible in your profile</li>
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* NFT Explanation */}
      <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-purple-900">Your Content Becomes an NFT</h3>
            <div className="mt-2 text-sm text-purple-800">
              <p className="mb-2">
                When you create a post, it automatically becomes an NFT (Non-Fungible Token) that you own forever.
              </p>
              <button
                onClick={() => setShowNFTExplanation(!showNFTExplanation)}
                className="text-purple-600 hover:text-purple-800 underline"
              >
                {showNFTExplanation ? 'Show less' : 'Learn more about NFTs'}
              </button>
            </div>
          </div>
        </div>

        {showNFTExplanation && (
          <div className="mt-4 pl-9 text-sm text-purple-800 space-y-2">
            <p>
              <strong>True Ownership:</strong> Unlike traditional social media, you actually own your content.
            </p>
            <p>
              <strong>Monetization:</strong> You can license or sell your content to others.
            </p>
            <p>
              <strong>Proof of Creation:</strong> The blockchain proves you created the content first.
            </p>
            <p>
              <strong>Royalties:</strong> Earn money every time someone uses your content.
            </p>
          </div>
        )}
      </div>

      {/* Post Type Selection */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Choose Post Type</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {postTypeOptions.map((option) => (
            <button
              key={option.type}
              onClick={() => setPostType(option.type)}
              className={`p-4 rounded-lg border text-left transition-all ${
                postType === option.type
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-gray-200 hover:border-gray-300 text-gray-700'
              }`}
            >
              <div className="text-2xl mb-2">{option.icon}</div>
              <h4 className="font-medium mb-1">{option.label}</h4>
              <p className="text-sm opacity-75">{option.description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Content Creation */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Create Your First Post</h3>
        
        {/* Text Content */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {postType === 'text' ? 'Post Content' : 'Caption (optional)'}
          </label>
          <textarea
            value={postContent}
            onChange={(e) => setPostContent(e.target.value)}
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            placeholder={
              postType === 'text' 
                ? "What's on your mind? Share your thoughts with the community..."
                : "Add a caption to your media..."
            }
          />
          <p className="text-xs text-gray-500 mt-1">
            {postContent.length}/500 characters
          </p>
        </div>

        {/* File Upload for Image/Video */}
        {(postType === 'image' || postType === 'video') && (
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Upload {postType === 'image' ? 'Image' : 'Video'}
            </label>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
              {selectedFile ? (
                <div className="space-y-3">
                  <div className="text-green-600">
                    <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{selectedFile.name}</p>
                    <p className="text-xs text-gray-500">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedFile(null)}
                    className="text-sm text-red-600 hover:text-red-800"
                  >
                    Remove file
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-gray-400">
                    <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                  </div>
                  <div>
                    <label className="cursor-pointer">
                      <span className="text-blue-600 hover:text-blue-800 font-medium">
                        Click to upload
                      </span>
                      <input
                        type="file"
                        accept={postType === 'image' ? 'image/*' : 'video/*'}
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                    <p className="text-xs text-gray-500 mt-1">
                      {postType === 'image' ? 'PNG, JPG, GIF up to 50MB' : 'MP4, MOV, AVI up to 50MB'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Create Post Button */}
        <button
          onClick={handleCreatePost}
          disabled={(!postContent.trim() && !selectedFile) || isCreating}
          className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center"
        >
          {isCreating ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
              Creating your NFT...
            </>
          ) : (
            <>
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Create My First Post
            </>
          )}
        </button>
      </div>

      {/* Benefits Reminder */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-medium text-gray-900 mb-2">🚀 Benefits of Creating Content</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-gray-700">
          <div className="flex items-start">
            <span className="text-green-500 mr-2">💰</span>
            <span>Earn tokens for every like and share</span>
          </div>
          <div className="flex items-start">
            <span className="text-blue-500 mr-2">🏆</span>
            <span>Build your reputation in the community</span>
          </div>
          <div className="flex items-start">
            <span className="text-purple-500 mr-2">🎨</span>
            <span>Own your content forever as NFTs</span>
          </div>
          <div className="flex items-start">
            <span className="text-orange-500 mr-2">💎</span>
            <span>License your content for additional income</span>
          </div>
        </div>
      </div>
    </div>
  );
};