export enum LicenseType {
  EXCLUSIVE = 'EXCLUSIVE',
  NON_EXCLUSIVE = 'NON_EXCLUSIVE',
  ROYALTY_FREE = 'ROYALTY_FREE'
}

export enum DisputeStatus {
  PENDING = 'PENDING',
  INVESTIGATING = 'INVESTIGATING',
  RESOLVED = 'RESOLVED',
  CANCELLED = 'CANCELLED'
}

export interface Listing {
  id: string;
  tokenId: string;
  seller: string;
  price: string; // in wei
  licenseType: LicenseType;
  duration: number; // in seconds
  active: boolean;
  createdAt: Date;
  nft?: {
    name: string;
    description: string;
    image: string;
    creator: string;
    royaltyPercentage: number;
  };
}

export interface Purchase {
  id: string;
  listingId: string;
  buyer: string;
  price: string; // in wei
  timestamp: Date;
  disputed: boolean;
  resolved: boolean;
  escrowReleaseTime: Date;
  listing?: Listing;
}

export interface Dispute {
  id: string;
  purchaseId: string;
  complainant: string;
  reason: string;
  timestamp: Date;
  status: DisputeStatus;
  arbitrator?: string;
  resolution?: number; // percentage
  purchase?: Purchase;
}

export interface MarketplaceFilters {
  licenseTypes: LicenseType[];
  priceRange: {
    min: string;
    max: string;
  };
  sortBy: 'price_asc' | 'price_desc' | 'newest' | 'oldest' | 'popular';
  searchQuery: string;
  creator?: string;
}

export interface RoyaltyInfo {
  recipient: string;
  percentage: number;
  amount: string; // calculated amount in wei
}

export interface CreatorStats {
  totalListings: number;
  activeListings: number;
  totalSales: number;
  totalEarnings: string; // in wei
  totalRoyalties: string; // in wei
  averagePrice: string; // in wei
}

export const LICENSE_TYPE_LABELS: Record<LicenseType, string> = {
  [LicenseType.EXCLUSIVE]: 'Exclusive License',
  [LicenseType.NON_EXCLUSIVE]: 'Non-Exclusive License',
  [LicenseType.ROYALTY_FREE]: 'Royalty-Free License'
};

export const LICENSE_TYPE_DESCRIPTIONS: Record<LicenseType, string> = {
  [LicenseType.EXCLUSIVE]: 'Full exclusive rights to use this content. No one else can license it.',
  [LicenseType.NON_EXCLUSIVE]: 'Non-exclusive rights to use this content. Others can also license it.',
  [LicenseType.ROYALTY_FREE]: 'Free to use with no ongoing royalty payments required.'
};

export const DISPUTE_STATUS_LABELS: Record<DisputeStatus, string> = {
  [DisputeStatus.PENDING]: 'Pending Review',
  [DisputeStatus.INVESTIGATING]: 'Under Investigation',
  [DisputeStatus.RESOLVED]: 'Resolved',
  [DisputeStatus.CANCELLED]: 'Cancelled'
};