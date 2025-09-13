import React from 'react';
import { RewardSourceBreakdown as RewardSourceBreakdownType, RewardSource } from '../../types/rewardAnalytics';

interface RewardSourceBreakdownProps {
  sources: RewardSourceBreakdownType[];
  className?: string;
}

export const RewardSourceBreakdown: React.FC<RewardSourceBreakdownProps> = ({
  sources,
  className = ''
}) => {
  const getSourceIcon = (source: RewardSource) => {
    switch (source) {
      case RewardSource.POST_CREATION:
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        );
      case RewardSource.CONTENT_ENGAGEMENT:
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
        );
      case RewardSource.TOKEN_STAKING:
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
          </svg>
        );
      case RewardSource.NFT_STAKING:
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        );
      case RewardSource.MARKETPLACE_ROYALTIES:
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
          </svg>
        );
      case RewardSource.GOVERNANCE_PARTICIPATION:
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      default:
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        );
    }
  };

  const getSourceLabel = (source: RewardSource) => {
    switch (source) {
      case RewardSource.POST_CREATION:
        return 'Post Creation';
      case RewardSource.CONTENT_ENGAGEMENT:
        return 'Content Engagement';
      case RewardSource.TOKEN_STAKING:
        return 'Token Staking';
      case RewardSource.NFT_STAKING:
        return 'NFT Staking';
      case RewardSource.MARKETPLACE_ROYALTIES:
        return 'Marketplace Royalties';
      case RewardSource.GOVERNANCE_PARTICIPATION:
        return 'Governance Participation';
      default:
        return 'Other';
    }
  };

  const getTrendIcon = (trend: 'increasing' | 'decreasing' | 'stable') => {
    switch (trend) {
      case 'increasing':
        return (
          <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 17l9.2-9.2M17 17V7H7" />
          </svg>
        );
      case 'decreasing':
        return (
          <svg className="w-4 h-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 7l-9.2 9.2M7 7v10h10" />
          </svg>
        );
      case 'stable':
        return (
          <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
          </svg>
        );
    }
  };

  const getSourceColor = (source: RewardSource) => {
    const colors = {
      [RewardSource.POST_CREATION]: 'bg-blue-500',
      [RewardSource.CONTENT_ENGAGEMENT]: 'bg-green-500',
      [RewardSource.TOKEN_STAKING]: 'bg-purple-500',
      [RewardSource.NFT_STAKING]: 'bg-pink-500',
      [RewardSource.MARKETPLACE_ROYALTIES]: 'bg-yellow-500',
      [RewardSource.GOVERNANCE_PARTICIPATION]: 'bg-indigo-500'
    };
    return colors[source] || 'bg-gray-500';
  };

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-medium text-gray-900">Reward Sources</h3>
        <div className="text-sm text-gray-500">
          {sources.length} source{sources.length !== 1 ? 's' : ''}
        </div>
      </div>

      <div className="space-y-4">
        {sources.map((source, index) => (
          <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <div className={`p-2 rounded-lg ${getSourceColor(source.source)} text-white`}>
                {getSourceIcon(source.source)}
              </div>
              <div>
                <div className="font-medium text-gray-900">
                  {getSourceLabel(source.source)}
                </div>
                <div className="text-sm text-gray-500">
                  {source.transactionCount} transaction{source.transactionCount !== 1 ? 's' : ''}
                </div>
              </div>
            </div>

            <div className="text-right">
              <div className="flex items-center space-x-2">
                <div className="font-medium text-gray-900">
                  {source.percentage.toFixed(1)}%
                </div>
                {getTrendIcon(source.trend)}
              </div>
              <div className="text-sm text-gray-500">
                Avg: {parseFloat(source.averageAmount).toLocaleString()} tokens
              </div>
            </div>
          </div>
        ))}

        {sources.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <p>No reward sources found</p>
            <p className="text-sm">Start creating content and engaging to earn rewards!</p>
          </div>
        )}
      </div>
    </div>
  );
};