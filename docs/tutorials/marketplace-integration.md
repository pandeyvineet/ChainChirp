# Content Marketplace Integration

## Overview

Learn how to integrate the content marketplace to enable buying, selling, and licensing of user-generated content as NFTs.

## Prerequisites

- Completed [Getting Started](./getting-started.md) tutorial
- Understanding of NFT licensing concepts
- Basic knowledge of smart contract interactions

## Setting Up the Marketplace

### 1. Initialize Marketplace Module

```typescript
import { DecentralSocialSDK } from '@decentral-social/sdk';

// SDK should already be initialized from previous tutorial
const marketplace = sdk.marketplace;
```

### 2. Check User's Content NFTs

```typescript
async function getUserContentNFTs(userAddress: string) {
  try {
    const userPosts = await sdk.posts.getUserPosts(userAddress);
    const nftPosts = userPosts.posts.filter(post => post.nftMetadata);
    
    console.log(`User has ${nftPosts.length} content NFTs`);
    return nftPosts;
  } catch (error) {
    console.error('Failed to get user NFTs:', error);
  }
}
```

## Creating Content Listings

### 1. List Content for Licensing

```typescript
async function listContentForLicensing(tokenId: string) {
  try {
    const listing = await marketplace.createListing({
      tokenId,
      price: '50.0', // Price in platform tokens
      licenseType: 'NON_EXCLUSIVE',
      duration: 365 * 24 * 60 * 60, // 1 year in seconds
      licenseTerms: {
        allowCommercialUse: true,
        allowModification: false,
        allowDistribution: true,
        attribution: 'required',
        exclusiveTerritory: null,
        usageRestrictions: [
          'Cannot be used in competing social media platforms',
          'Must include original creator attribution'
        ]
      }
    });
    
    console.log('Content listed:', listing.listingId);
    return listing;
  } catch (error) {
    console.error('Failed to create listing:', error);
  }
}
```

### 2. List with Multiple License Options

```typescript
async function createMultipleLicenseOptions(tokenId: string) {
  const licenseOptions = [
    {
      type: 'NON_EXCLUSIVE',
      price: '25.0',
      duration: 30 * 24 * 60 * 60, // 30 days
      allowCommercialUse: false
    },
    {
      type: 'NON_EXCLUSIVE',
      price: '100.0',
      duration: 365 * 24 * 60 * 60, // 1 year
      allowCommercialUse: true
    },
    {
      type: 'EXCLUSIVE',
      price: '500.0',
      duration: 365 * 24 * 60 * 60, // 1 year
      allowCommercialUse: true
    }
  ];
  
  const listings = [];
  
  for (const option of licenseOptions) {
    try {
      const listing = await marketplace.createListing({
        tokenId,
        price: option.price,
        licenseType: option.type,
        duration: option.duration,
        licenseTerms: {
          allowCommercialUse: option.allowCommercialUse,
          allowModification: false,
          allowDistribution: true,
          attribution: 'required'
        }
      });
      
      listings.push(listing);
    } catch (error) {
      console.error(`Failed to create ${option.type} listing:`, error);
    }
  }
  
  return listings;
}
```

## Browsing and Purchasing Content

### 1. Browse Available Content

```typescript
async function browseMarketplace() {
  try {
    const listings = await marketplace.getListings({
      limit: 20,
      sortBy: 'price_asc',
      filters: {
        licenseType: ['NON_EXCLUSIVE', 'COMMERCIAL'],
        priceRange: {
          min: '10.0',
          max: '200.0'
        },
        contentType: ['image', 'video']
      }
    });
    
    console.log(`Found ${listings.listings.length} available licenses`);
    
    listings.listings.forEach(listing => {
      console.log(`${listing.content.title} - ${listing.price} tokens`);
      console.log(`License: ${listing.licenseType}`);
      console.log(`Duration: ${listing.duration / (24 * 60 * 60)} days`);
    });
    
    return listings;
  } catch (error) {
    console.error('Failed to browse marketplace:', error);
  }
}
```

### 2. Purchase a License

```typescript
async function purchaseLicense(listingId: string) {
  try {
    // Get listing details first
    const listing = await marketplace.getListing(listingId);
    console.log(`Purchasing license for: ${listing.content.title}`);
    console.log(`Price: ${listing.price} tokens`);
    
    // Check user's token balance
    const balance = await sdk.rewards.getTokenBalance();
    if (parseFloat(balance) < parseFloat(listing.price)) {
      throw new Error('Insufficient token balance');
    }
    
    // Purchase the license
    const purchase = await marketplace.purchaseLicense(listingId);
    
    console.log('License purchased successfully!');
    console.log(`Agreement ID: ${purchase.agreementId}`);
    console.log(`Transaction: ${purchase.transactionHash}`);
    
    // Store license agreement for user
    await storeLicenseAgreement(purchase.agreementId);
    
    return purchase;
  } catch (error) {
    console.error('Failed to purchase license:', error);
  }
}
```

### 3. Verify License Ownership

