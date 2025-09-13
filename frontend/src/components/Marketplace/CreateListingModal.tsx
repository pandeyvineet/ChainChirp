import React, { useState } from 'react';
import { parseEther } from 'viem';
import { useMarketplace } from '../../hooks/useMarketplace';
import { LicenseType, LICENSE_TYPE_LABELS, LICENSE_TYPE_DESCRIPTIONS } from '../../types/marketplace';
import { Modal } from '../UI/Modal';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';

interface CreateListingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CreateListingModal: React.FC<CreateListingModalProps> = ({
  isOpen,
  onClose
}) => {
  const { createListing, isListingContent } = useMarketplace();
  
  const [formData, setFormData] = useState({
    tokenId: '',
    price: '',
    licenseType: LicenseType.NON_EXCLUSIVE,
    duration: '30' // days
  });
  
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!formData.tokenId) {
      setError('Token ID is required');
      return;
    }

    if (formData.licenseType !== LicenseType.ROYALTY_FREE && !formData.price) {
      setError('Price is required for paid licenses');
      return;
    }

    if (formData.licenseType !== LicenseType.ROYALTY_FREE && parseFloat(formData.price) <= 0) {
      setError('Price must be greater than 0');
      return;
    }

    if (!formData.duration || parseFloat(formData.duration) <= 0) {
      setError('Duration must be greater than 0');
      return;
    }

    try {
      const durationInSeconds = parseFloat(formData.duration) * 24 * 60 * 60; // Convert days to seconds
      const price = formData.licenseType === LicenseType.ROYALTY_FREE ? '0' : formData.price;
      
      await createListing(
        formData.tokenId,
        price,
        formData.licenseType,
        durationInSeconds
      );
      
      // Reset form and close modal
      setFormData({
        tokenId: '',
        price: '',
        licenseType: LicenseType.NON_EXCLUSIVE,
        duration: '30'
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create listing');
    }
  };

  const handleClose = () => {
    if (!isListingContent) {
      setFormData({
        tokenId: '',
        price: '',
        licenseType: LicenseType.NON_EXCLUSIVE,
        duration: '30'
      });
      setError(null);
      onClose();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create New Listing">
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Token ID */}
        <div>
          <label htmlFor="tokenId" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            NFT Token ID *
          </label>
          <input
            id="tokenId"
            type="text"
            required
            value={formData.tokenId}
            onChange={(e) => setFormData({ ...formData, tokenId: e.target.value })}
            placeholder="Enter the token ID of your NFT"
            className="w-full border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            disabled={isListingContent}
          />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            You must own this NFT to create a listing
          </p>
        </div>

        {/* License Type */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            License Type *
          </label>
          <div className="space-y-3">
            {Object.values(LicenseType).map((type) => (
              <label key={type} className="flex items-start">
                <input
                  type="radio"
                  name="licenseType"
                  value={type}
                  checked={formData.licenseType === type}
                  onChange={(e) => setFormData({ 
                    ...formData, 
                    licenseType: e.target.value as LicenseType,
                    price: e.target.value === LicenseType.ROYALTY_FREE ? '0' : formData.price
                  })}
                  className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600"
                  disabled={isListingContent}
                />
                <div className="ml-3">
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {LICENSE_TYPE_LABELS[type]}
                  </span>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {LICENSE_TYPE_DESCRIPTIONS[type]}
                  </p>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Price */}
        {formData.licenseType !== LicenseType.ROYALTY_FREE && (
          <div>
            <label htmlFor="price" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Price (ETH) *
            </label>
            <input
              id="price"
              type="number"
              required
              min="0"
              step="0.001"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              placeholder="0.1"
              className="w-full border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              disabled={isListingContent}
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Platform fee (2.5%) and creator royalties will be deducted automatically
            </p>
          </div>
        )}

        {/* Duration */}
        <div>
          <label htmlFor="duration" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            License Duration (days) *
          </label>
          <input
            id="duration"
            type="number"
            required
            min="1"
            value={formData.duration}
            onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
            placeholder="30"
            className="w-full border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            disabled={isListingContent}
          />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            How long the license will be valid for the buyer
          </p>
        </div>

        {/* Terms Notice */}
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-md p-4">
          <div className="flex">
            <svg className="h-5 w-5 text-blue-400 mr-2 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <p className="text-sm text-blue-600 dark:text-blue-400 font-medium">
                Important Terms
              </p>
              <ul className="text-xs text-blue-600 dark:text-blue-400 mt-1 space-y-1">
                <li>• You must own the NFT to create a listing</li>
                <li>• Payments are held in escrow for 3 days after purchase</li>
                <li>• Buyers can dispute purchases within 7 days</li>
                <li>• Platform fee (2.5%) is deducted from each sale</li>
                <li>• Creator royalties are automatically distributed</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md p-3">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex justify-end space-x-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isListingContent}
          >
            Cancel
          </Button>
          
          <Button
            type="submit"
            disabled={isListingContent}
            className="min-w-[120px]"
          >
            {isListingContent ? (
              <div className="flex items-center">
                <LoadingSpinner size="sm" className="mr-2" />
                Creating...
              </div>
            ) : (
              'Create Listing'
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
};