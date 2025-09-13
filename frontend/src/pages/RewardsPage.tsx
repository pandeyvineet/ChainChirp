import React from 'react';
import { RewardsDashboard } from '../components/Rewards/RewardsDashboard';
import { Layout } from '../components/Layout/Layout';

export const RewardsPage: React.FC = () => {
  return (
    <Layout>
      <RewardsDashboard />
    </Layout>
  );
};