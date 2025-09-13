// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title ICrossDAppIntegration
 * @dev Interface for cross-DApp token utility system
 */
interface ICrossDAppIntegration {
    // Enums
    enum DAppCategory { DAO, GAMING, MARKETPLACE, DEFI, NFT, SOCIAL }
    enum TokenUtility { VOTING, PAYMENT, STAKING, GOVERNANCE, REWARDS }

    // Structs
    struct DAppInfo {
        address contractAddress;
        string name;
        DAppCategory category;
        TokenUtility[] utilities;
        string integrationVersion;
        bool isActive;
        uint256 registrationTime;
        address registrant;
    }

    struct VotingIntegration {
        address dappAddress;
        uint256 proposalId;
        uint256 votingPower;
        bool hasVoted;
        uint8 vote; // 0 = against, 1 = for, 2 = abstain
    }

    struct NFTMintingIntegration {
        address nftContract;
        uint256 tokenCost;
        uint256 maxSupply;
        uint256 currentSupply;
        bool isActive;
    }

    struct GameIntegration {
        address gameContract;
        uint256 exchangeRate; // Platform tokens per game token
        uint256 minTransfer;
        uint256 maxTransfer;
        bool isActive;
    }

    struct MarketplaceIntegration {
        address marketplaceContract;
        uint256 discountPercentage; // Discount for using platform tokens
        bool acceptsPlatformTokens;
        uint256 totalVolume;
    }

    // Events
    event DAppRegistered(
        address indexed dappAddress,
        string name,
        DAppCategory category,
        address indexed registrant
    );
    
    event DAppDeactivated(address indexed dappAddress, string reason);
    
    event VoteCast(
        address indexed voter,
        address indexed dappAddress,
        uint256 proposalId,
        uint8 vote,
        uint256 votingPower
    );
    
    event NFTMinted(
        address indexed user,
        address indexed nftContract,
        uint256 tokenId,
        uint256 tokensCost
    );
    
    event GameTokensTransferred(
        address indexed user,
        address indexed gameContract,
        uint256 platformTokens,
        uint256 gameTokens
    );
    
    event MarketplacePurchase(
        address indexed buyer,
        address indexed marketplaceContract,
        uint256 itemId,
        uint256 platformTokensUsed
    );

    // DApp Registration Functions
    function registerDApp(
        address contractAddress,
        string memory name,
        DAppCategory category,
        TokenUtility[] memory utilities,
        string memory integrationVersion
    ) external returns (bool);

    function deactivateDApp(address dappAddress, string memory reason) external;
    
    function updateDAppInfo(
        address dappAddress,
        string memory name,
        TokenUtility[] memory utilities,
        string memory integrationVersion
    ) external;

    // DAO Voting Integration
    function getVotingPower(address user, address dappAddress) external view returns (uint256);
    
    function castVote(
        address dappAddress,
        uint256 proposalId,
        uint8 vote
    ) external returns (bool);

    // NFT Minting Integration
    function registerNFTContract(
        address nftContract,
        uint256 tokenCost,
        uint256 maxSupply
    ) external returns (bool);
    
    function mintWithPlatformTokens(
        address nftContract,
        address to,
        bytes memory mintData
    ) external returns (uint256);

    // Gaming Integration
    function registerGameContract(
        address gameContract,
        uint256 exchangeRate,
        uint256 minTransfer,
        uint256 maxTransfer
    ) external returns (bool);
    
    function transferToGame(
        address gameContract,
        uint256 platformTokenAmount
    ) external returns (uint256);

    // Marketplace Integration
    function registerMarketplace(
        address marketplaceContract,
        uint256 discountPercentage
    ) external returns (bool);
    
    function purchaseWithPlatformTokens(
        address marketplaceContract,
        uint256 itemId,
        uint256 platformTokenAmount,
        bytes memory purchaseData
    ) external returns (bool);

    // View Functions
    function getDAppInfo(address dappAddress) external view returns (DAppInfo memory);
    function getCompatibleDApps() external view returns (address[] memory);
    function isCompatible(address dappAddress) external view returns (bool);
    function getTokenUtilities(address dappAddress) external view returns (TokenUtility[] memory);
    
    // Validation Functions
    function validateTokenCompatibility(address dappAddress) external view returns (bool);
    function validateIntegration(address dappAddress, TokenUtility utility) external view returns (bool);
}