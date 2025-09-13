import React from 'react';
import { motion } from 'framer-motion';

import { PostCreator } from '../components/Posts/PostCreator';
import { UnifiedFeed } from '../components/Feed/UnifiedFeed';

export const HomePage: React.FC = () => {
  const handlePostCreated = (postId: string) => {
    // Refresh posts or add the new post optimistically
    console.log('New post created:', postId);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Welcome Message */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg p-6 text-white"
      >
        <h1 className="text-2xl font-bold mb-2">Welcome to DecentSocial</h1>
        <p className="text-purple-100">
          Share your thoughts, create content, and earn rewards in the decentralized social ecosystem.
        </p>
      </motion.div>

      {/* Post Creator */}
      <PostCreator onPostCreated={handlePostCreated} />

      {/* Unified Cross-Chain Feed */}
      <UnifiedFeed />
    </div>
  );
};