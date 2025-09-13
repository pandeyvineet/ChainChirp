import React from 'react';
import { formatEther } from 'viem';
import { Listing, LICENSE_TYPE_LABELS, LicenseType } from '../../types/marketplace';
import { Button } from '../UI/Button';

interface ListingCardProps {
  listing: Listing;
  onPurchase: () => void;
}

export const ListingCard: React.FC<ListingCardProps> = ({ listing, onPurchase }) => {
  const formatDuration = (seconds: number): string => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    
    if (days > 0) {
      return `${days} day${days > 1 ? 's' : ''}`;
    } else if (hours > 0) {
      return `${hours} hour${hours > 1 ? 's' : ''}`;
    } else {
      return 'Less than 1 hour';
    }
  };

  const formatAddress = (address: string): string => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const getLicenseTypeColor = (type: LicenseType): string => {
    switch (type) {
      case LicenseType.EXCLUSIVE:
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
      case LicenseType.NON_EXCLUSIVE:
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case LicenseType.ROYALTY_FREE:
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  const price = formatEther(BigInt(listing.price));
  const isRoyaltyFree = listing.licenseType === LicenseType.ROYALTY_FREE;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-md transition-shadow">
      {/* NFT Image */}
      <div className="aspect-square bg-gray-100 dark:bg-gray-700">
        {listing.nft?.image ? (
          <img
            src={listing.nft.image}
            alt={listing.nft.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg className="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4">
        {/* Title and Creator */}
        <div className="mb-3">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1 truncate">
            {listing.nft?.name || `Token #${listing.tokenId}`}
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            by {formatAddress(listing.seller)}
          </p>
        </div>

        {/* Description */}
        {listing.nft?.description && (
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-3 line-clamp-2">
            {listing.nft.description}
          </p>
        )}

        {/* License Type */}
        <div className="mb-3">
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getLicenseTypeColor(listing.licenseType)}`}>
            {LICENSE_TYPE_LABELS[listing.licenseType]}
          </span>
        </div>

        {/* Duration */}
        <div className="mb-3">
          <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
            <svg className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Duration: {formatDuration(listing.duration)}
          </div>
        </div>

        {/* Royalty Info */}
        {listing.nft?.royaltyPercentage && listing.nft.royaltyPercentage > 0 && (
          <div className="mb-3">
            <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
              <svg className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
              </svg>
              Royalty: {listing.nft.royaltyPercentage}%
            </div>
          </div>
        )}

        {/* Price and Purchase Button */}
        <div className="flex items-center justify-between">
          <div>
            {isRoyaltyFree ? (
              <span className="text-lg font-bold text-green-600 dark:text-green-400">
                FREE
              </span>
            ) : (
              <div>
                <span className="text-lg font-bold text-gray-900 dark:text-white">
                  {price} ETH
                </span>
                {parseFloat(price) > 0 && (
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    ≈ ${(parseFloat(price) * 2000).toFixed(2)} USD
                  </p>
                )}
              </div>
            )}
          </div>

          <Button
            onClick={onPurchase}
            size="sm"
            className="ml-2"
          >
            {isRoyaltyFree ? 'Get License' : 'Purchase'}
          </Button>
        </div>

        {/* Listing Date */}
        <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Listed {listing.createdAt.toLocaleDateString()}
          </p>
        </div>
      </div>
    </div>
  );
};