import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MarketplacePage } from '../../pages/MarketplacePage';
import { LicenseType } from '../../types/marketplace';

// Mock the useMarketplace hook
const mockUseMarketplace = {
  listings: [
    {
      id: '1',
      tokenId: '1',
      seller: '0x1234567890123456789012345678901234567890',
      price: '100000000000000000', // 0.1 ETH in wei
      licenseType: LicenseType.NON_EXCLUSIVE,
      duration: 2592000, // 30 days
      active: true,
      createdAt: new Date('2024-01-01'),
      nft: {
        name: 'Digital Art #1',
        description: 'Beautiful digital artwork',
        image: 'https://example.com/image1.jpg',
        creator: '0x1234567890123456789012345678901234567890',
        royaltyPercentage: 10
      }
    }
  ],
  userListings: [
    {
      id: '2',
      tokenId: '2',
      seller: '0x1234567890123456789012345678901234567890',
      price: '50000000000000000', // 0.05 ETH in wei
      licenseType: LicenseType.EXCLUSIVE,
      duration: 604800, // 7 days
      active: true,
      createdAt: new Date('2024-01-02'),
      nft: {
        name: 'My Content #2',
        description: 'My original content',
        image: 'https://example.com/image2.jpg',
        creator: '0x1234567890123456789012345678901234567890',
        royaltyPercentage: 15
      }
    }
  ],
  userPurchases: [],
  userDisputes: [],
  creatorStats: {
    totalListings: 1,
    activeListings: 1,
    totalSales: 0,
    totalEarnings: '0',
    totalRoyalties: '0',
    averagePrice: '0.05'
  },
  loading: false,
  error: null,
  filterListings: vi.fn((filters) => mockUseMarketplace.listings),
  purchaseListing: vi.fn(),
  createListing: vi.fn(),
  cancelUserListing: vi.fn(),
  isPurchasing: false,
  isListingContent: false,
  isCancelling: false,
  clearError: vi.fn()
};

vi.mock('../../hooks/useMarketplace', () => ({
  useMarketplace: () => mockUseMarketplace
}));

// Mock viem
vi.mock('viem', () => ({
  formatEther: vi.fn((value) => (Number(value) / 1e18).toString()),
  parseEther: vi.fn((value) => BigInt(parseFloat(value) * 1e18))
}));

