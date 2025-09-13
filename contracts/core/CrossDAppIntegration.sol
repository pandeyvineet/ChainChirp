// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "../interfaces/ICrossDAppIntegration.sol";

/**
 * @title CrossDAppIntegration
 * @dev Implementation of cross-DApp token utility system
 */
contract CrossDAppIntegration is ICrossDAppIntegration, AccessControl, ReentrancyGuard, Pausable {
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    bytes32 public constant DAPP_REGISTRAR_ROLE = keccak256("DAPP_REGISTRAR_ROLE");

    IERC20 public immutable platformToken;
    
    // Storage
    mapping(address => DAppInfo) private dappRegistry;
    mapping(address => VotingIntegration[]) private userVotes;
    mapping(address => NFTMintingIntegration) private nftContracts;
    mapping(address => GameIntegration) private gameContracts;
    mapping(address => MarketplaceIntegration) private marketplaceContracts;
    
    address[] private registeredDApps;
    
    // Constants
    uint256 public constant MIN_VOTING_POWER = 1000 * 10**18; // 1000 tokens minimum
    uint256 public constant MAX_DISCOUNT_PERCENTAGE = 50; // 50% max discount

    constructor(address _platformToken) {
        platformToken = IERC20(_platformToken);
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ADMIN_ROLE, msg.sender);
        _grantRole(DAPP_REGISTRAR_ROLE, msg.sender);
    }

    // DApp Registration Functions
    function registerDApp(
        address contractAddress,
        string memory name,
        DAppCategory category,
        TokenUtility[] memory utilities,
        string memory integrationVersion
    ) external override onlyRole(DAPP_REGISTRAR_ROLE) returns (bool) {
        require(contractAddress != address(0), "Invalid contract address");
        require(bytes(name).length > 0, "Name cannot be empty");
        require(!dappRegistry[contractAddress].isActive, "DApp already registered");

        DAppInfo storage dapp = dappRegistry[contractAddress];
        dapp.contractAddress = contractAddress;
        dapp.name = name;
        dapp.category = category;
        dapp.integrationVersion = integrationVersion;
        dapp.isActive = true;
        dapp.registrationTime = block.timestamp;
        dapp.registrant = msg.sender;

        // Store utilities
        delete dapp.utilities;
        for (uint256 i = 0; i < utilities.length; i++) {
            dapp.utilities.push(utilities[i]);
        }

        registeredDApps.push(contractAddress);

        emit DAppRegistered(contractAddress, name, category, msg.sender);
        return true;
    }

    function deactivateDApp(address dappAddress, string memory reason) 
        external 
        override 
        onlyRole(ADMIN_ROLE) 
    {
        require(dappRegistry[dappAddress].isActive, "DApp not active");
        dappRegistry[dappAddress].isActive = false;
        emit DAppDeactivated(dappAddress, reason);
    }

    function updateDAppInfo(
        address dappAddress,
        string memory name,
        TokenUtility[] memory utilities,
        string memory integrationVersion
    ) external override {
        require(
            dappRegistry[dappAddress].registrant == msg.sender || 
            hasRole(ADMIN_ROLE, msg.sender),
            "Unauthorized"
        );
        require(dappRegistry[dappAddress].isActive, "DApp not active");

        DAppInfo storage dapp = dappRegistry[dappAddress];
        dapp.name = name;
        dapp.integrationVersion = integrationVersion;

        // Update utilities
        delete dapp.utilities;
        for (uint256 i = 0; i < utilities.length; i++) {
            dapp.utilities.push(utilities[i]);
        }
    }

    // DAO Voting Integration
    function getVotingPower(address user, address dappAddress) 
        external 
        view 
        override 
        returns (uint256) 
    {
        require(dappRegistry[dappAddress].isActive, "DApp not active");
        require(_hasUtility(dappAddress, TokenUtility.VOTING), "Voting not supported");
        
        uint256 balance = platformToken.balanceOf(user);
        return balance >= MIN_VOTING_POWER ? balance : 0;
    }

    function castVote(
        address dappAddress,
        uint256 proposalId,
        uint8 vote
    ) external override nonReentrant whenNotPaused returns (bool) {
        require(dappRegistry[dappAddress].isActive, "DApp not active");
        require(_hasUtility(dappAddress, TokenUtility.VOTING), "Voting not supported");
        require(vote <= 2, "Invalid vote option");

        uint256 votingPower = this.getVotingPower(msg.sender, dappAddress);
        require(votingPower > 0, "Insufficient voting power");

        // Check if user already voted on this proposal
        VotingIntegration[] storage votes = userVotes[msg.sender];
        for (uint256 i = 0; i < votes.length; i++) {
            require(
                !(votes[i].dappAddress == dappAddress && votes[i].proposalId == proposalId),
                "Already voted"
            );
        }

        // Record vote
        votes.push(VotingIntegration({
            dappAddress: dappAddress,
            proposalId: proposalId,
            votingPower: votingPower,
            hasVoted: true,
            vote: vote
        }));

        emit VoteCast(msg.sender, dappAddress, proposalId, vote, votingPower);
        return true;
    }

    // NFT Minting Integration
    function registerNFTContract(
        address nftContract,
        uint256 tokenCost,
        uint256 maxSupply
    ) external override onlyRole(DAPP_REGISTRAR_ROLE) returns (bool) {
        require(nftContract != address(0), "Invalid NFT contract");
        require(tokenCost > 0, "Token cost must be positive");

        nftContracts[nftContract] = NFTMintingIntegration({
            nftContract: nftContract,
            tokenCost: tokenCost,
            maxSupply: maxSupply,
            currentSupply: 0,
            isActive: true
        });

        return true;
    }

    function mintWithPlatformTokens(
        address nftContract,
        address to,
        bytes memory mintData
    ) external override nonReentrant whenNotPaused returns (uint256) {
        NFTMintingIntegration storage nftInfo = nftContracts[nftContract];
        require(nftInfo.isActive, "NFT contract not registered");
        require(nftInfo.currentSupply < nftInfo.maxSupply, "Max supply reached");

        // Transfer platform tokens
        require(
            platformToken.transferFrom(msg.sender, address(this), nftInfo.tokenCost),
            "Token transfer failed"
        );

        // Mint NFT (simplified - actual implementation would call NFT contract)
        uint256 tokenId = nftInfo.currentSupply + 1;
        nftInfo.currentSupply++;

        emit NFTMinted(to, nftContract, tokenId, nftInfo.tokenCost);
        return tokenId;
    }

    // Gaming Integration
    function registerGameContract(
        address gameContract,
        uint256 exchangeRate,
        uint256 minTransfer,
        uint256 maxTransfer
    ) external override onlyRole(DAPP_REGISTRAR_ROLE) returns (bool) {
        require(gameContract != address(0), "Invalid game contract");
        require(exchangeRate > 0, "Exchange rate must be positive");
        require(minTransfer <= maxTransfer, "Invalid transfer limits");

        gameContracts[gameContract] = GameIntegration({
            gameContract: gameContract,
            exchangeRate: exchangeRate,
            minTransfer: minTransfer,
            maxTransfer: maxTransfer,
            isActive: true
        });

        return true;
    }

    function transferToGame(
        address gameContract,
        uint256 platformTokenAmount
    ) external override nonReentrant whenNotPaused returns (uint256) {
        GameIntegration storage game = gameContracts[gameContract];
        require(game.isActive, "Game not registered");
        require(
            platformTokenAmount >= game.minTransfer && 
            platformTokenAmount <= game.maxTransfer,
            "Amount outside limits"
        );

        // Transfer platform tokens
        require(
            platformToken.transferFrom(msg.sender, address(this), platformTokenAmount),
            "Token transfer failed"
        );

        uint256 gameTokens = (platformTokenAmount * game.exchangeRate) / 10**18;

        emit GameTokensTransferred(msg.sender, gameContract, platformTokenAmount, gameTokens);
        return gameTokens;
    }

    // Marketplace Integration
    function registerMarketplace(
        address marketplaceContract,
        uint256 discountPercentage
    ) external override onlyRole(DAPP_REGISTRAR_ROLE) returns (bool) {
        require(marketplaceContract != address(0), "Invalid marketplace contract");
        require(discountPercentage <= MAX_DISCOUNT_PERCENTAGE, "Discount too high");

        marketplaceContracts[marketplaceContract] = MarketplaceIntegration({
            marketplaceContract: marketplaceContract,
            discountPercentage: discountPercentage,
            acceptsPlatformTokens: true,
            totalVolume: 0
        });

        return true;
    }

    function purchaseWithPlatformTokens(
        address marketplaceContract,
        uint256 itemId,
        uint256 platformTokenAmount,
        bytes memory purchaseData
    ) external override nonReentrant whenNotPaused returns (bool) {
        MarketplaceIntegration storage marketplace = marketplaceContracts[marketplaceContract];
        require(marketplace.acceptsPlatformTokens, "Marketplace doesn't accept platform tokens");

        // Transfer platform tokens
        require(
            platformToken.transferFrom(msg.sender, address(this), platformTokenAmount),
            "Token transfer failed"
        );

        marketplace.totalVolume += platformTokenAmount;

        emit MarketplacePurchase(msg.sender, marketplaceContract, itemId, platformTokenAmount);
        return true;
    }

    // View Functions
    function getDAppInfo(address dappAddress) external view override returns (DAppInfo memory) {
        return dappRegistry[dappAddress];
    }

    function getCompatibleDApps() external view override returns (address[] memory) {
        uint256 activeCount = 0;
        for (uint256 i = 0; i < registeredDApps.length; i++) {
            if (dappRegistry[registeredDApps[i]].isActive) {
                activeCount++;
            }
        }

        address[] memory activeDApps = new address[](activeCount);
        uint256 index = 0;
        for (uint256 i = 0; i < registeredDApps.length; i++) {
            if (dappRegistry[registeredDApps[i]].isActive) {
                activeDApps[index] = registeredDApps[i];
                index++;
            }
        }

        return activeDApps;
    }

    function isCompatible(address dappAddress) external view override returns (bool) {
        return dappRegistry[dappAddress].isActive;
    }

    function getTokenUtilities(address dappAddress) 
        external 
        view 
        override 
        returns (TokenUtility[] memory) 
    {
        return dappRegistry[dappAddress].utilities;
    }

    // Validation Functions
    function validateTokenCompatibility(address dappAddress) 
        external 
        view 
        override 
        returns (bool) 
    {
        return dappRegistry[dappAddress].isActive;
    }

    function validateIntegration(address dappAddress, TokenUtility utility) 
        external 
        view 
        override 
        returns (bool) 
    {
        return dappRegistry[dappAddress].isActive && _hasUtility(dappAddress, utility);
    }

    // Internal Functions
    function _hasUtility(address dappAddress, TokenUtility utility) 
        internal 
        view 
        returns (bool) 
    {
        TokenUtility[] memory utilities = dappRegistry[dappAddress].utilities;
        for (uint256 i = 0; i < utilities.length; i++) {
            if (utilities[i] == utility) {
                return true;
            }
        }
        return false;
    }

    // Admin Functions
    function pause() external onlyRole(ADMIN_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(ADMIN_ROLE) {
        _unpause();
    }

    function withdrawTokens(address token, uint256 amount) 
        external 
        onlyRole(ADMIN_ROLE) 
    {
        IERC20(token).transfer(msg.sender, amount);
    }
}