import React, { useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Image, Video, FileText, Send, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';

import { useIPFS } from '../../hooks/useIPFS';
import { CONTRACT_ADDRESSES } from '../../config/wagmi';
import { SocialPlatformABI } from '../../abis/SocialPlatform';
import { PostType } from '../../types/content';

const postSchema = z.object({
  content: z.string().min(1, 'Content is required').max(280, 'Content must be 280 characters or less'),
  postType: z.enum(['TEXT', 'IMAGE', 'VIDEO', 'AUDIO']),
});

type PostFormData = z.infer<typeof postSchema>;

interface PostCreatorProps {
  onPostCreated?: (postId: string) => void;
}

export const PostCreator: React.FC<PostCreatorProps> = ({ onPostCreated }) => {
  const { address, chainId } = useAccount();
  const { uploadToIPFS, isUploading } = useIPFS();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<PostFormData>({
    resolver: zodResolver(postSchema),
    defaultValues: {
      postType: 'TEXT'
    }
  });

  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming } = useWaitForTransactionReceipt({
    hash,
  });

  const content = watch('content');
  const postType = watch('postType');

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    
    // Create preview URL
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    // Set post type based on file type
    if (file.type.startsWith('image/')) {
      setValue('postType', 'IMAGE');
    } else if (file.type.startsWith('video/')) {
      setValue('postType', 'VIDEO');
    } else if (file.type.startsWith('audio/')) {
      setValue('postType', 'AUDIO');
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setValue('postType', 'TEXT');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const onSubmit = async (data: PostFormData) => {
    if (!address || !chainId) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      let contentHash = '';

      if (selectedFile) {
        // Upload file to IPFS
        contentHash = await uploadToIPFS(selectedFile);
      } else {
        // Upload text content to IPFS
        const blob = new Blob([data.content], { type: 'text/plain' });
        contentHash = await uploadToIPFS(blob);
      }

      const contractAddress = CONTRACT_ADDRESSES[chainId]?.SOCIAL_PLATFORM;
      if (!contractAddress) {
        toast.error('Contract not deployed on this network');
        return;
      }

      // Create post on blockchain
      writeContract({
        address: contractAddress as `0x${string}`,
        abi: SocialPlatformABI,
        functionName: 'createPost',
        args: [contentHash, Object.keys(PostType).indexOf(data.postType)],
      });

    } catch (error) {
      console.error('Error creating post:', error);
      toast.error('Failed to create post');
    }
  };

  React.useEffect(() => {
    if (hash && !isConfirming) {
      toast.success('Post created successfully!');
      reset();
      removeFile();
      onPostCreated?.(hash);
    }
  }, [hash, isConfirming, reset, onPostCreated]);

  const isLoading = isPending || isConfirming || isUploading;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Content Input */}
        <div>
          <textarea
            {...register('content')}
            placeholder="What's happening?"
            className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg resize-none focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
            rows={3}
            disabled={isLoading}
          />
          {errors.content && (
            <p className="mt-1 text-sm text-red-600 dark:text-red-400">
              {errors.content.message}
            </p>
          )}
          <div className="mt-1 text-right text-sm text-gray-500 dark:text-gray-400">
            {content?.length || 0}/280
          </div>
        </div>

        {/* File Preview */}
        <AnimatePresence>
          {previewUrl && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="relative"
            >
              <button
                type="button"
                onClick={removeFile}
                className="absolute top-2 right-2 z-10 p-1 bg-black bg-opacity-50 text-white rounded-full hover:bg-opacity-70"
              >
                <X className="h-4 w-4" />
              </button>
              
              {postType === 'IMAGE' && (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-full max-h-64 object-cover rounded-lg"
                />
              )}
              
              {postType === 'VIDEO' && (
                <video
                  src={previewUrl}
                  controls
                  className="w-full max-h-64 rounded-lg"
                />
              )}
              
              {postType === 'AUDIO' && (
                <audio
                  src={previewUrl}
                  controls
                  className="w-full"
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*,audio/*"
              onChange={handleFileSelect}
              className="hidden"
            />
            
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading}
              className="p-2 text-gray-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900 rounded-full transition-colors"
            >
              <Image className="h-5 w-5" />
            </button>
            
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading}
              className="p-2 text-gray-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900 rounded-full transition-colors"
            >
              <Video className="h-5 w-5" />
            </button>
          </div>

          <button
            type="submit"
            disabled={isLoading || !content?.trim()}
            className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>{isLoading ? 'Posting...' : 'Post'}</span>
          </button>
        </div>
      </form>
    </motion.div>
  );
};