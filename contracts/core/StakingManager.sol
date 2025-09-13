// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import "@openzeppelin/contracts/utils/introspection/IERC165.sol";
import "./BaseContract.sol";
import "../interfaces/IStakingManager.sol";
import "../interfaces/IContentNFT.sol";

/**
 * @title StakingManager
 * @dev Enhanced staking manager with NFT staking support and modular reward systems
 */
contract StakingManager is BaseContract, IStakingManager, IERC721Receiver {
    using SafeERC20 for IERC20;
    
    uint256 private _poolIdCounter;
    mapping(uint256 => StakePool) private _stakePools;
    mapping(address => mapping(uint256 => UserStake)) private _userStakes;
    mapping(uint256 => address[]) private _poolStakers;
    mapping(address => uint256[]) private _userPoolIds;
    
    // NFT staking mappings
    mapping(uint256 => mapping(uint256 => address)) private _nftStakers; // poolId => tokenId => staker
    mapping(address => mapping(uint256 => NFTStakeInfo[])) private _userNFTStakes; // user => poolId => NFT stakes
    mapping(uint256 => string[]) private _poolPrivileges; // poolId => privileges array
    
    // Performance tracking for performance-based rewards
    mapping(address => mapping(uint256 => uint256)) private _userPerformanceScore; // user => poolId => score
    mapping(uint256 => uint256) private _poolTotalPerformance; // poolId => total performance
    
    uint256 public constant REWARD_PRECISION = 1e18;
    uint256 public constant MAX_LOCK_PERIOD = 365 days;
    uint256 public constant MIN_LOCK_PERIOD = 1 days;
    uint256 public constant BASE_MULTIPLIER = 1000; // 1x multiplier
    uint256 public constant MAX_RARITY_MULTIPLIER = 5000; // 5x multiplier for rarest NFTs
    
    event StakePoolCreated(uint256 indexed poolId, address indexed stakingToken, PoolType poolType, uint256 rewardRate, uint256 lockPeriod);
    event Staked(address indexed user, uint256 indexed poolId, uint256 amount);
    event NFTStaked(address indexed user, uint256 indexed poolId, uint256[] tokenIds, uint256 totalMultiplier);
    event Unstaked(address indexed user, uint256 indexed poolId, uint256 amount);
    event NFTUnstaked(address indexed user, uint256 indexed poolId, uint256[] tokenIds);
    event RewardsClaimed(address indexed user, uint256 indexed poolId, uint256 amount);
    event PoolStatusChanged(uint256 indexed poolId, bool active);
    event PerformanceScoreUpdated(address indexed user, uint256 indexed poolId, uint256 newScore);
    event PrivilegeGranted(address indexed user, uint256 indexed poolId, string privilege);

    constructor() {}

    /**
     * @dev Create a new ERC20 staking pool
     */
    function createERC20Pool(
        address stakingToken,
        RewardType rewardType,
        uint256 rewardRate,
        uint256 lockPeriod,
        uint256 baseMultiplier
    ) external onlyOperator whenNotPaused returns (uint256) {
        require(stakingToken != address(0), "StakingManager: invalid staking token");
        require(rewardRate > 0, "StakingManager: reward rate must be greater than zero");
        require(lockPeriod >= MIN_LOCK_PERIOD && lockPeriod <= MAX_LOCK_PERIOD, 
                "StakingManager: invalid lock period");
        require(baseMultiplier >= BASE_MULTIPLIER, "StakingManager: base multiplier too low");
        
        _poolIdCounter++;
        uint256 poolId = _poolIdCounter;
        
        _stakePools[poolId] = StakePool({
            poolId: poolId,
            stakingToken: stakingToken,
            poolType: PoolType.ERC20,
            rewardType: rewardType,
            rewardRate: rewardRate,
            lockPeriod: lockPeriod,
            totalStaked: 0,
            baseMultiplier: baseMultiplier,
            maxMultiplier: baseMultiplier, // Same as base for ERC20 pools
            active: true
        });
        
        emit StakePoolCreated(poolId, stakingToken, PoolType.ERC20, rewardRate, lockPeriod);
        
        return poolId;
    }

    /**
     * @dev Create a new NFT staking pool
     */
    function createNFTPool(
        address nftContract,
        RewardType rewardType,
        uint256 rewardRate,
        uint256 lockPeriod,
        uint256 baseMultiplier,
        uint256 maxMultiplier
    ) external onlyOperator whenNotPaused returns (uint256) {
        require(nftContract != address(0), "StakingManager: invalid NFT contract");
        require(rewardRate > 0, "StakingManager: reward rate must be greater than zero");
        require(lockPeriod >= MIN_LOCK_PERIOD && lockPeriod <= MAX_LOCK_PERIOD, 
                "StakingManager: invalid lock period");
        require(baseMultiplier >= BASE_MULTIPLIER, "StakingManager: base multiplier too low");
        require(maxMultiplier >= baseMultiplier && maxMultiplier <= MAX_RARITY_MULTIPLIER, 
                "StakingManager: invalid max multiplier");
        
        _poolIdCounter++;
        uint256 poolId = _poolIdCounter;
        
        _stakePools[poolId] = StakePool({
            poolId: poolId,
            stakingToken: nftContract,
            poolType: PoolType.NFT,
            rewardType: rewardType,
            rewardRate: rewardRate,
            lockPeriod: lockPeriod,
            totalStaked: 0,
            baseMultiplier: baseMultiplier,
            maxMultiplier: maxMultiplier,
            active: true
        });
        
        // Set default privileges for NFT stakers
        _poolPrivileges[poolId] = ["governance_voting", "early_access", "premium_features"];
        
        emit StakePoolCreated(poolId, nftContract, PoolType.NFT, rewardRate, lockPeriod);
        
        return poolId;
    }

    /**
     * @dev Stake ERC20 tokens in a pool
     */
    function stake(uint256 poolId, uint256 amount) 
        external 
        whenNotPaused 
        nonReentrant 
    {
        require(_stakePools[poolId].poolId != 0, "StakingManager: pool does not exist");
        require(_stakePools[poolId].active, "StakingManager: pool is not active");
        require(_stakePools[poolId].poolType == PoolType.ERC20, "StakingManager: not an ERC20 pool");
        require(amount > 0, "StakingManager: amount must be greater than zero");
        
        StakePool storage pool = _stakePools[poolId];
        UserStake storage userStake = _userStakes[msg.sender][poolId];
        
        // Transfer tokens from user to contract
        IERC20(pool.stakingToken).safeTransferFrom(msg.sender, address(this), amount);
        
        // Update user stake
        if (userStake.amount == 0) {
            // First time staking in this pool
            _poolStakers[poolId].push(msg.sender);
            _userPoolIds[msg.sender].push(poolId);
            userStake.poolId = poolId;
            userStake.totalMultiplier = pool.baseMultiplier;
        } else {
            // Calculate and add pending rewards
            userStake.pendingRewards += calculateRewards(msg.sender, poolId);
        }
        
        userStake.amount += amount;
        userStake.timestamp = block.timestamp;
        
        // Update pool total
        pool.totalStaked += amount;
        
        emit Staked(msg.sender, poolId, amount);
    }

    /**
     * @dev Stake NFTs in a pool
     */
    function stakeNFT(uint256 poolId, uint256[] calldata tokenIds) 
        external 
        whenNotPaused 
        nonReentrant 
    {
        require(_stakePools[poolId].poolId != 0, "StakingManager: pool does not exist");
        require(_stakePools[poolId].active, "StakingManager: pool is not active");
        require(_stakePools[poolId].poolType == PoolType.NFT, "StakingManager: not an NFT pool");
        require(tokenIds.length > 0, "StakingManager: no tokens to stake");
        
        StakePool storage pool = _stakePools[poolId];
        UserStake storage userStake = _userStakes[msg.sender][poolId];
        IERC721 nftContract = IERC721(pool.stakingToken);
        
        // Initialize user stake if first time
        if (userStake.nftTokenIds.length == 0 && userStake.amount == 0) {
            _poolStakers[poolId].push(msg.sender);
            _userPoolIds[msg.sender].push(poolId);
            userStake.poolId = poolId;
        } else if (userStake.nftTokenIds.length > 0) {
            // Calculate and add pending rewards
            userStake.pendingRewards += calculateRewards(msg.sender, poolId);
        }
        
        uint256 totalMultiplier = userStake.totalMultiplier;
        
        // Process each NFT
        for (uint256 i = 0; i < tokenIds.length; i++) {
            uint256 tokenId = tokenIds[i];
            
            // Check if already staked first
            require(_nftStakers[poolId][tokenId] == address(0), "StakingManager: token already staked");
            
            // Verify ownership
            require(nftContract.ownerOf(tokenId) == msg.sender, "StakingManager: not token owner");
            
            // Check if NFT is stakeable (if it's a ContentNFT)
            if (_isContentNFT(pool.stakingToken)) {
                try IContentNFT(pool.stakingToken).getContentMetadata(tokenId) returns (
                    IContentNFT.ContentMetadata memory metadata
                ) {
                    require(metadata.stakeable, "StakingManager: NFT is not stakeable");
                } catch {
                    // If we can't get metadata, assume it's not stakeable
                    revert("StakingManager: NFT is not stakeable");
                }
            }
            
            // Transfer NFT to contract
            nftContract.safeTransferFrom(msg.sender, address(this), tokenId);
            
            // Calculate multiplier for this NFT
            uint256 nftMultiplier = calculateNFTMultiplier(tokenId, pool.stakingToken);
            totalMultiplier += nftMultiplier;
            
            // Record NFT stake
            _nftStakers[poolId][tokenId] = msg.sender;
            userStake.nftTokenIds.push(tokenId);
            
            // Add to user's NFT stakes tracking
            _userNFTStakes[msg.sender][poolId].push(NFTStakeInfo({
                tokenId: tokenId,
                multiplier: nftMultiplier,
                stakingTime: block.timestamp,
                isStaked: true
            }));
        }
        
        // Update user stake
        userStake.totalMultiplier = totalMultiplier;
        userStake.timestamp = block.timestamp;
        
        // Update pool total (count of NFTs)
        pool.totalStaked += tokenIds.length;
        
        // Grant privileges to NFT stakers
        _grantPoolPrivileges(msg.sender, poolId);
        
        emit NFTStaked(msg.sender, poolId, tokenIds, totalMultiplier);
    }

    /**
     * @dev Unstake ERC20 tokens from a pool
     */
    function unstake(uint256 poolId, uint256 amount) 
        external 
        whenNotPaused 
        nonReentrant 
    {
        require(_stakePools[poolId].poolId != 0, "StakingManager: pool does not exist");
        require(_stakePools[poolId].poolType == PoolType.ERC20, "StakingManager: not an ERC20 pool");
        require(amount > 0, "StakingManager: amount must be greater than zero");
        
        UserStake storage userStake = _userStakes[msg.sender][poolId];
        require(userStake.amount >= amount, "StakingManager: insufficient staked amount");
        
        StakePool storage pool = _stakePools[poolId];
        
        // Check lock period
        require(block.timestamp >= userStake.timestamp + pool.lockPeriod, 
                "StakingManager: tokens are still locked");
        
        // Calculate pending rewards
        uint256 pendingRewards = calculateRewards(msg.sender, poolId);
        userStake.pendingRewards += pendingRewards;
        
        // Update user stake
        userStake.amount -= amount;
        userStake.timestamp = block.timestamp;
        
        // Update pool total
        pool.totalStaked -= amount;
        
        // Transfer tokens back to user
        IERC20(pool.stakingToken).safeTransfer(msg.sender, amount);
        
        emit Unstaked(msg.sender, poolId, amount);
    }

    /**
     * @dev Unstake NFTs from a pool
     */
    function unstakeNFT(uint256 poolId, uint256[] calldata tokenIds) 
        external 
        whenNotPaused 
        nonReentrant 
    {
        require(_stakePools[poolId].poolId != 0, "StakingManager: pool does not exist");
        require(_stakePools[poolId].poolType == PoolType.NFT, "StakingManager: not an NFT pool");
        require(tokenIds.length > 0, "StakingManager: no tokens to unstake");
        
        StakePool storage pool = _stakePools[poolId];
        UserStake storage userStake = _userStakes[msg.sender][poolId];
        IERC721 nftContract = IERC721(pool.stakingToken);
        
        // Check lock period
        require(block.timestamp >= userStake.timestamp + pool.lockPeriod, 
                "StakingManager: tokens are still locked");
        
        // Calculate pending rewards
        uint256 pendingRewards = calculateRewards(msg.sender, poolId);
        userStake.pendingRewards += pendingRewards;
        
        uint256 totalMultiplierReduction = 0;
        
        // Process each NFT
        for (uint256 i = 0; i < tokenIds.length; i++) {
            uint256 tokenId = tokenIds[i];
            
            // Verify staker owns this staked NFT
            require(_nftStakers[poolId][tokenId] == msg.sender, "StakingManager: not your staked NFT");
            
            // Find and remove from user's NFT stakes
            NFTStakeInfo[] storage userNFTStakes = _userNFTStakes[msg.sender][poolId];
            for (uint256 j = 0; j < userNFTStakes.length; j++) {
                if (userNFTStakes[j].tokenId == tokenId && userNFTStakes[j].isStaked) {
                    totalMultiplierReduction += userNFTStakes[j].multiplier;
                    userNFTStakes[j].isStaked = false;
                    break;
                }
            }
            
            // Remove from user's staked token IDs
            for (uint256 j = 0; j < userStake.nftTokenIds.length; j++) {
                if (userStake.nftTokenIds[j] == tokenId) {
                    userStake.nftTokenIds[j] = userStake.nftTokenIds[userStake.nftTokenIds.length - 1];
                    userStake.nftTokenIds.pop();
                    break;
                }
            }
            
            // Clear staker record
            delete _nftStakers[poolId][tokenId];
            
            // Transfer NFT back to user
            nftContract.safeTransferFrom(address(this), msg.sender, tokenId);
        }
        
        // Update user stake
        userStake.totalMultiplier -= totalMultiplierReduction;
        userStake.timestamp = block.timestamp;
        
        // Update pool total
        pool.totalStaked -= tokenIds.length;
        
        emit NFTUnstaked(msg.sender, poolId, tokenIds);
    }

    /**
     * @dev Claim accumulated rewards
     */
    function claimRewards(uint256 poolId) 
        external 
        whenNotPaused 
        nonReentrant 
    {
        require(_stakePools[poolId].poolId != 0, "StakingManager: pool does not exist");
        
        UserStake storage userStake = _userStakes[msg.sender][poolId];
        require(userStake.amount > 0, "StakingManager: no stake in this pool");
        
        // Calculate total rewards
        uint256 currentRewards = calculateRewards(msg.sender, poolId);
        uint256 totalRewards = userStake.pendingRewards + currentRewards;
        
        require(totalRewards > 0, "StakingManager: no rewards to claim");
        
        // Reset pending rewards and update timestamp
        userStake.pendingRewards = 0;
        userStake.timestamp = block.timestamp;
        
        // Transfer reward tokens (assuming same token as staking token for simplicity)
        StakePool storage pool = _stakePools[poolId];
        IERC20(pool.stakingToken).safeTransfer(msg.sender, totalRewards);
        
        emit RewardsClaimed(msg.sender, poolId, totalRewards);
    }

    /**
     * @dev Calculate rewards for a user in a pool with enhanced reward system
     */
    function calculateRewards(address user, uint256 poolId) 
        public 
        view 
        returns (uint256) 
    {
        if (_stakePools[poolId].poolId == 0) return 0;
        
        UserStake memory userStake = _userStakes[user][poolId];
        StakePool memory pool = _stakePools[poolId];
        
        // No stake means no rewards
        if (userStake.amount == 0 && userStake.nftTokenIds.length == 0) return 0;
        
        uint256 stakingDuration = block.timestamp - userStake.timestamp;
        uint256 baseRewards = 0;
        
        if (pool.poolType == PoolType.ERC20) {
            // ERC20 token rewards
            baseRewards = (userStake.amount * pool.rewardRate * stakingDuration) / 
                         (365 days * REWARD_PRECISION);
        } else {
            // NFT rewards based on count and rarity
            baseRewards = (userStake.nftTokenIds.length * pool.rewardRate * stakingDuration) / 
                         (365 days * REWARD_PRECISION);
        }
        
        // Apply reward type modifiers
        uint256 finalRewards = _applyRewardModifiers(user, poolId, baseRewards, stakingDuration);
        
        return finalRewards;
    }

    /**
     * @dev Apply reward modifiers based on reward type and user performance
     */
    function _applyRewardModifiers(
        address user, 
        uint256 poolId, 
        uint256 baseRewards, 
        uint256 stakingDuration
    ) internal view returns (uint256) {
        StakePool memory pool = _stakePools[poolId];
        UserStake memory userStake = _userStakes[user][poolId];
        uint256 modifiedRewards = baseRewards;
        
        // Apply multiplier from staked assets
        if (userStake.totalMultiplier > 0) {
            modifiedRewards = (modifiedRewards * userStake.totalMultiplier) / BASE_MULTIPLIER;
        }
        
        // Apply reward type specific modifiers
        if (pool.rewardType == RewardType.PERFORMANCE_BASED) {
            uint256 performanceScore = _userPerformanceScore[user][poolId];
            uint256 poolTotalPerformance = _poolTotalPerformance[poolId];
            
            if (poolTotalPerformance > 0) {
                // Performance-based bonus (up to 50% extra)
                uint256 performanceBonus = (modifiedRewards * performanceScore * 50) / 
                                          (poolTotalPerformance * 100);
                modifiedRewards += performanceBonus;
            }
        } else if (pool.rewardType == RewardType.HYBRID) {
            // Hybrid: 70% time-based, 30% performance-based
            uint256 timeBasedRewards = (modifiedRewards * 70) / 100;
            uint256 performanceBasedRewards = (modifiedRewards * 30) / 100;
            
            uint256 performanceScore = _userPerformanceScore[user][poolId];
            uint256 poolTotalPerformance = _poolTotalPerformance[poolId];
            
            if (poolTotalPerformance > 0) {
                performanceBasedRewards = (performanceBasedRewards * performanceScore) / poolTotalPerformance;
            } else {
                performanceBasedRewards = 0;
            }
            
            modifiedRewards = timeBasedRewards + performanceBasedRewards;
        }
        
        // Time-based bonus for long-term staking (up to 25% extra after 1 year)
        if (stakingDuration > 30 days) {
            uint256 timeBonus = (stakingDuration > 365 days) ? 25 : (stakingDuration * 25) / (365 days);
            modifiedRewards += (modifiedRewards * timeBonus) / 100;
        }
        
        return modifiedRewards;
    }

    /**
     * @dev Calculate NFT multiplier based on rarity and content type
     */
    function calculateNFTMultiplier(uint256 tokenId, address nftContract) 
        public 
        view 
        returns (uint256) 
    {
        if (!_isContentNFT(nftContract)) {
            return BASE_MULTIPLIER; // Default multiplier for non-ContentNFT
        }
        
        try IContentNFT(nftContract).getContentMetadata(tokenId) returns (
            IContentNFT.ContentMetadata memory metadata
        ) {
            // Base multiplier starts at BASE_MULTIPLIER (1000 = 1x)
            uint256 multiplier = BASE_MULTIPLIER;
            
            // Rarity bonus: rarity score 0-1000 maps to 0x-4x additional multiplier
            if (metadata.rarity > 0) {
                uint256 rarityBonus = (metadata.rarity * (MAX_RARITY_MULTIPLIER - BASE_MULTIPLIER)) / 1000;
                multiplier += rarityBonus;
            }
            
            // Content type bonus
            if (metadata.contentType == IContentNFT.ContentType.VIDEO) {
                multiplier += 200; // +0.2x for video content
            } else if (metadata.contentType == IContentNFT.ContentType.AUDIO) {
                multiplier += 150; // +0.15x for audio content
            } else if (metadata.contentType == IContentNFT.ContentType.IMAGE) {
                multiplier += 100; // +0.1x for image content
            }
            
            // Age bonus: older content gets slight bonus (up to +0.5x after 1 year)
            uint256 age = block.timestamp - metadata.creationTime;
            if (age > 30 days) {
                uint256 ageBonus = (age > 365 days) ? 500 : (age * 500) / (365 days);
                multiplier += ageBonus;
            }
            
            return multiplier;
        } catch {
            return BASE_MULTIPLIER;
        }
    }

    /**
     * @dev Get stake pool information
     */
    function getStakePool(uint256 poolId) external view returns (StakePool memory) {
        require(_stakePools[poolId].poolId != 0, "StakingManager: pool does not exist");
        return _stakePools[poolId];
    }

    /**
     * @dev Get user stake information
     */
    function getUserStake(address user, uint256 poolId) external view returns (UserStake memory) {
        return _userStakes[user][poolId];
    }

    /**
     * @dev Get user's NFT stakes in a pool
     */
    function getUserNFTStakes(address user, uint256 poolId) 
        external 
        view 
        returns (NFTStakeInfo[] memory) 
    {
        return _userNFTStakes[user][poolId];
    }

    /**
     * @dev Get pool privileges
     */
    function getPoolPrivileges(uint256 poolId) external view returns (string[] memory) {
        return _poolPrivileges[poolId];
    }

    /**
     * @dev Get user's pool IDs
     */
    function getUserPoolIds(address user) external view returns (uint256[] memory) {
        return _userPoolIds[user];
    }

    /**
     * @dev Get total number of pools
     */
    function getTotalPools() external view returns (uint256) {
        return _poolIdCounter;
    }

    /**
     * @dev Check if address is a ContentNFT contract
     */
    function _isContentNFT(address contractAddress) internal pure returns (bool) {
        // For simplicity, assume all NFT contracts in our system are ContentNFTs
        // In production, you'd implement proper interface detection
        return contractAddress != address(0);
    }

    /**
     * @dev Grant pool privileges to user
     */
    function _grantPoolPrivileges(address user, uint256 poolId) internal {
        string[] memory privileges = _poolPrivileges[poolId];
        for (uint256 i = 0; i < privileges.length; i++) {
            emit PrivilegeGranted(user, poolId, privileges[i]);
        }
    }

    /**
     * @dev Update user performance score (only callable by authorized contracts)
     */
    function updatePerformanceScore(address user, uint256 poolId, uint256 newScore) 
        external 
        onlyOperator 
    {
        require(_stakePools[poolId].poolId != 0, "StakingManager: pool does not exist");
        
        uint256 oldScore = _userPerformanceScore[user][poolId];
        _userPerformanceScore[user][poolId] = newScore;
        
        // Update pool total performance
        _poolTotalPerformance[poolId] = _poolTotalPerformance[poolId] - oldScore + newScore;
        
        emit PerformanceScoreUpdated(user, poolId, newScore);
    }

    /**
     * @dev Add privilege to pool (admin only)
     */
    function addPoolPrivilege(uint256 poolId, string memory privilege) external onlyAdmin {
        require(_stakePools[poolId].poolId != 0, "StakingManager: pool does not exist");
        _poolPrivileges[poolId].push(privilege);
    }

    /**
     * @dev Handle NFT transfers (ERC721Receiver)
     */
    function onERC721Received(
        address operator,
        address from,
        uint256 tokenId,
        bytes calldata data
    ) external pure override returns (bytes4) {
        return IERC721Receiver.onERC721Received.selector;
    }

    /**
     * @dev Toggle pool active status (admin only)
     */
    function togglePoolStatus(uint256 poolId) external onlyAdmin {
        require(_stakePools[poolId].poolId != 0, "StakingManager: pool does not exist");
        
        _stakePools[poolId].active = !_stakePools[poolId].active;
        emit PoolStatusChanged(poolId, _stakePools[poolId].active);
    }

    /**
     * @dev Emergency withdraw function (admin only)
     */
    function emergencyWithdraw(address token, address to, uint256 amount) external onlyAdmin {
        require(to != address(0), "StakingManager: cannot withdraw to zero address");
        IERC20(token).safeTransfer(to, amount);
    }


}