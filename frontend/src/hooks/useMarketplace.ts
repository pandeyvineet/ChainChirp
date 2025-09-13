import { useState, useEffect, useCallback } from 'react';
import { useAccount, useContractRead, useContractWrite, usePrepareContractWrite } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { 
  Listing, 
  Purchase, 
  Dispute, 
  LicenseType, 
  MarketplaceFilters,
  CreatorStats 
} from '../types/marketplace';

// Mock ABI - in real implementation, this would be imported from generated types
const MARKETPLACE_ABI = [
  {
    name: 'listContent',
    type: 'function',
    inputs: [
      { name: 'tokenId', type: 'uint256' },
      { name: 'price', type: 'uint256' },
      { name: 'licenseType', type: 'uint8' },
      { name: 'duration', type: 'uint256' }
    ]
  },
  {
    name: 'purchaseLicense',
    type: 'function',
    inputs: [{ name: 'listingId', type: 'uint256' }],
    payable: true
  },
  {
    name: 'cancelListing',
    type: 'function',
    inputs: [{ name: 'listingId', type: 'uint256' }]
  },
  {
    name: 'createDispute',
    type: 'function',
    inputs: [
      { name: 'purchaseId', type: 'uint256' },
      { name: 'reason', type: 'string' }
    ]
  },
  {
    name: 'releaseEscrow',
    type: 'function',
    inputs: [{ name: 'purchaseId', type: 'uint256' }]
  }
] as const;

const MARKETPLACE_ADDRESS = process.env.VITE_MARKETPLACE_CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000';

