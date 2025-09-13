import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ContentMarketplace } from '../../components/Marketplace/ContentMarketplace';
import { CreatorDashboard } from '../../components/Marketplace/CreatorDashboard';
import { ListingCard } from '../../components/Marketplace/ListingCard';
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
  userListings: [],
  userPurchases: [],
  userDisputes: [],
  creatorStats: {
    totalListings: 1,
    activeListings: 1,
    totalSales: 0,
    totalEarnings: '0',
    totalRoyalties: '0',
    averagePrice: '0.1'
  },
  loading: false,
  error: null,
  filterListings: jest.fn((filters) => mockUseMarketplace.listings),
  purchaseListing: jest.fn(),
  createListing: jest.fn(),
  cancelUserListing: jest.fn(),
  isPurchasing: false,
  isListingContent: false,
  isCancelling: false,
  clearError: jest.fn()
};

jest.mock('../../hooks/useMarketplace', () => ({
  useMarketplace: () => mockUseMarketplace
}));

// Mock viem
jest.mock('viem', () => ({
  formatEther: jest.fn((value) => (Number(value) / 1e18).toString()),
  parseEther: jest.fn((value) => BigInt(parseFloat(value) * 1e18))
}));

describe('Marketplace Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseMarketplace.filterListings.mockImplementation((filters) => mockUseMarketplace.listings);
  });

  describe('ContentMarketplace', () => {
    it('should render marketplace header', () => {
      render(<ContentMarketplace />);
      
      expect(screen.getByText('Content Marketplace')).toBeInTheDocument();
      expect(screen.getByText('Discover and license digital content from creators worldwide')).toBeInTheDocument();
    });

    it('should render listings', () => {
      render(<ContentMarketplace />);
      
      expect(screen.getByText('Digital Art #1')).toBeInTheDocument();
    });

    it('should show no content message when no listings match filters', () => {
      mockUseMarketplace.filterListings.mockReturnValue([]);
      
      render(<ContentMarketplace />);
      
      expect(screen.getByText('No content found')).toBeInTheDocument();
    });

    it('should filter listings when search is used', async () => {
      render(<ContentMarketplace />);
      
      const searchInput = screen.getByPlaceholderText('Search content, creators...');
      fireEvent.change(searchInput, { target: { value: 'Digital Art' } });
      
      await waitFor(() => {
        expect(mockUseMarketplace.filterListings).toHaveBeenCalledWith(
          expect.objectContaining({
            searchQuery: 'Digital Art'
          })
        );
      });
    });
  });

  describe('ListingCard', () => {
    const mockOnPurchase = jest.fn();
    const mockListing = mockUseMarketplace.listings[0];

    beforeEach(() => {
      mockOnPurchase.mockClear();
    });

    it('should render listing information', () => {
      render(<ListingCard listing={mockListing} onPurchase={mockOnPurchase} />);
      
      expect(screen.getByText('Digital Art #1')).toBeInTheDocument();
      expect(screen.getByText('by 0x1234...7890')).toBeInTheDocument();
      expect(screen.getByText('Beautiful digital artwork')).toBeInTheDocument();
      expect(screen.getByText('Non-Exclusive License')).toBeInTheDocument();
    });

    it('should call onPurchase when purchase button is clicked', () => {
      render(<ListingCard listing={mockListing} onPurchase={mockOnPurchase} />);
      
      const purchaseButton = screen.getByText('Purchase');
      fireEvent.click(purchaseButton);
      
      expect(mockOnPurchase).toHaveBeenCalledTimes(1);
    });

    it('should display FREE for royalty-free licenses', () => {
      const royaltyFreeListing = {
        ...mockListing,
        licenseType: LicenseType.ROYALTY_FREE,
        price: '0'
      };
      
      render(<ListingCard listing={royaltyFreeListing} onPurchase={mockOnPurchase} />);
      
      expect(screen.getByText('FREE')).toBeInTheDocument();
      expect(screen.getByText('Get License')).toBeInTheDocument();
    });
  });

  describe('CreatorDashboard', () => {
    it('should render dashboard header', () => {
      render(<CreatorDashboard />);
      
      expect(screen.getByText('Creator Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Manage your content listings and track your earnings')).toBeInTheDocument();
    });

    it('should render create new listing button', () => {
      render(<CreatorDashboard />);
      
      expect(screen.getByText('Create New Listing')).toBeInTheDocument();
    });

    it('should render creator stats cards', () => {
      render(<CreatorDashboard />);
      
      expect(screen.getByText('Total Listings')).toBeInTheDocument();
      expect(screen.getByText('Active Listings')).toBeInTheDocument();
      expect(screen.getByText('Total Sales')).toBeInTheDocument();
      expect(screen.getByText('Total Earnings')).toBeInTheDocument();
    });

    it('should show empty state when no listings exist', () => {
      const emptyMock = { 
        ...mockUseMarketplace, 
        userListings: [],
        creatorStats: {
          ...mockUseMarketplace.creatorStats!,
          totalListings: 0,
          activeListings: 0
        }
      };
      
      (require('../../hooks/useMarketplace').useMarketplace as jest.Mock).mockReturnValue(emptyMock);
      
      render(<CreatorDashboard />);
      
      expect(screen.getByText('No listings yet')).toBeInTheDocument();
      expect(screen.getByText('Get started by creating your first content listing.')).toBeInTheDocument();
    });
  });
});