```typescript
async function verifyLicenseOwnership(tokenId: string, userAddress: string) {
  try {
    const licenses = await marketplace.getUserLicenses(userAddress);
    const tokenLicenses = licenses.filter(license => license.tokenId === tokenId);
    
    if (tokenLicenses.length === 0) {
      return { hasLicense: false };
    }
    
    // Check if any licenses are still valid
    const validLicenses = tokenLicenses.filter(license => {
      const expirationTime = new Date(license.purchaseTime).getTime() + (license.duration * 1000);
      return Date.now() < expirationTime;
    });
    
    return {
      hasLicense: validLicenses.length > 0,
      licenses: validLicenses,
      totalLicenses: tokenLicenses.length
    };
  } catch (error) {
    console.error('Failed to verify license ownership:', error);
    return { hasLicense: false };
  }
}
```

## Building a Marketplace UI

### 1. Marketplace Browser Component

```typescript
import React, { useState, useEffect } from 'react';
import { useMarketplace } from '@decentral-social/sdk/react';

function MarketplaceBrowser() {
  const { listings, loading, error, loadMore, hasMore } = useMarketplace(sdk, {
    limit: 12,
    sortBy: 'engagement_desc'
  });
  
  const [filters, setFilters] = useState({
    licenseType: [],
    priceRange: { min: '', max: '' },
    contentType: []
  });

  const handlePurchase = async (listingId: string) => {
    try {
      const result = await sdk.marketplace.purchaseLicense(listingId);
      alert(`License purchased! Agreement ID: ${result.agreementId}`);
    } catch (error) {
      alert(`Purchase failed: ${error.message}`);
    }
  };

  return (
    <div className="marketplace-browser">
      <div className="filters">
        <h3>Filters</h3>
        
        <div className="filter-group">
          <label>License Type:</label>
          <select 
            multiple 
            value={filters.licenseType}
            onChange={(e) => setFilters({
              ...filters,
              licenseType: Array.from(e.target.selectedOptions, option => option.value)
            })}
          >
            <option value="NON_EXCLUSIVE">Non-Exclusive</option>
            <option value="EXCLUSIVE">Exclusive</option>
            <option value="COMMERCIAL">Commercial</option>
            <option value="ROYALTY_FREE">Royalty Free</option>
          </select>
        </div>
        
        <div className="filter-group">
          <label>Price Range:</label>
          <input 
            type="number" 
            placeholder="Min price"
            value={filters.priceRange.min}
            onChange={(e) => setFilters({
              ...filters,
              priceRange: { ...filters.priceRange, min: e.target.value }
            })}
          />
          <input 
            type="number" 
            placeholder="Max price"
            value={filters.priceRange.max}
            onChange={(e) => setFilters({
              ...filters,
              priceRange: { ...filters.priceRange, max: e.target.value }
            })}
          />
        </div>
      </div>
      
      <div className="listings-grid">
        {listings.map(listing => (
          <div key={listing.listingId} className="listing-card">
            <div className="content-preview">
              {listing.content.type === 'image' && (
                <img 
                  src={`https://ipfs.io/ipfs/${listing.content.media.ipfsHash}`}
                  alt={listing.content.title}
                />
              )}
              {listing.content.type === 'video' && (
                <video 
                  poster={`https://ipfs.io/ipfs/${listing.content.media.thumbnail}`}
                  controls
                >
                  <source src={`https://ipfs.io/ipfs/${listing.content.media.ipfsHash}`} />
                </video>
              )}
            </div>
            
            <div className="listing-info">
              <h4>{listing.content.title}</h4>
              <p>By @{listing.seller.username}</p>
              <div className="license-details">
                <span className="license-type">{listing.licenseType}</span>
                <span className="duration">{listing.duration / (24 * 60 * 60)} days</span>
              </div>
              <div className="price">
                <strong>{listing.price} tokens</strong>
              </div>
              <button 
                onClick={() => handlePurchase(listing.listingId)}
                className="purchase-btn"
              >
                Purchase License
              </button>
            </div>
          </div>
        ))}
      </div>
      
      {hasMore && (
        <button onClick={loadMore} disabled={loading}>
          {loading ? 'Loading...' : 'Load More'}
        </button>
      )}
    </div>
  );
}
```

### 2. Creator Dashboard Component

```typescript
function CreatorDashboard() {
  const [userNFTs, setUserNFTs] = useState([]);
  const [earnings, setEarnings] = useState(null);
  const [listings, setListings] = useState([]);

  useEffect(() => {
    loadCreatorData();
  }, []);

  const loadCreatorData = async () => {
    try {
      // Load user's NFTs
      const nfts = await getUserContentNFTs(userAddress);
      setUserNFTs(nfts);
      
      // Load earnings
      const earningsData = await sdk.marketplace.getCreatorEarnings(userAddress);
      setEarnings(earningsData);
      
      // Load active listings
      const userListings = await sdk.marketplace.getUserListings(userAddress);
      setListings(userListings);
    } catch (error) {
      console.error('Failed to load creator data:', error);
    }
  };

  const handleCreateListing = async (tokenId: string, listingData: any) => {
    try {
      const listing = await sdk.marketplace.createListing({
        tokenId,
        ...listingData
      });
      
      setListings(prev => [...prev, listing]);
      alert('Listing created successfully!');
    } catch (error) {
      alert(`Failed to create listing: ${error.message}`);
    }
  };

  return (
    <div className="creator-dashboard">
      <div className="earnings-summary">
        <h2>Earnings Summary</h2>
        {earnings && (
          <div className="earnings-stats">
            <div className="stat">
              <label>Total Earned:</label>
              <span>{earnings.totalEarned} tokens</span>
            </div>
            <div className="stat">
              <label>This Month:</label>
              <span>{earnings.monthlyEarnings} tokens</span>
            </div>
            <div className="stat">
              <label>Active Licenses:</label>
              <span>{earnings.activeLicenses}</span>
            </div>
          </div>
        )}
      </div>
      
      <div className="content-nfts">
        <h3>Your Content NFTs</h3>
        <div className="nfts-grid">
          {userNFTs.map(nft => (
            <div key={nft.tokenId} className="nft-card">
              <div className="nft-preview">
                {/* Render NFT preview */}
              </div>
              <div className="nft-info">
                <h4>{nft.content}</h4>
                <p>Token ID: {nft.tokenId}</p>
                <button onClick={() => handleCreateListing(nft.tokenId, {
                  price: '50.0',
                  licenseType: 'NON_EXCLUSIVE',
                  duration: 365 * 24 * 60 * 60
                })}>
                  Create Listing
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      
      <div className="active-listings">
        <h3>Active Listings</h3>
        <div className="listings-table">
          {listings.map(listing => (
            <div key={listing.listingId} className="listing-row">
              <span>{listing.content.title}</span>
              <span>{listing.licenseType}</span>
              <span>{listing.price} tokens</span>
              <span>{listing.purchaseCount} sold</span>
              <button onClick={() => sdk.marketplace.cancelListing(listing.listingId)}>
                Cancel
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
```

## Advanced Marketplace Features

### 1. Royalty Distribution

```typescript
async function trackRoyaltyEarnings(creatorAddress: string) {
  try {
    const royalties = await sdk.marketplace.getRoyaltyHistory(creatorAddress);
    
    console.log('Royalty earnings:');
    royalties.forEach(royalty => {
      console.log(`${royalty.tokenId}: ${royalty.amount} tokens from ${royalty.buyer}`);
    });
    
    return royalties;
  } catch (error) {
    console.error('Failed to track royalties:', error);
  }
}
```

### 2. Dispute Resolution

```typescript
async function handleDispute(agreementId: string, reason: string) {
  try {
    const dispute = await sdk.marketplace.initiateDispute(agreementId, reason);
    console.log('Dispute initiated:', dispute.disputeId);
    
    // Monitor dispute status
    const checkDisputeStatus = async () => {
      const status = await sdk.marketplace.getDisputeStatus(dispute.disputeId);
      console.log('Dispute status:', status.status);
      
      if (status.status === 'resolved') {
        console.log('Dispute resolved:', status.resolution);
      } else if (status.status === 'pending') {
        setTimeout(checkDisputeStatus, 60000); // Check again in 1 minute
      }
    };
    
    checkDisputeStatus();
    
  } catch (error) {
    console.error('Failed to initiate dispute:', error);
  }
}
```

## Best Practices

### 1. License Validation

```typescript
function validateLicenseTerms(terms: LicenseTerms): boolean {
  // Ensure required fields are present
  if (!terms.attribution || !terms.allowCommercialUse !== undefined) {
    return false;
  }
  
  // Validate usage restrictions
  if (terms.usageRestrictions && terms.usageRestrictions.length > 10) {
    console.warn('Too many usage restrictions may deter buyers');
  }
  
  // Check for conflicting terms
  if (terms.allowModification && terms.usageRestrictions?.includes('no modifications')) {
    return false;
  }
  
  return true;
}
```

### 2. Price Optimization

```typescript
async function suggestOptimalPrice(tokenId: string): Promise<string> {
  try {
    // Get similar content prices
    const similarContent = await sdk.marketplace.getSimilarContent(tokenId);
    const prices = similarContent.map(item => parseFloat(item.price));
    
    // Calculate average and median
    const average = prices.reduce((a, b) => a + b, 0) / prices.length;
    const median = prices.sort()[Math.floor(prices.length / 2)];
    
    // Consider engagement score
    const post = await sdk.posts.getPost(tokenId);
    const engagementMultiplier = Math.min(post.engagement.engagementScore / 100, 2);
    
    const suggestedPrice = (average + median) / 2 * engagementMultiplier;
    
    return suggestedPrice.toFixed(2);
  } catch (error) {
    console.error('Failed to suggest price:', error);
    return '50.0'; // Default price
  }
}
```

## Next Steps

- **[Cross-DApp Integration](./cross-dapp-integration.md)** - Use marketplace earnings across other applications
- **[Advanced Analytics](./analytics-integration.md)** - Track marketplace performance and optimize pricing
- **[Custom License Types](./custom-licenses.md)** - Create specialized licensing agreements