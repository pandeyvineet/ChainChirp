// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title IContentMarketplace
 * @dev Interface for enhanced content marketplace contract with dispute resolution
 */
interface IContentMarketplace {
    enum LicenseType { EXCLUSIVE, NON_EXCLUSIVE, ROYALTY_FREE }
    enum DisputeStatus { PENDING, INVESTIGATING, RESOLVED, CANCELLED }
    
    struct Listing {
        uint256 tokenId;
        address seller;
        uint256 price;
        LicenseType licenseType;
        uint256 duration;
        bool active;
    }
    
    struct Purchase {
        uint256 listingId;
        address buyer;
        uint256 price;
        uint256 timestamp;
        bool disputed;
        bool resolved;
        uint256 escrowReleaseTime;
    }
    
    struct Dispute {
        uint256 purchaseId;
        address complainant;
        string reason;
        uint256 timestamp;
        DisputeStatus status;
        address arbitrator;
        uint256 resolution;
    }
    
    function listContent(
        uint256 tokenId,
        uint256 price,
        LicenseType licenseType,
        uint256 duration
    ) external;
    
    function purchaseLicense(uint256 listingId) external payable;
    function cancelListing(uint256 listingId) external;
    function getRoyaltyInfo(uint256 tokenId, uint256 salePrice) external view returns (address, uint256);
    
    // Dispute resolution functions
    function createDispute(uint256 purchaseId, string memory reason) external;
    function resolveDispute(uint256 disputeId, uint256 resolution) external;
    function releaseEscrow(uint256 purchaseId) external;
    
    // View functions
    function getPurchase(uint256 purchaseId) external view returns (Purchase memory);
    function getDispute(uint256 disputeId) external view returns (Dispute memory);
    function getUserPurchases(address user) external view returns (uint256[] memory);
    function getUserDisputes(address user) external view returns (uint256[] memory);
}