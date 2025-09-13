// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title IContentNFT
 * @dev Interface for content NFT contract with enhanced metadata and staking support
 */
interface IContentNFT {
    enum ContentType { TEXT, IMAGE, VIDEO, AUDIO, MIXED }
    enum LicenseType { EXCLUSIVE, NON_EXCLUSIVE, ROYALTY_FREE, CREATIVE_COMMONS }
    
    struct LicenseTerms {
        LicenseType licenseType;
        bool commercial;
        bool derivative;
        uint256 duration; // 0 for perpetual
        uint256 price; // Price for licensing in wei
        string customTerms; // IPFS hash for additional terms
    }
    
    struct ContentMetadata {
        string contentHash; // IPFS hash
        address creator;
        uint256 creationTime;
        ContentType contentType;
        LicenseTerms license;
        uint256 royaltyPercentage;
        bool stakeable; // Whether this NFT can be staked
        uint256 rarity; // Rarity score for staking multipliers
        string[] tags; // Content tags for discoverability
    }
    
    function mintContent(
        address to,
        string memory contentHash,
        ContentType contentType,
        LicenseTerms memory license,
        uint256 royaltyPercentage,
        bool stakeable,
        uint256 rarity,
        string[] memory tags
    ) external returns (uint256);
    
    function getContentMetadata(uint256 tokenId) external view returns (ContentMetadata memory);
    function setRoyaltyInfo(uint256 tokenId, address recipient, uint96 feeNumerator) external;
    function updateLicenseTerms(uint256 tokenId, LicenseTerms memory newLicense) external;
    function isLicenseValid(uint256 tokenId) external view returns (bool);
    function getContentsByCreator(address creator) external view returns (uint256[] memory);
    function getContentsByType(ContentType contentType) external view returns (uint256[] memory);
}