import React from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { ChainId, PostType, FeedFilters, CHAIN_NAMES } from '../../types/content';
import { ChainBadge } from './ChainBadge';

interface FeedFiltersPanelProps {
  filters: FeedFilters;
  onFiltersChange: (filters: FeedFilters) => void;
  onClose: () => void;
}

export const FeedFiltersPanel: React.FC<FeedFiltersPanelProps> = ({
  filters,
  onFiltersChange,
  onClose
}) => {
  const handleChainToggle = (chainId: ChainId) => {
    const newChainIds = filters.chainIds.includes(chainId)
      ? filters.chainIds.filter(id => id !== chainId)
      : [...filters.chainIds, chainId];
    
    onFiltersChange({ ...filters, chainIds: newChainIds });
  };

  const handlePostTypeToggle = (postType: PostType) => {
    const newPostTypes = filters.postTypes.includes(postType)
      ? filters.postTypes.filter(type => type !== postType)
      : [...filters.postTypes, postType];
    
    onFiltersChange({ ...filters, postTypes: newPostTypes });
  };

  const handleSortChange = (sortBy: FeedFilters['sortBy']) => {
    onFiltersChange({ ...filters, sortBy });
  };

  const handleTimeRangeChange = (timeRange: FeedFilters['timeRange']) => {
    onFiltersChange({ ...filters, timeRange });
  };

  const resetFilters = () => {
    onFiltersChange({
      chainIds: [ChainId.ETHEREUM, ChainId.BSC, ChainId.POLYGON, ChainId.SOLANA],
      postTypes: [PostType.TEXT, PostType.IMAGE, PostType.VIDEO, PostType.AUDIO],
      sortBy: 'chronological',
      timeRange: 'all'
    });
  };

  return (
    <div className="filters-panel bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700" data-testid="filters-panel">
      <div className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Feed Filters</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={resetFilters}
              className="px-3 py-1 text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
              data-testid="reset-filters"
            >
              Reset
            </button>
            <button
              onClick={onClose}
              className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              data-testid="close-filters"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Chain Selection */}
          <div className="filter-section">
            <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">Blockchains</h4>
            <div className="space-y-2">
              {Object.values(ChainId).filter(id => typeof id === 'number').map((chainId) => (
                <label
                  key={chainId}
                  className="flex items-center gap-2 cursor-pointer"
                  data-testid={`chain-filter-${chainId}`}
                >
                  <input
                    type="checkbox"
                    checked={filters.chainIds.includes(chainId as ChainId)}
                    onChange={() => handleChainToggle(chainId as ChainId)}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                  />
                  <ChainBadge chainId={chainId as ChainId} size="sm" />
                </label>
              ))}
            </div>
          </div>

          {/* Post Type Selection */}
          <div className="filter-section">
            <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">Content Types</h4>
            <div className="space-y-2">
              {Object.values(PostType).map((postType) => (
                <label
                  key={postType}
                  className="flex items-center gap-2 cursor-pointer"
                  data-testid={`post-type-filter-${postType}`}
                >
                  <input
                    type="checkbox"
                    checked={filters.postTypes.includes(postType)}
                    onChange={() => handlePostTypeToggle(postType)}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                  />
                  <span className="text-sm text-gray-700 dark:text-gray-300 capitalize">
                    {postType.toLowerCase()}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Sort Options */}
          <div className="filter-section">
            <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">Sort By</h4>
            <div className="space-y-2">
              {[
                { value: 'chronological', label: 'Most Recent' },
                { value: 'engagement', label: 'Most Engaged' },
                { value: 'trending', label: 'Trending' }
              ].map((option) => (
                <label
                  key={option.value}
                  className="flex items-center gap-2 cursor-pointer"
                  data-testid={`sort-filter-${option.value}`}
                >
                  <input
                    type="radio"
                    name="sortBy"
                    value={option.value}
                    checked={filters.sortBy === option.value}
                    onChange={() => handleSortChange(option.value as FeedFilters['sortBy'])}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                  />
                  <span className="text-sm text-gray-700 dark:text-gray-300">
                    {option.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Time Range */}
          <div className="filter-section">
            <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">Time Range</h4>
            <div className="space-y-2">
              {[
                { value: 'all', label: 'All Time' },
                { value: '24h', label: 'Last 24 Hours' },
                { value: '7d', label: 'Last 7 Days' },
                { value: '30d', label: 'Last 30 Days' }
              ].map((option) => (
                <label
                  key={option.value}
                  className="flex items-center gap-2 cursor-pointer"
                  data-testid={`time-filter-${option.value}`}
                >
                  <input
                    type="radio"
                    name="timeRange"
                    value={option.value}
                    checked={filters.timeRange === option.value}
                    onChange={() => handleTimeRangeChange(option.value as FeedFilters['timeRange'])}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                  />
                  <span className="text-sm text-gray-700 dark:text-gray-300">
                    {option.label}
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Active Filters Summary */}
        <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-600 dark:text-gray-400">
              Showing posts from {filters.chainIds.length} chain{filters.chainIds.length !== 1 ? 's' : ''}, 
              {filters.postTypes.length} content type{filters.postTypes.length !== 1 ? 's' : ''}
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-500">
              {filters.sortBy === 'chronological' ? 'Newest first' : 
               filters.sortBy === 'engagement' ? 'Most engaged first' : 'Trending first'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};