describe('Marketplace Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseMarketplace.filterListings.mockImplementation((filters) => mockUseMarketplace.listings);
  });

  it('should render marketplace page with tab navigation', () => {
    render(<MarketplacePage />);
    
    expect(screen.getByText('Browse Marketplace')).toBeInTheDocument();
    expect(screen.getByText('Creator Dashboard')).toBeInTheDocument();
  });

  it('should switch between browse and dashboard tabs', async () => {
    render(<MarketplacePage />);
    
    // Should start on browse tab
    expect(screen.getByText('Content Marketplace')).toBeInTheDocument();
    expect(screen.getByText('Discover and license digital content from creators worldwide')).toBeInTheDocument();
    
    // Switch to dashboard tab
    const dashboardTab = screen.getByText('Creator Dashboard');
    fireEvent.click(dashboardTab);
    
    await waitFor(() => {
      expect(screen.getByText('Manage your content listings and track your earnings')).toBeInTheDocument();
    });
  });

  it('should complete full purchase flow', async () => {
    render(<MarketplacePage />);
    
    // Find and click purchase button
    const purchaseButton = screen.getByText('Purchase');
    fireEvent.click(purchaseButton);
    
    // Purchase modal should open
    await waitFor(() => {
      expect(screen.getByText('Purchase License')).toBeInTheDocument();
    });
    
    // Check license details are displayed
    expect(screen.getByText('Digital Art #1')).toBeInTheDocument();
    expect(screen.getByText('Duration: 30 days')).toBeInTheDocument();
    
    // Agree to terms
    const termsCheckbox = screen.getByLabelText(/I agree to the license terms/);
    fireEvent.click(termsCheckbox);
    
    // Confirm purchase
    const confirmButton = screen.getByText(/Purchase for/);
    fireEvent.click(confirmButton);
    
    // Should call purchase function
    await waitFor(() => {
      expect(mockUseMarketplace.purchaseListing).toHaveBeenCalledWith('1', '0.1');
    });
  });

  it('should complete full listing creation flow', async () => {
    render(<MarketplacePage />);
    
    // Switch to dashboard
    const dashboardTab = screen.getByText('Creator Dashboard');
    fireEvent.click(dashboardTab);
    
    await waitFor(() => {
      expect(screen.getByText('Create New Listing')).toBeInTheDocument();
    });
    
    // Click create listing button
    const createButton = screen.getByText('Create New Listing');
    fireEvent.click(createButton);
    
    // Modal should open
    await waitFor(() => {
      expect(screen.getByText('Create New Listing')).toBeInTheDocument();
    });
    
    // Fill out form
    const tokenIdInput = screen.getByPlaceholderText('Enter the token ID of your NFT');
    fireEvent.change(tokenIdInput, { target: { value: '123' } });
    
    const priceInput = screen.getByPlaceholderText('0.1');
    fireEvent.change(priceInput, { target: { value: '0.2' } });
    
    const durationInput = screen.getByPlaceholderText('30');
    fireEvent.change(durationInput, { target: { value: '14' } });
    
    // Submit form
    const submitButton = screen.getByText('Create Listing');
    fireEvent.click(submitButton);
    
    // Should call create listing function
    await waitFor(() => {
      expect(mockUseMarketplace.createListing).toHaveBeenCalledWith(
        '123',
        '0.2',
        LicenseType.NON_EXCLUSIVE,
        1209600 // 14 days in seconds
      );
    });
  });

  it('should handle search and filtering workflow', async () => {
    render(<MarketplacePage />);
    
    // Use search
    const searchInput = screen.getByPlaceholderText('Search content, creators...');
    fireEvent.change(searchInput, { target: { value: 'Digital Art' } });
    
    await waitFor(() => {
      expect(mockUseMarketplace.filterListings).toHaveBeenCalledWith(
        expect.objectContaining({
          searchQuery: 'Digital Art'
        })
      );
    });
    
    // Apply license type filter
    const exclusiveCheckbox = screen.getByLabelText('Exclusive License');
    fireEvent.click(exclusiveCheckbox);
    
    await waitFor(() => {
      expect(mockUseMarketplace.filterListings).toHaveBeenCalledWith(
        expect.objectContaining({
          licenseTypes: [LicenseType.EXCLUSIVE]
        })
      );
    });
    
    // Apply price range filter
    const minPriceInput = screen.getByPlaceholderText('Min');
    const maxPriceInput = screen.getByPlaceholderText('Max');
    
    fireEvent.change(minPriceInput, { target: { value: '0.05' } });
    fireEvent.change(maxPriceInput, { target: { value: '0.15' } });
    
    await waitFor(() => {
      expect(mockUseMarketplace.filterListings).toHaveBeenCalledWith(
        expect.objectContaining({
          priceRange: { min: '0.05', max: '0.15' }
        })
      );
    });
    
    // Clear filters
    const clearButton = screen.getByText('Clear Filters');
    fireEvent.click(clearButton);
    
    await waitFor(() => {
      expect(searchInput).toHaveValue('');
      expect(minPriceInput).toHaveValue('');
      expect(maxPriceInput).toHaveValue('');
    });
  });

  it('should handle listing cancellation workflow', async () => {
    render(<MarketplacePage />);
    
    // Switch to dashboard
    const dashboardTab = screen.getByText('Creator Dashboard');
    fireEvent.click(dashboardTab);
    
    await waitFor(() => {
      expect(screen.getByText('My Content #2')).toBeInTheDocument();
    });
    
    // Click cancel button
    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);
    
    // Confirmation modal should open
    await waitFor(() => {
      expect(screen.getByText('Cancel Listing')).toBeInTheDocument();
      expect(screen.getByText('Are you sure you want to cancel this listing?')).toBeInTheDocument();
    });
    
    // Confirm cancellation
    const confirmCancelButton = screen.getByText('Cancel Listing');
    fireEvent.click(confirmCancelButton);
    
    // Should call cancel function
    await waitFor(() => {
      expect(mockUseMarketplace.cancelUserListing).toHaveBeenCalledWith('2');
    });
  });

  it('should handle error states gracefully', async () => {
    const errorMock = { ...mockUseMarketplace, error: 'Network error occurred' };
    vi.mocked(require('../../hooks/useMarketplace').useMarketplace).mockReturnValue(errorMock);
    
    render(<MarketplacePage />);
    
    expect(screen.getByText('Network error occurred')).toBeInTheDocument();
    
    // Should be able to dismiss error
    const dismissButton = screen.getByLabelText('Dismiss');
    fireEvent.click(dismissButton);
    
    expect(mockUseMarketplace.clearError).toHaveBeenCalled();
  });

  it('should show loading states during operations', async () => {
    const loadingMock = { ...mockUseMarketplace, isPurchasing: true };
    vi.mocked(require('../../hooks/useMarketplace').useMarketplace).mockReturnValue(loadingMock);
    
    render(<MarketplacePage />);
    
    // Open purchase modal
    const purchaseButton = screen.getByText('Purchase');
    fireEvent.click(purchaseButton);
    
    await waitFor(() => {
      expect(screen.getByText('Purchase License')).toBeInTheDocument();
    });
    
    // Agree to terms
    const termsCheckbox = screen.getByLabelText(/I agree to the license terms/);
    fireEvent.click(termsCheckbox);
    
    // Purchase button should show loading state
    expect(screen.getByText('Processing...')).toBeInTheDocument();
  });

  it('should handle royalty-free content correctly', async () => {
    const royaltyFreeListing = {
      ...mockUseMarketplace.listings[0],
      licenseType: LicenseType.ROYALTY_FREE,
      price: '0'
    };
    
    const royaltyFreeMock = {
      ...mockUseMarketplace,
      listings: [royaltyFreeListing],
      filterListings: vi.fn(() => [royaltyFreeListing])
    };
    
    vi.mocked(require('../../hooks/useMarketplace').useMarketplace).mockReturnValue(royaltyFreeMock);
    
    render(<MarketplacePage />);
    
    expect(screen.getByText('FREE')).toBeInTheDocument();
    expect(screen.getByText('Get License')).toBeInTheDocument();
    
    // Click get license button
    const getLicenseButton = screen.getByText('Get License');
    fireEvent.click(getLicenseButton);
    
    // Modal should open without terms agreement requirement
    await waitFor(() => {
      expect(screen.getByText('Purchase License')).toBeInTheDocument();
    });
    
    // Should be able to get license immediately
    const confirmButton = screen.getByText('Get License');
    fireEvent.click(confirmButton);
    
    await waitFor(() => {
      expect(royaltyFreeMock.purchaseListing).toHaveBeenCalledWith('1', '0');
    });
  });

  it('should display creator stats correctly', async () => {
    render(<MarketplacePage />);
    
    // Switch to dashboard
    const dashboardTab = screen.getByText('Creator Dashboard');
    fireEvent.click(dashboardTab);
    
    await waitFor(() => {
      expect(screen.getByText('Total Listings')).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument(); // Total listings count
      expect(screen.getByText('Active Listings')).toBeInTheDocument();
      expect(screen.getByText('Total Sales')).toBeInTheDocument();
      expect(screen.getByText('Total Earnings')).toBeInTheDocument();
    });
  });
});