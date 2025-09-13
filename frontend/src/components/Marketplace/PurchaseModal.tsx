import React, { useState } from 'react';
import { formatEther } from 'viem';
import { Listing, LICENSE_TYPE_DESCRIPTIONS, LicenseType } from '../../types/marketplace';
import { Modal } from '../UI/Modal';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';

interface PurchaseModalProps {
  listing: Listing;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (listingId: string, price: string) => Promise<void>;
  isLoading: boolean;
}

export const PurchaseModal: React.FC<PurchaseModalProps> = ({
  listing,
  isOpen,
  onClose,
  onConfirm,
  isLoading
}) => {
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const price = formatEther(BigInt(listing.price));
  const isRoyaltyFree = listing.licenseType === LicenseType.ROYALTY_FREE;

  // Calculate fees
  const platformFeePercentage = 2.5;
  const platformFee = isRoyaltyFree ? 0 : (parseFloat(price) * platformFeePercentage) / 100;
  const royaltyFee = isRoyaltyFree ? 0 : (parseFloat(price) * (listing.nft?.royaltyPercentage || 0)) / 100;
  const totalCost = parseFloat(price);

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

  const handleConfirm = async () => {
    if (!agreedToTerms && !isRoyaltyFree) {
      setError('Please agree to the license terms to continue.');
      return;
    }

    setError(null);
    
    try {
      await onConfirm(listing.id, listing.price);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Purchase failed. Please try again.');
    }
  };

  const formatAddress = (address: string): string => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Purchase License">
      <div className="space-y-6">
        {/* Content Preview */}
        <div className="flex items-start space-x-4">
          <div className="w-20 h-20 bg-gray-100 dark:bg-gray-700 rounded-lg overflow-hidden flex-shrink-0">
            {listing.nft?.image ? (
              <img
                src={listing.nft.image}
                alt={listing.nft.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <svg className="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 002 2z" />
                </svg>
              </div>
            )}
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              {listing.nft?.name || `Token #${listing.tokenId}`}
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              by {formatAddress(listing.seller)}
            </p>
            {listing.nft?.description && (
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {listing.nft.description}
              </p>
            )}
          </div>
        </div>

        {/* License Details */}
        <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
          <h4 className="font-semibold text-gray-900 dark:text-white mb-3">License Details</h4>
          
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600 dark:text-gray-400">License Type:</span>
              <span className="font-medium text-gray-900 dark:text-white">
                {listing.licenseType.replace('_', ' ')}
              </span>
            </div>
            
            <div className="flex justify-between">
              <span className="text-gray-600 dark:text-gray-400">Duration:</span>
              <span className="font-medium text-gray-900 dark:text-white">
                {formatDuration(listing.duration)}
              </span>
            </div>
            
            {listing.nft?.royaltyPercentage && listing.nft.royaltyPercentage > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Creator Royalty:</span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {listing.nft.royaltyPercentage}%
                </span>
              </div>
            )}
          </div>

          <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-600">
            <p className="text-xs text-gray-600 dark:text-gray-400">
              {LICENSE_TYPE_DESCRIPTIONS[listing.licenseType]}
            </p>
          </div>
        </div>

        {/* Price Breakdown */}
        {!isRoyaltyFree && (
          <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
            <h4 className="font-semibold text-gray-900 dark:text-white mb-3">Price Breakdown</h4>
            
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">License Price:</span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {price} ETH
                </span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Platform Fee ({platformFeePercentage}%):</span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {platformFee.toFixed(6)} ETH
                </span>
              </div>
              
              {royaltyFee > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">
                    Creator Royalty ({listing.nft?.royaltyPercentage}%):
                  </span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    {royaltyFee.toFixed(6)} ETH
                  </span>
                </div>
              )}
              
              <div className="pt-2 border-t border-gray-200 dark:border-gray-600">
                <div className="flex justify-between">
                  <span className="font-semibold text-gray-900 dark:text-white">Total:</span>
                  <span className="font-bold text-gray-900 dark:text-white">
                    {totalCost.toFixed(6)} ETH
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 text-right">
                  ≈ ${(totalCost * 2000).toFixed(2)} USD
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Terms Agreement */}
        {!isRoyaltyFree && (
          <div className="flex items-start space-x-3">
            <input
              id="terms"
              type="checkbox"
              checked={agreedToTerms}
              onChange={(e) => setAgreedToTerms(e.target.checked)}
              className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600 rounded"
            />
            <label htmlFor="terms" className="text-sm text-gray-600 dark:text-gray-400">
              I agree to the license terms and understand that this purchase grants me the specified 
              usage rights for the duration indicated. I acknowledge that payment will be processed 
              through the smart contract with escrow protection.
            </label>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md p-3">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex justify-end space-x-3">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
          >
            Cancel
          </Button>
          
          <Button
            onClick={handleConfirm}
            disabled={isLoading || (!agreedToTerms && !isRoyaltyFree)}
            className="min-w-[120px]"
          >
            {isLoading ? (
              <div className="flex items-center">
                <LoadingSpinner size="sm" className="mr-2" />
                Processing...
              </div>
            ) : (
              isRoyaltyFree ? 'Get License' : `Purchase for ${totalCost.toFixed(4)} ETH`
            )}
          </Button>
        </div>

        {/* Escrow Notice */}
        {!isRoyaltyFree && (
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-md p-3">
            <div className="flex">
              <svg className="h-5 w-5 text-blue-400 mr-2 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="text-sm text-blue-600 dark:text-blue-400 font-medium">
                  Escrow Protection
                </p>
                <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                  Your payment will be held in escrow for 3 days, giving you time to dispute 
                  if there are any issues with the licensed content.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};