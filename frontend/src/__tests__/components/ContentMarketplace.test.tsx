import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ContentMarketplace } from '../../components/Marketplace/ContentMarketplace';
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
    },
    {
      id: '2',
      tokenId: '2',
      seller: '0x2345678901234567890123456789012345678901',
      price: '50000000000000000', // 0.05 ETH in wei
      licenseType: LicenseType.EXCLUSIVE,
      duration: 604800, // 7 days
      active: true,
      createdAt: new Date('2024-01-02'),
      nft: {
        name: 'Music Track #2',
        description: 'Original music composition',
        image: 'https://example.com/image2.jpg',
        creator: '0x2345678901234567890123456789012345678901',
        royaltyPercentage: 15
      }
    }
  ],
  loading: false,
  error: null,
  filterListings: jest.fn((filters) => mockUseMarketplace.listings),
  purchaseListing: jest.fn(),
  isPurchasing: false,
  clearError: jest.fn()
};

jest.mock('../../hooks/useMarketplace', () => ({
  useMarketplace: () => mockUseMarketplace
}));

// Mock viem
jest.mock('viem', () => ({
  formatEther: jest.fn((value) => (Number(value) / 1e18).toString())
}));

describe('ContentMarketplace', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseMarketplace.filterListings.mockImplementation((filters) => mockUseMarketplace.listings);
  });

  it('should render marketplace header', () => {
    render(<ContentMarketplace />);
    
    expect(screen.getByText('Content Marketplace')).toBeInTheDocument();
    expect(screen.getByText('Discover and license digital content from creators worldwide')).toBeInTheDocument();
  });

  it('should render listings', () => {
    render(<ContentMarketplace />);
    
    expect(screen.getByText('Digital Art #1')).toBeInTheDocument();
    expect(screen.getByText('Music Track #2')).toBeInTheDocument();
  });

  it('should show loading spinner when loading', () => {
    const loadingMock = { ...mockUseMarketplace, loading: true };
    (require('../../hooks/useMarketplace').useMarketplace as jest.Mock).mockReturnValue(loadingMock);
    
    render(<ContentMarketplace />);
    
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('should show error message when there is an error', () => {
    const errorMock = { ...mockUseMarketplace, error: 'Failed to load marketplace data' };
    (require('../../hooks/useMarketplace').useMarketplace as jest.Mock).mockReturnValue(errorMock);
    
    render(<ContentMarketplace />);
    
    expect(screen.getByText('Failed to load marketplace data')).toBeInTheDocument();
  });

  it('should show no content message when no listings match filters', () => {
    mockUseMarketplace.filterListings.mockReturnValue([]);
    
    render(<ContentMarketplace />);
    
    expect(screen.getByText('No content found')).toBeInTheDocument();
    expect(screen.getByText('Try adjusting your filters or search terms to find more content.')).toBeInTheDocument();
  });

  it('should open purchase modal when purchase button is clicked', async () => {
    render(<ContentMarketplace />);
    
    const purchaseButtons = screen.getAllByText('Purchase');
    fireEvent.click(purchaseButtons[0]);
    
    await waitFor(() => {
      expect(screen.getByText('Purchase License')).toBeInTheDocument();
    });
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

  it('should update sort order when sort dropdown is changed', async () => {
    render(<ContentMarketplace />);
    
    const sortSelect = screen.getByDisplayValue('Newest');
    fireEvent.change(sortSelect, { target: { value: 'price_asc' } });
    
    await waitFor(() => {
      expect(mockUseMarketplace.filterListings).toHaveBeenCalledWith(
        expect.objectContaining({
          sortBy: 'price_asc'
        })
      );
    });
  });

  it('should clear filters when clear button is clicked', async () => {
    render(<ContentMarketplace />);
    
    // First add some filters
    const searchInput = screen.getByPlaceholderText('Search content, creators...');
    fireEvent.change(searchInput, { target: { value: 'test' } });
    
    await waitFor(() => {
      const clearButton = screen.getByText('Clear Filters');
      expect(clearButton).toBeInTheDocument();
      
      fireEvent.click(clearButton);
    });
    
    await waitFor(() => {
      expect(searchInput).toHaveValue('');
    });
  });

  it('should handle license type filter', async () => {
    render(<ContentMarketplace />);
    
    const exclusiveCheckbox = screen.getByLabelText('Exclusive License');
    fireEvent.click(exclusiveCheckbox);
    
    await waitFor(() => {
      expect(mockUseMarketplace.filterListings).toHaveBeenCalledWith(
        expect.objectContaining({
          licenseTypes: [LicenseType.EXCLUSIVE]
        })
      );
    });
  });

  it('should handle price range filter', async () => {
    render(<ContentMarketplace />);
    
    const minPriceInput = screen.getByPlaceholderText('Min');
    const maxPriceInput = screen.getByPlaceholderText('Max');
    
    fireEvent.change(minPriceInput, { target: { value: '0.01' } });
    fireEvent.change(maxPriceInput, { target: { value: '0.1' } });
    
    await waitFor(() => {
      expect(mockUseMarketplace.filterListings).toHaveBeenCalledWith(
        expect.objectContaining({
          priceRange: { min: '0.01', max: '0.1' }
        })
      );
    });
  });

  it('should handle creator address filter', async () => {
    render(<ContentMarketplace />);
    
    const creatorInput = screen.getByPlaceholderText('0x...');
    fireEvent.change(creatorInput, { target: { value: '0x1234567890123456789012345678901234567890' } });
    
    await waitFor(() => {
      expect(mockUseMarketplace.filterListings).toHaveBeenCalledWith(
        expect.objectContaining({
          creator: '0x1234567890123456789012345678901234567890'
        })
      );
    });
  });

  it('should show results count', () => {
    render(<ContentMarketplace />);
    
    expect(screen.getByText('Showing 2 results')).toBeInTheDocument();
  });

  it('should close purchase modal when cancel is clicked', async () => {
    render(<ContentMarketplace />);
    
    // Open modal
    const purchaseButtons = screen.getAllByText('Purchase');
    fireEvent.click(purchaseButtons[0]);
    
    await waitFor(() => {
      expect(screen.getByText('Purchase License')).toBeInTheDocument();
    });
    
    // Close modal
    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);
    
    await waitFor(() => {
      expect(screen.queryByText('Purchase License')).not.toBeInTheDocument();
    });
  });

  it('should call purchaseListing when purchase is confirmed', async () => {
    render(<ContentMarketplace />);
    
    // Open modal
    const purchaseButtons = screen.getAllByText('Purchase');
    fireEvent.click(purchaseButtons[0]);
    
    await waitFor(() => {
      expect(screen.getByText('Purchase License')).toBeInTheDocument();
    });
    
    // Agree to terms
    const termsCheckbox = screen.getByLabelText(/I agree to the license terms/);
    fireEvent.click(termsCheckbox);
    
    // Confirm purchase
    const confirmButton = screen.getByText(/Purchase for/);
    fireEvent.click(confirmButton);
    
    await waitFor(() => {
      expect(mockUseMarketplace.purchaseListing).toHaveBeenCalledWith('1', '0.1');
    });
  });
});