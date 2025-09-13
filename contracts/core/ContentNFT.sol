// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/interfaces/IERC2981.sol";
import "@openzeppelin/contracts/utils/Counters.sol";
import "./BaseContract.sol";
import "../interfaces/IContentNFT.sol";

/**
 * @title ContentNFT
 * @dev Enhanced NFT contract for content ownership with advanced metadata, licensing, and staking support
 */
contract ContentNFT is ERC721, ERC721URIStorage, IERC2981, BaseContract, IContentNFT {
    using Counters for Counters.Counter;
    
    Counters.Counter private _tokenIdCounter;
    
    mapping(uint256 => ContentMetadata) private _contentMetadata;
    mapping(uint256 => RoyaltyInfo) private _tokenRoyalties;
    mapping(address => uint256[]) private _creatorTokens;
    mapping(ContentType => uint256[]) private _tokensByType;
    
    struct RoyaltyInfo {
        address recipient;
        uint96 royaltyFraction;
    }
    
    event ContentMinted(
        uint256 indexed tokenId, 
        address indexed creator, 
        string contentHash, 
        ContentType contentType,
        bool stakeable
    );
    event RoyaltySet(uint256 indexed tokenId, address indexed recipient, uint96 royaltyFraction);
    event LicenseUpdated(uint256 indexed tokenId, LicenseType licenseType, uint256 price);

    constructor() ERC721("Social Content NFT", "SCN") {}

    /**
     * @dev Mint content NFT with enhanced metadata
     */
    function mintContent(
        address to,
        string memory contentHash,
        ContentType contentType,
        LicenseTerms memory license,
        uint256 royaltyPercentage,
        bool stakeable,
        uint256 rarity,
        string[] memory tags
    ) external onlyMinter whenNotPaused returns (uint256) {
        require(to != address(0), "ContentNFT: cannot mint to zero address");
        require(bytes(contentHash).length > 0, "ContentNFT: content hash cannot be empty");
        require(royaltyPercentage <= 10000, "ContentNFT: royalty percentage cannot exceed 100%");
        require(rarity <= 1000, "ContentNFT: rarity score cannot exceed 1000");
        require(_isValidLicense(license), "ContentNFT: invalid license terms");
        
        _tokenIdCounter.increment();
        uint256 tokenId = _tokenIdCounter.current();
        
        // Store content metadata
        _contentMetadata[tokenId] = ContentMetadata({
            contentHash: contentHash,
            creator: to,
            creationTime: block.timestamp,
            contentType: contentType,
            license: license,
            royaltyPercentage: royaltyPercentage,
            stakeable: stakeable,
            rarity: rarity,
            tags: tags
        });
        
        // Set royalty info
        _setTokenRoyalty(tokenId, to, uint96(royaltyPercentage));
        
        // Update mappings for efficient querying
        _creatorTokens[to].push(tokenId);
        _tokensByType[contentType].push(tokenId);
        
        // Mint the NFT
        _safeMint(to, tokenId);
        
        emit ContentMinted(tokenId, to, contentHash, contentType, stakeable);
        
        return tokenId;
    }

    /**
     * @dev Get content metadata
     */
    function getContentMetadata(uint256 tokenId) external view returns (ContentMetadata memory) {
        require(_exists(tokenId), "ContentNFT: token does not exist");
        return _contentMetadata[tokenId];
    }

    /**
     * @dev Set royalty info for a token
     */
    function setRoyaltyInfo(uint256 tokenId, address recipient, uint96 feeNumerator) 
        external 
        onlyAdmin 
    {
        require(_exists(tokenId), "ContentNFT: token does not exist");
        require(recipient != address(0), "ContentNFT: invalid recipient");
        require(feeNumerator <= 10000, "ContentNFT: royalty fee exceeds 100%");
        
        _setTokenRoyalty(tokenId, recipient, feeNumerator);
    }

    /**
     * @dev Update license terms for a token (only by creator or admin)
     */
    function updateLicenseTerms(uint256 tokenId, LicenseTerms memory newLicense) 
        external 
        whenNotPaused 
    {
        require(_exists(tokenId), "ContentNFT: token does not exist");
        require(
            _contentMetadata[tokenId].creator == msg.sender || hasRole(ADMIN_ROLE, msg.sender),
            "ContentNFT: only creator or admin can update license"
        );
        require(_isValidLicense(newLicense), "ContentNFT: invalid license terms");
        
        _contentMetadata[tokenId].license = newLicense;
        emit LicenseUpdated(tokenId, newLicense.licenseType, newLicense.price);
    }

    /**
     * @dev Check if license is still valid (not expired)
     */
    function isLicenseValid(uint256 tokenId) external view returns (bool) {
        require(_exists(tokenId), "ContentNFT: token does not exist");
        
        LicenseTerms memory license = _contentMetadata[tokenId].license;
        
        // Perpetual license (duration = 0) is always valid
        if (license.duration == 0) {
            return true;
        }
        
        // Check if license has expired
        return (block.timestamp <= _contentMetadata[tokenId].creationTime + license.duration);
    }

    /**
     * @dev Get all tokens created by a specific creator
     */
    function getContentsByCreator(address creator) external view returns (uint256[] memory) {
        return _creatorTokens[creator];
    }

    /**
     * @dev Get all tokens of a specific content type
     */
    function getContentsByType(ContentType contentType) external view returns (uint256[] memory) {
        return _tokensByType[contentType];
    }

    /**
     * @dev Internal function to set token royalty
     */
    function _setTokenRoyalty(uint256 tokenId, address recipient, uint96 feeNumerator) internal {
        _tokenRoyalties[tokenId] = RoyaltyInfo(recipient, feeNumerator);
        emit RoyaltySet(tokenId, recipient, feeNumerator);
    }

    /**
     * @dev Get royalty info (ERC2981)
     */
    function royaltyInfo(uint256 tokenId, uint256 salePrice) 
        external 
        view 
        override 
        returns (address, uint256) 
    {
        require(_exists(tokenId), "ContentNFT: token does not exist");
        
        RoyaltyInfo memory royalty = _tokenRoyalties[tokenId];
        uint256 royaltyAmount = (salePrice * royalty.royaltyFraction) / 10000;
        
        return (royalty.recipient, royaltyAmount);
    }

    /**
     * @dev Check if contract supports interface
     */
    function supportsInterface(bytes4 interfaceId) 
        public 
        view 
        override(ERC721, ERC721URIStorage, IERC165, AccessControl) 
        returns (bool) 
    {
        return interfaceId == type(IERC2981).interfaceId || super.supportsInterface(interfaceId);
    }

    /**
     * @dev Get token URI
     */
    function tokenURI(uint256 tokenId) 
        public 
        view 
        override(ERC721, ERC721URIStorage) 
        returns (string memory) 
    {
        return super.tokenURI(tokenId);
    }



    /**
     * @dev Get total number of minted tokens
     */
    function totalSupply() external view returns (uint256) {
        return _tokenIdCounter.current();
    }

    /**
     * @dev Check if token exists
     */
    function exists(uint256 tokenId) external view returns (bool) {
        return _exists(tokenId);
    }

    /**
     * @dev Internal function to validate license terms
     */
    function _isValidLicense(LicenseTerms memory license) internal pure returns (bool) {
        // Basic validation - can be extended with more complex rules
        if (license.licenseType == LicenseType.ROYALTY_FREE && license.price > 0) {
            return false; // Royalty-free should have no price
        }
        
        if (license.duration > 0 && license.duration < 86400) {
            return false; // Minimum duration of 1 day if not perpetual
        }
        
        return true;
    }

    /**
     * @dev Override _burn to clean up mappings
     */
    function _burn(uint256 tokenId) internal override(ERC721, ERC721URIStorage) {
        address creator = _contentMetadata[tokenId].creator;
        ContentType contentType = _contentMetadata[tokenId].contentType;
        
        // Remove from creator tokens
        uint256[] storage creatorTokens = _creatorTokens[creator];
        for (uint256 i = 0; i < creatorTokens.length; i++) {
            if (creatorTokens[i] == tokenId) {
                creatorTokens[i] = creatorTokens[creatorTokens.length - 1];
                creatorTokens.pop();
                break;
            }
        }
        
        // Remove from type tokens
        uint256[] storage typeTokens = _tokensByType[contentType];
        for (uint256 i = 0; i < typeTokens.length; i++) {
            if (typeTokens[i] == tokenId) {
                typeTokens[i] = typeTokens[typeTokens.length - 1];
                typeTokens.pop();
                break;
            }
        }
        
        super._burn(tokenId);
        delete _contentMetadata[tokenId];
        delete _tokenRoyalties[tokenId];
    }
}