export function useMarketplace() {
  const { address } = useAccount();
  const [listings, setListings] = useState<Listing[]>([]);
  const [userPurchases, setUserPurchases] = useState<Purchase[]>([]);
  const [userListings, setUserListings] = useState<Listing[]>([]);
  const [userDisputes, setUserDisputes] = useState<Dispute[]>([]);
  const [creatorStats, setCreatorStats] = useState<CreatorStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Mock data for development - replace with actual contract calls
  const mockListings: Listing[] = [
    {
      id: '1',
      tokenId: '1',
      seller: '0x1234567890123456789012345678901234567890',
      price: parseEther('0.1').toString(),
      licenseType: LicenseType.NON_EXCLUSIVE,
      duration: 86400 * 30, // 30 days
      active: true,
      createdAt: new Date(),
      nft: {
        name: 'Digital Art #1',
        description: 'Beautiful digital artwork',
        image: 'https://via.placeholder.com/300x300',
        creator: '0x1234567890123456789012345678901234567890',
        royaltyPercentage: 10
      }
    },
    {
      id: '2',
      tokenId: '2',
      seller: '0x2345678901234567890123456789012345678901',
      price: parseEther('0.05').toString(),
      licenseType: LicenseType.EXCLUSIVE,
      duration: 86400 * 7, // 7 days
      active: true,
      createdAt: new Date(Date.now() - 86400000),
      nft: {
        name: 'Music Track #2',
        description: 'Original music composition',
        image: 'https://via.placeholder.com/300x300',
        creator: '0x2345678901234567890123456789012345678901',
        royaltyPercentage: 15
      }
    }
  ];

  // List content for licensing
  const { config: listContentConfig } = usePrepareContractWrite({
    address: MARKETPLACE_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'listContent',
  });

  const { write: listContent, isLoading: isListingContent } = useContractWrite(listContentConfig);

  // Purchase license
  const { config: purchaseConfig } = usePrepareContractWrite({
    address: MARKETPLACE_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'purchaseLicense',
  });

  const { write: purchaseLicense, isLoading: isPurchasing } = useContractWrite(purchaseConfig);

  // Cancel listing
  const { config: cancelConfig } = usePrepareContractWrite({
    address: MARKETPLACE_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'cancelListing',
  });

  const { write: cancelListing, isLoading: isCancelling } = useContractWrite(cancelConfig);

  // Create dispute
  const { config: disputeConfig } = usePrepareContractWrite({
    address: MARKETPLACE_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'createDispute',
  });

  const { write: createDispute, isLoading: isCreatingDispute } = useContractWrite(disputeConfig);

  // Load marketplace data
  const loadMarketplaceData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      // In real implementation, fetch from contract and backend
      setListings(mockListings);
      
      if (address) {
        // Filter user's listings and purchases
        const userOwnedListings = mockListings.filter(
          listing => listing.seller.toLowerCase() === address.toLowerCase()
        );
        setUserListings(userOwnedListings);
        
        // Mock user purchases and disputes
        setUserPurchases([]);
        setUserDisputes([]);
        
        // Mock creator stats
        setCreatorStats({
          totalListings: userOwnedListings.length,
          activeListings: userOwnedListings.filter(l => l.active).length,
          totalSales: 0,
          totalEarnings: '0',
          totalRoyalties: '0',
          averagePrice: userOwnedListings.length > 0 
            ? (userOwnedListings.reduce((sum, l) => sum + parseFloat(formatEther(BigInt(l.price))), 0) / userOwnedListings.length).toString()
            : '0'
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load marketplace data');
    } finally {
      setLoading(false);
    }
  }, [address]);

  // Filter listings
  const filterListings = useCallback((filters: MarketplaceFilters): Listing[] => {
    return listings.filter(listing => {
      // License type filter
      if (filters.licenseTypes.length > 0 && !filters.licenseTypes.includes(listing.licenseType)) {
        return false;
      }

      // Price range filter
      const price = parseFloat(formatEther(BigInt(listing.price)));
      const minPrice = filters.priceRange.min ? parseFloat(filters.priceRange.min) : 0;
      const maxPrice = filters.priceRange.max ? parseFloat(filters.priceRange.max) : Infinity;
      
      if (price < minPrice || price > maxPrice) {
        return false;
      }

      // Search query filter
      if (filters.searchQuery) {
        const query = filters.searchQuery.toLowerCase();
        const matchesName = listing.nft?.name.toLowerCase().includes(query);
        const matchesDescription = listing.nft?.description.toLowerCase().includes(query);
        const matchesCreator = listing.seller.toLowerCase().includes(query);
        
        if (!matchesName && !matchesDescription && !matchesCreator) {
          return false;
        }
      }

      // Creator filter
      if (filters.creator && listing.seller.toLowerCase() !== filters.creator.toLowerCase()) {
        return false;
      }

      return listing.active;
    }).sort((a, b) => {
      switch (filters.sortBy) {
        case 'price_asc':
          return parseFloat(formatEther(BigInt(a.price))) - parseFloat(formatEther(BigInt(b.price)));
        case 'price_desc':
          return parseFloat(formatEther(BigInt(b.price))) - parseFloat(formatEther(BigInt(a.price)));
        case 'newest':
          return b.createdAt.getTime() - a.createdAt.getTime();
        case 'oldest':
          return a.createdAt.getTime() - b.createdAt.getTime();
        case 'popular':
          // Mock popularity sorting - in real implementation, use engagement metrics
          return Math.random() - 0.5;
        default:
          return 0;
      }
    });
  }, [listings]);

  // Create listing
  const createListing = useCallback(async (
    tokenId: string,
    price: string,
    licenseType: LicenseType,
    duration: number
  ) => {
    if (!listContent) {
      throw new Error('Contract write not prepared');
    }

    try {
      const licenseTypeIndex = Object.values(LicenseType).indexOf(licenseType);
      await listContent({
        args: [BigInt(tokenId), parseEther(price), licenseTypeIndex, BigInt(duration)]
      });
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to create listing');
    }
  }, [listContent]);

  // Purchase listing
  const purchaseListing = useCallback(async (listingId: string, price: string) => {
    if (!purchaseLicense) {
      throw new Error('Contract write not prepared');
    }

    try {
      await purchaseLicense({
        args: [BigInt(listingId)],
        value: parseEther(price)
      });
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to purchase license');
    }
  }, [purchaseLicense]);

  // Cancel user listing
  const cancelUserListing = useCallback(async (listingId: string) => {
    if (!cancelListing) {
      throw new Error('Contract write not prepared');
    }

    try {
      await cancelListing({
        args: [BigInt(listingId)]
      });
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to cancel listing');
    }
  }, [cancelListing]);

  // Create purchase dispute
  const createPurchaseDispute = useCallback(async (purchaseId: string, reason: string) => {
    if (!createDispute) {
      throw new Error('Contract write not prepared');
    }

    try {
      await createDispute({
        args: [BigInt(purchaseId), reason]
      });
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to create dispute');
    }
  }, [createDispute]);

  // Load data on mount and address change
  useEffect(() => {
    loadMarketplaceData();
  }, [loadMarketplaceData]);

  return {
    // Data
    listings,
    userPurchases,
    userListings,
    userDisputes,
    creatorStats,
    
    // Loading states
    loading,
    error,
    isListingContent,
    isPurchasing,
    isCancelling,
    isCreatingDispute,
    
    // Actions
    loadMarketplaceData,
    filterListings,
    createListing,
    purchaseListing,
    cancelUserListing,
    createPurchaseDispute,
    
    // Utils
    clearError: () => setError(null)
  };
}