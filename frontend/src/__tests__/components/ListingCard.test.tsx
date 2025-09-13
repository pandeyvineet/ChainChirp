import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ListingCard } from '../../components/Marketplace/ListingCard';
import { LicenseType } from '../../types/marketplace';

// Mock viem
vi.mock('viem', () => ({
  formatEther: vi.fn((value) => (Number(value) / 1e18).toString())
}));

const mockListing = {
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
};

describe('ListingCard', () => {
  const mockOnPurchase = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render listing information', () => {
    render(<ListingCard listing={mockListing} onPurchase={mockOnPurchase} />);
    
    expect(screen.getByText('Digital Art #1')).toBeInTheDocument();
    expect(screen.getByText('by 0x1234...7890')).toBeInTheDocument();
    expect(screen.getByText('Beautiful digital artwork')).toBeInTheDocument();
    expect(screen.getByText('Non-Exclusive License')).toBeInTheDocument();
  });

  it('should render NFT image', () => {
    render(<ListingCard listing={mockListing} onPurchase={mockOnPurchase} />);
    
    const image = screen.getByAltText('Digital Art #1');
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute('src', 'https://example.com/image1.jpg');
  });

  it('should render placeholder when no image is available', () => {
    const listingWithoutImage = {
      ...mockListing,
      nft: {
        ...mockListing.nft!,
        image: ''
      }
    };
    
    render(<ListingCard listing={listingWithoutImage} onPurchase={mockOnPurchase} />);
    
    // Should render SVG placeholder
    expect(screen.getByRole('img', { hidden: true })).toBeInTheDocument();
  });

  it('should format duration correctly', () => {
    render(<ListingCard listing={mockListing} onPurchase={mockOnPurchase} />);
    
    expect(screen.getByText('Duration: 30 days')).toBeInTheDocument();
  });

  it('should format duration for hours', () => {
    const shortDurationListing = {
      ...mockListing,
      duration: 7200 // 2 hours
    };
    
    render(<ListingCard listing={shortDurationListing} onPurchase={mockOnPurchase} />);
    
    expect(screen.getByText('Duration: 2 hours')).toBeInTheDocument();
  });

  it('should format duration for less than 1 hour', () => {
    const veryShortDurationListing = {
      ...mockListing,
      duration: 1800 // 30 minutes
    };
    
    render(<ListingCard listing={veryShortDurationListing} onPurchase={mockOnPurchase} />);
    
    expect(screen.getByText('Duration: Less than 1 hour')).toBeInTheDocument();
  });

  it('should display royalty information', () => {
    render(<ListingCard listing={mockListing} onPurchase={mockOnPurchase} />);
    
    expect(screen.getByText('Royalty: 10%')).toBeInTheDocument();
  });

  it('should not display royalty information when royalty is 0', () => {
    const noRoyaltyListing = {
      ...mockListing,
      nft: {
        ...mockListing.nft!,
        royaltyPercentage: 0
      }
    };
    
    render(<ListingCard listing={noRoyaltyListing} onPurchase={mockOnPurchase} />);
    
    expect(screen.queryByText(/Royalty:/)).not.toBeInTheDocument();
  });

  it('should display price for paid licenses', () => {
    render(<ListingCard listing={mockListing} onPurchase={mockOnPurchase} />);
    
    expect(screen.getByText('0.1 ETH')).toBeInTheDocument();
    expect(screen.getByText('≈ $200.00 USD')).toBeInTheDocument();
    expect(screen.getByText('Purchase')).toBeInTheDocument();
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
    expect(screen.queryByText(/USD/)).not.toBeInTheDocument();
  });

  it('should display correct license type colors', () => {
    // Test exclusive license
    const exclusiveListing = {
      ...mockListing,
      licenseType: LicenseType.EXCLUSIVE
    };
    
    const { rerender } = render(<ListingCard listing={exclusiveListing} onPurchase={mockOnPurchase} />);
    
    const exclusiveBadge = screen.getByText('Exclusive License');
    expect(exclusiveBadge).toHaveClass('bg-purple-100', 'text-purple-800');
    
    // Test royalty-free license
    const royaltyFreeListing = {
      ...mockListing,
      licenseType: LicenseType.ROYALTY_FREE
    };
    
    rerender(<ListingCard listing={royaltyFreeListing} onPurchase={mockOnPurchase} />);
    
    const royaltyFreeBadge = screen.getByText('Royalty-Free License');
    expect(royaltyFreeBadge).toHaveClass('bg-green-100', 'text-green-800');
  });

  it('should call onPurchase when purchase button is clicked', () => {
    render(<ListingCard listing={mockListing} onPurchase={mockOnPurchase} />);
    
    const purchaseButton = screen.getByText('Purchase');
    fireEvent.click(purchaseButton);
    
    expect(mockOnPurchase).toHaveBeenCalledTimes(1);
  });

  it('should display listing date', () => {
    render(<ListingCard listing={mockListing} onPurchase={mockOnPurchase} />);
    
    expect(screen.getByText('Listed 1/1/2024')).toBeInTheDocument();
  });

  it('should render fallback content when NFT data is missing', () => {
    const listingWithoutNFT = {
      ...mockListing,
      nft: undefined
    };
    
    render(<ListingCard listing={listingWithoutNFT} onPurchase={mockOnPurchase} />);
    
    expect(screen.getByText('Token #1')).toBeInTheDocument();
    expect(screen.queryByText('Beautiful digital artwork')).not.toBeInTheDocument();
  });

  it('should handle zero price correctly', () => {
    const zeroPriceListing = {
      ...mockListing,
      price: '0'
    };
    
    render(<ListingCard listing={zeroPriceListing} onPurchase={mockOnPurchase} />);
    
    expect(screen.getByText('0 ETH')).toBeInTheDocument();
    expect(screen.queryByText(/USD/)).not.toBeInTheDocument();
  });

  it('should truncate long descriptions', () => {
    const longDescriptionListing = {
      ...mockListing,
      nft: {
        ...mockListing.nft!,
        description: 'This is a very long description that should be truncated when displayed in the card to prevent it from taking up too much space and making the card look unbalanced.'
      }
    };
    
    render(<ListingCard listing={longDescriptionListing} onPurchase={mockOnPurchase} />);
    
    const description = screen.getByText(/This is a very long description/);
    expect(description).toHaveClass('line-clamp-2');
  });

  it('should format seller address correctly', () => {
    render(<ListingCard listing={mockListing} onPurchase={mockOnPurchase} />);
    
    expect(screen.getByText('by 0x1234...7890')).toBeInTheDocument();
  });
});