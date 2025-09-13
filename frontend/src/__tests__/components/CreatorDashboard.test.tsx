import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CreatorDashboard } from '../../components/Marketplace/CreatorDashboard';
import { LicenseType } from '../../types/marketplace';

// Mock the useMarketplace hook
const mockUseMarketplace = {
  userListings: [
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
  cancelUserListing: vi.fn(),
  isCancelling: false,
  clearError: vi.fn()
};

vi.mock('../../hooks/useMarketplace', () => ({
  useMarketplace: () => mockUseMarketplace
}));

// Mock viem
vi.mock('viem', () => ({
  formatEther: vi.fn((value) => (Number(value) / 1e18).toString())
}));

describe('CreatorDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render dashboard header', () => {
    render(<CreatorDashboard />);
    
    expect(screen.getByText('Creator Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Manage your content listings and track your earnings')).toBeInTheDocument();
  });

  it('should render create new listing button', () => {
    render(<CreatorDashboard />);
    
    expect(screen.getByText('Create New Listing')).toBeInTheDocument();
  });

  it('should show loading spinner when loading', () => {
    const loadingMock = { ...mockUseMarketplace, loading: true };
    vi.mocked(require('../../hooks/useMarketplace').useMarketplace).mockReturnValue(loadingMock);
    
    render(<CreatorDashboard />);
    
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('should show error message when there is an error', () => {
    const errorMock = { ...mockUseMarketplace, error: 'Failed to load creator data' };
    vi.mocked(require('../../hooks/useMarketplace').useMarketplace).mockReturnValue(errorMock);
    
    render(<CreatorDashboard />);
    
    expect(screen.getByText('Failed to load creator data')).toBeInTheDocument();
  });

  it('should render creator stats cards', () => {
    render(<CreatorDashboard />);
    
    expect(screen.getByText('Total Listings')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument(); // Total listings count
    
    expect(screen.getByText('Active Listings')).toBeInTheDocument();
    expect(screen.getByText('Total Sales')).toBeInTheDocument();
    expect(screen.getByText('Total Earnings')).toBeInTheDocument();
  });

  it('should render user listings table', () => {
    render(<CreatorDashboard />);
    
    expect(screen.getByText('Your Listings')).toBeInTheDocument();
    expect(screen.getByText('Digital Art #1')).toBeInTheDocument();
    expect(screen.getByText('Token ID: 1')).toBeInTheDocument();
    expect(screen.getByText('Non-Exclusive License')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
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
    vi.mocked(require('../../hooks/useMarketplace').useMarketplace).mockReturnValue(emptyMock);
    
    render(<CreatorDashboard />);
    
    expect(screen.getByText('No listings yet')).toBeInTheDocument();
    expect(screen.getByText('Get started by creating your first content listing.')).toBeInTheDocument();
  });

  it('should open create listing modal when button is clicked', async () => {
    render(<CreatorDashboard />);
    
    const createButton = screen.getByText('Create New Listing');
    fireEvent.click(createButton);
    
    await waitFor(() => {
      expect(screen.getByText('Create New Listing')).toBeInTheDocument();
    });
  });

  it('should open cancel confirmation modal when cancel button is clicked', async () => {
    render(<CreatorDashboard />);
    
    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);
    
    await waitFor(() => {
      expect(screen.getByText('Cancel Listing')).toBeInTheDocument();
      expect(screen.getByText('Are you sure you want to cancel this listing? This action cannot be undone.')).toBeInTheDocument();
    });
  });

  it('should call cancelUserListing when cancel is confirmed', async () => {
    render(<CreatorDashboard />);
    
    // Open cancel modal
    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);
    
    await waitFor(() => {
      expect(screen.getByText('Cancel Listing')).toBeInTheDocument();
    });
    
    // Confirm cancellation
    const confirmCancelButton = screen.getByText('Cancel Listing');
    fireEvent.click(confirmCancelButton);
    
    await waitFor(() => {
      expect(mockUseMarketplace.cancelUserListing).toHaveBeenCalledWith('1');
    });
  });

  it('should close cancel modal when keep listing is clicked', async () => {
    render(<CreatorDashboard />);
    
    // Open cancel modal
    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);
    
    await waitFor(() => {
      expect(screen.getByText('Cancel Listing')).toBeInTheDocument();
    });
    
    // Click keep listing
    const keepButton = screen.getByText('Keep Listing');
    fireEvent.click(keepButton);
    
    await waitFor(() => {
      expect(screen.queryByText('Cancel Listing')).not.toBeInTheDocument();
    });
  });

  it('should render recent purchases section', () => {
    render(<CreatorDashboard />);
    
    expect(screen.getByText('Recent Purchases of Your Content')).toBeInTheDocument();
  });

  it('should show empty state for purchases when no purchases exist', () => {
    render(<CreatorDashboard />);
    
    expect(screen.getByText('No purchases yet')).toBeInTheDocument();
    expect(screen.getByText('When someone purchases a license for your content, it will appear here.')).toBeInTheDocument();
  });

  it('should render purchases table when purchases exist', () => {
    const purchasesMock = {
      ...mockUseMarketplace,
      userPurchases: [
        {
          id: '1',
          listingId: '1',
          buyer: '0x9876543210987654321098765432109876543210',
          price: '100000000000000000',
          timestamp: new Date('2024-01-15'),
          disputed: false,
          resolved: true,
          escrowReleaseTime: new Date('2024-01-18'),
          listing: mockUseMarketplace.userListings[0]
        }
      ]
    };
    vi.mocked(require('../../hooks/useMarketplace').useMarketplace).mockReturnValue(purchasesMock);
    
    render(<CreatorDashboard />);
    
    expect(screen.getByText('0x9876...3210')).toBeInTheDocument(); // Formatted buyer address
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });

  it('should display royalty-free listings correctly', () => {
    const royaltyFreeMock = {
      ...mockUseMarketplace,
      userListings: [
        {
          ...mockUseMarketplace.userListings[0],
          licenseType: LicenseType.ROYALTY_FREE,
          price: '0'
        }
      ]
    };
    vi.mocked(require('../../hooks/useMarketplace').useMarketplace).mockReturnValue(royaltyFreeMock);
    
    render(<CreatorDashboard />);
    
    expect(screen.getByText('FREE')).toBeInTheDocument();
    expect(screen.getByText('Royalty-Free License')).toBeInTheDocument();
  });

  it('should disable cancel button for inactive listings', () => {
    const inactiveMock = {
      ...mockUseMarketplace,
      userListings: [
        {
          ...mockUseMarketplace.userListings[0],
          active: false
        }
      ]
    };
    vi.mocked(require('../../hooks/useMarketplace').useMarketplace).mockReturnValue(inactiveMock);
    
    render(<CreatorDashboard />);
    
    expect(screen.getByText('Inactive')).toBeInTheDocument();
    expect(screen.queryByText('Cancel')).not.toBeInTheDocument();
  });

  it('should show loading state when cancelling listing', () => {
    const cancellingMock = { ...mockUseMarketplace, isCancelling: true };
    vi.mocked(require('../../hooks/useMarketplace').useMarketplace).mockReturnValue(cancellingMock);
    
    render(<CreatorDashboard />);
    
    const cancelButton = screen.getByText('Cancel');
    expect(cancelButton).toBeDisabled();
  });
});