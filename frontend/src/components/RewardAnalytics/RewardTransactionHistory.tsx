import React, { useState } from 'react';
import { RewardTransaction, RewardType, RewardTransactionFilters } from '../../types/rewardAnalytics';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { Button } from '../UI/Button';

interface RewardTransactionHistoryProps {
  transactions: RewardTransaction[];
  loading: boolean;
  onLoadMore?: () => void;
  onVerifyTransaction?: (transactionHash: string, chainId: number) => Promise<void>;
  onUpdateFilters?: (filters: Partial<RewardTransactionFilters>) => void;
  hasMore?: boolean;
  className?: string;
}

export const RewardTransactionHistory: React.FC<RewardTransactionHistoryProps> = ({
  transactions,
  loading,
  onLoadMore,
  onVerifyTransaction,
  onUpdateFilters,
  hasMore = false,
  className = ''
}) => {
  const [filters, setFilters] = useState<RewardTransactionFilters>({});
  const [verifyingTx, setVerifyingTx] = useState<string | null>(null);

  const handleFilterChange = (newFilters: Partial<RewardTransactionFilters>) => {
    const updatedFilters = { ...filters, ...newFilters };
    setFilters(updatedFilters);
    onUpdateFilters?.(updatedFilters);
  };

  const handleVerifyTransaction = async (transactionHash: string, chainId: number) => {
    if (!onVerifyTransaction) return;
    
    setVerifyingTx(transactionHash);
    try {
      await onVerifyTransaction(transactionHash, chainId);
    } catch (error) {
      console.error('Failed to verify transaction:', error);
    } finally {
      setVerifyingTx(null);
    }
  };

  const getRewardTypeColor = (rewardType: RewardType) => {
    const colors = {
      [RewardType.ENGAGEMENT]: 'bg-blue-100 text-blue-800',
      [RewardType.STAKING]: 'bg-green-100 text-green-800',
      [RewardType.CREATOR]: 'bg-purple-100 text-purple-800',
      [RewardType.CURATOR]: 'bg-yellow-100 text-yellow-800',
      [RewardType.REFERRAL]: 'bg-red-100 text-red-800',
      [RewardType.GOVERNANCE]: 'bg-indigo-100 text-indigo-800'
    };
    return colors[rewardType] || 'bg-gray-100 text-gray-800';
  };

  const getChainName = (chainId: number) => {
    const chains: Record<number, string> = {
      1: 'Ethereum',
      137: 'Polygon',
      56: 'BSC',
      42161: 'Arbitrum',
      10: 'Optimism'
    };
    return chains[chainId] || `Chain ${chainId}`;
  };

  const formatAmount = (amount: string) => {
    const value = parseFloat(amount) / Math.pow(10, 18);
    return value.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6
    });
  };

  return (
    <div className={className}>
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-medium text-gray-900">Transaction History</h3>
          <div className="text-sm text-gray-500">
            {transactions.length} transaction{transactions.length !== 1 ? 's' : ''}
          </div>
        </div>

        {/* Filters */}
        <div className="mb-6 p-4 bg-gray-50 rounded-lg">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Reward Type
              </label>
              <select
                value={filters.rewardType || ''}
                onChange={(e) => handleFilterChange({ 
                  rewardType: e.target.value as RewardType || undefined 
                })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Types</option>
                <option value={RewardType.ENGAGEMENT}>Engagement</option>
                <option value={RewardType.STAKING}>Staking</option>
                <option value={RewardType.CREATOR}>Creator</option>
                <option value={RewardType.CURATOR}>Curator</option>
                <option value={RewardType.REFERRAL}>Referral</option>
                <option value={RewardType.GOVERNANCE}>Governance</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Chain
              </label>
              <select
                value={filters.chainId || ''}
                onChange={(e) => handleFilterChange({ 
                  chainId: e.target.value ? parseInt(e.target.value) : undefined 
                })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Chains</option>
                <option value="1">Ethereum</option>
                <option value="137">Polygon</option>
                <option value="56">BSC</option>
                <option value="42161">Arbitrum</option>
                <option value="10">Optimism</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={filters.startDate?.toISOString().split('T')[0] || ''}
                onChange={(e) => handleFilterChange({ 
                  startDate: e.target.value ? new Date(e.target.value) : undefined 
                })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={filters.endDate?.toISOString().split('T')[0] || ''}
                onChange={(e) => handleFilterChange({ 
                  endDate: e.target.value ? new Date(e.target.value) : undefined 
                })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Transaction List */}
        <div className="space-y-4">
          {transactions.map((transaction, index) => (
            <div key={index} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="flex-shrink-0">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRewardTypeColor(transaction.rewardType)}`}>
                      {transaction.rewardType}
                    </span>
                  </div>
                  
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-medium text-gray-900">
                        +{formatAmount(transaction.amount)} tokens
                      </span>
                      <span className="text-sm text-gray-500">
                        on {getChainName(transaction.chainId)}
                      </span>
                    </div>
                    <div className="text-sm text-gray-500">
                      {transaction.timestamp.toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  {/* Verification Status */}
                  <div className="flex items-center space-x-2">
                    {transaction.verified ? (
                      <div className="flex items-center space-x-1 text-green-600">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="text-sm">Verified</span>
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleVerifyTransaction(transaction.transactionHash, transaction.chainId)}
                        disabled={verifyingTx === transaction.transactionHash}
                        className="text-yellow-600 hover:text-yellow-700"
                      >
                        {verifyingTx === transaction.transactionHash ? (
                          <LoadingSpinner size="sm" />
                        ) : (
                          <>
                            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            Verify
                          </>
                        )}
                      </Button>
                    )}
                  </div>

                  {/* Blockchain Link */}
                  <a
                    href={transaction.blockchainLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-700"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                </div>
              </div>

              {/* Transaction Details */}
              <div className="mt-3 pt-3 border-t border-gray-100">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600">
                  <div>
                    <span className="font-medium">Hash:</span>
                    <div className="font-mono text-xs break-all">
                      {transaction.transactionHash.slice(0, 10)}...{transaction.transactionHash.slice(-8)}
                    </div>
                  </div>
                  <div>
                    <span className="font-medium">Block:</span>
                    <div>{transaction.blockNumber.toLocaleString()}</div>
                  </div>
                  {transaction.gasUsed && (
                    <div>
                      <span className="font-medium">Gas Used:</span>
                      <div>{parseInt(transaction.gasUsed).toLocaleString()}</div>
                    </div>
                  )}
                  {transaction.relatedContent && (
                    <div>
                      <span className="font-medium">Content:</span>
                      <div className="font-mono text-xs break-all">
                        {transaction.relatedContent.slice(0, 10)}...
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {transactions.length === 0 && !loading && (
            <div className="text-center py-12 text-gray-500">
              <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <p>No transactions found</p>
              <p className="text-sm">Your reward transactions will appear here</p>
            </div>
          )}

          {loading && (
            <div className="flex justify-center py-8">
              <LoadingSpinner size="lg" />
            </div>
          )}

          {hasMore && !loading && (
            <div className="flex justify-center pt-6">
              <Button
                variant="secondary"
                onClick={onLoadMore}
                className="flex items-center space-x-2"
              >
                <span>Load More</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                </svg>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};