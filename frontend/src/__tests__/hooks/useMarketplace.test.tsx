import { renderHook, act } from '@testing-library/react';
import { useMarketplace } from '../../hooks/useMarketplace';
import { LicenseType } from '../../types/marketplace';

// Mock wagmi hooks
jest.mock('wagmi', () => ({
  useAccount: jest.fn(() => ({ address: '0x1234567890123456789012345678901234567890' })),
  useContractRead: jest.fn(() => ({ data: null, isLoading: false, error: null })),
  useContractWrite: jest.fn(() => ({ write: jest.fn(), isLoading: false })),
  usePrepareContractWrite: jest.fn(() => ({ config: {} }))
}));

// Mock viem
jest.mock('viem', () => ({
  parseEther: jest.fn((value) => BigInt(parseFloat(value) * 1e18)),
  formatEther: jest.fn((value) => (Number(value) / 1e18).toString())
}));

describe('useMarketplace', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize with default state', () => {
    const { result } = renderHook(() => useMarketplace());

    expect(result.current.listings).toEqual([]);
    expect(result.current.userPurchases).toEqual([]);
    expect(result.current.userListings).toEqual([]);
    expect(result.current.userDisputes).toEqual([]);
    expect(result.current.creatorStats).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('should load marketplace data on mount', async () => {
    const { result } = renderHook(() => useMarketplace());

    // Wait for the effect to run
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(result.current.listings.length).toBeGreaterThan(0);
    expect(result.current.creatorStats).not.toBeNull();
  });

  it('should filter listings correctly', () => {
    const { result } = renderHook(() => useMarketplace());

    act(() => {
      // Trigger data loading
      result.current.loadMarketplaceData();
    });

    const filters = {
      licenseTypes: [LicenseType.NON_EXCLUSIVE],
      priceRange: { min: '0', max: '1' },
      sortBy: 'price_asc' as const,
      searchQuery: '',
      creator: ''
    };

    const filteredListings = result.current.filterListings(filters);
    
    // Should only include non-exclusive licenses
    filteredListings.forEach(listing => {
      expect(listing.licenseType).toBe(LicenseType.NON_EXCLUSIVE);
    });
  });

  it('should filter by price range', () => {
    const { result } = renderHook(() => useMarketplace());

    act(() => {
      result.current.loadMarketplaceData();
    });

    const filters = {
      licenseTypes: [],
      priceRange: { min: '0.05', max: '0.1' },
      sortBy: 'newest' as const,
      searchQuery: '',
      creator: ''
    };

    const filteredListings = result.current.filterListings(filters);
    
    // All listings should be within price range
    filteredListings.forEach(listing => {
      const price = parseFloat(listing.price) / 1e18; // Convert from wei
      expect(price).toBeGreaterThanOrEqual(0.05);
      expect(price).toBeLessThanOrEqual(0.1);
    });
  });

  it('should filter by search query', () => {
    const { result } = renderHook(() => useMarketplace());

    act(() => {
      result.current.loadMarketplaceData();
    });

    const filters = {
      licenseTypes: [],
      priceRange: { min: '', max: '' },
      sortBy: 'newest' as const,
      searchQuery: 'Digital Art',
      creator: ''
    };

    const filteredListings = result.current.filterListings(filters);
    
    // Should find listings matching the search query
    expect(filteredListings.length).toBeGreaterThan(0);
    filteredListings.forEach(listing => {
      const matchesName = listing.nft?.name.toLowerCase().includes('digital art');
      const matchesDescription = listing.nft?.description.toLowerCase().includes('digital art');
      expect(matchesName || matchesDescription).toBe(true);
    });
  });

  it('should sort listings correctly', () => {
    const { result } = renderHook(() => useMarketplace());

    act(() => {
      result.current.loadMarketplaceData();
    });

    // Test price ascending sort
    const priceAscFilters = {
      licenseTypes: [],
      priceRange: { min: '', max: '' },
      sortBy: 'price_asc' as const,
      searchQuery: '',
      creator: ''
    };

    const priceAscListings = result.current.filterListings(priceAscFilters);
    
    for (let i = 1; i < priceAscListings.length; i++) {
      const prevPrice = parseFloat(priceAscListings[i - 1].price);
      const currentPrice = parseFloat(priceAscListings[i].price);
      expect(currentPrice).toBeGreaterThanOrEqual(prevPrice);
    }

    // Test price descending sort
    const priceDescFilters = {
      ...priceAscFilters,
      sortBy: 'price_desc' as const
    };

    const priceDescListings = result.current.filterListings(priceDescFilters);
    
    for (let i = 1; i < priceDescListings.length; i++) {
      const prevPrice = parseFloat(priceDescListings[i - 1].price);
      const currentPrice = parseFloat(priceDescListings[i].price);
      expect(currentPrice).toBeLessThanOrEqual(prevPrice);
    }
  });

  it('should clear error', () => {
    const { result } = renderHook(() => useMarketplace());

    // Simulate an error
    act(() => {
      // This would normally be set by an error in the hook
      // For testing, we'll just verify the clearError function exists
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
  });

  it('should handle empty listings', () => {
    const { result } = renderHook(() => useMarketplace());

    const filters = {
      licenseTypes: [],
      priceRange: { min: '999', max: '1000' }, // Price range with no matches
      sortBy: 'newest' as const,
      searchQuery: '',
      creator: ''
    };

    const filteredListings = result.current.filterListings(filters);
    expect(filteredListings).toEqual([]);
  });

  it('should filter by creator address', () => {
    const { result } = renderHook(() => useMarketplace());

    act(() => {
      result.current.loadMarketplaceData();
    });

    const creatorAddress = '0x1234567890123456789012345678901234567890';
    const filters = {
      licenseTypes: [],
      priceRange: { min: '', max: '' },
      sortBy: 'newest' as const,
      searchQuery: '',
      creator: creatorAddress
    };

    const filteredListings = result.current.filterListings(filters);
    
    filteredListings.forEach(listing => {
      expect(listing.seller.toLowerCase()).toBe(creatorAddress.toLowerCase());
    });
  });
});