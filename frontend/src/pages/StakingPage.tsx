import React from 'react';
import { motion } from 'framer-motion';
import { StakingDashboard } from '../components/Staking/StakingDashboard';

export const StakingPage: React.FC = () => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen"
    >
      <StakingDashboard />
    </motion.div>
  );
};