import React, { useState, useMemo } from 'react';
import { formatEther } from 'viem';
import { useMarketplace } from '../../hooks/useMarketplace';
import { 
  LicenseType, 
  MarketplaceFilters,
  LICENSE_TYPE_LABELS,
  LICENSE_TYPE_DESCRIPTIONS 
} from '../../types/marketplace';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { ErrorMessage } from '../UI/ErrorMessage';
import { MarketplaceFiltersPanel } from './MarketplaceFiltersPanel';
import { ListingCard } from './ListingCard';
import { PurchaseModal } from './PurchaseModal';

export const ContentMarketplace: React.FC = () => {
  const {
    listings,
    loading,
    error,
    filterListings,
    purchaseListing,
    isPurchasing,
    clearError
  } = useMarketplace();

  const [filters, setFilters] = useState<MarketplaceFilters>({
    licenseTypes: [],
    priceRange: { min: '', max: '' },
    sortBy: 'newest',
    searchQuery: '',
    creator: ''
  });

  const [selectedListing, setSelectedListing] = useState<string | null>(null);
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);

  // Filter and sort listings
  const filteredListings = useMemo(() => {
    return filterListings(filters);
  }, [filterListings, filters]);

  const handlePurchase = async (listingId: string, price: string) => {
    try {
      await purchaseListing(listingId, formatEther(BigInt(price)));
      setShowPurchaseModal(false);
      setSelectedListing(null);
    } catch (err) {
      console.error('Purchase failed:', err);
    }
  };

  const openPurchaseModal = (listingId: string) => {
    setSelectedListing(listingId);
    setShowPurchaseModal(true);
  };

  const closePurchaseModal = () => {
    setShowPurchaseModal(false);
    setSelectedListing(null);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-96">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Content Marketplace
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Discover and license digital content from creators worldwide
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-6">
          <ErrorMessage message={error} onDismiss={clearError} />
        </div>
      )}

      {/* Filters */}
      <div className="mb-8">
        <MarketplaceFiltersPanel
          filters={filters}
          onFiltersChange={setFilters}
          totalResults={filteredListings.length}
        />
      </div>

      {/* Results */}
      {filteredListings.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-gray-400 mb-4">
            <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
            No content found
          </h3>
          <p className="text-gray-600 dark:text-gray-400">
            Try adjusting your filters or search terms to find more content.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredListings.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              onPurchase={() => openPurchaseModal(listing.id)}
            />
          ))}
        </div>
      )}

      {/* Purchase Modal */}
      {showPurchaseModal && selectedListing && (
        <PurchaseModal
          listing={filteredListings.find(l => l.id === selectedListing)!}
          isOpen={showPurchaseModal}
          onClose={closePurchaseModal}
          onConfirm={handlePurchase}
          isLoading={isPurchasing}
        />
      )}
    </div>
  );
};