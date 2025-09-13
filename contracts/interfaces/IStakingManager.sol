// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title IStakingManager
 * @dev Interface for staking management contract with NFT staking support
 */
interface IStakingManager {
    enum PoolType { ERC20, NFT }
    enum RewardType { TIME_BASED, PERFORMANCE_BASED, HYBRID }
    
    struct StakePool {
        uint256 poolId;
        address stakingToken; // ERC20 token or NFT contract address
        PoolType poolType;
        RewardType rewardType;
        uint256 rewardRate;
        uint256 lockPeriod;
        uint256 totalStaked; // Amount for ERC20, count for NFT
        uint256 baseMultiplier; // Base reward multiplier (1000 = 1x)
        uint256 maxMultiplier; // Maximum reward multiplier for rare NFTs
        bool active;
    }
    
    struct UserStake {
        uint256 amount; // Amount for ERC20, 0 for NFT
        uint256[] nftTokenIds; // NFT token IDs if staking NFTs
        uint256 timestamp;
        uint256 poolId;
        uint256 pendingRewards;
        uint256 totalMultiplier; // Combined multiplier from all staked assets
    }
    
    struct NFTStakeInfo {
        uint256 tokenId;
        uint256 multiplier;
        uint256 stakingTime;
        bool isStaked;
    }
    
    // ERC20 Pool Functions
    function createERC20Pool(
        address stakingToken,
        RewardType rewardType,
        uint256 rewardRate,
        uint256 lockPeriod,
        uint256 baseMultiplier
    ) external returns (uint256);
    
    // NFT Pool Functions
    function createNFTPool(
        address nftContract,
        RewardType rewardType,
        uint256 rewardRate,
        uint256 lockPeriod,
        uint256 baseMultiplier,
        uint256 maxMultiplier
    ) external returns (uint256);
    
    // Staking Functions
    function stake(uint256 poolId, uint256 amount) external;
    function stakeNFT(uint256 poolId, uint256[] calldata tokenIds) external;
    function unstake(uint256 poolId, uint256 amount) external;
    function unstakeNFT(uint256 poolId, uint256[] calldata tokenIds) external;
    function claimRewards(uint256 poolId) external;
    
    // View Functions
    function calculateRewards(address user, uint256 poolId) external view returns (uint256);
    function calculateNFTMultiplier(uint256 tokenId, address nftContract) external view returns (uint256);
    function getUserNFTStakes(address user, uint256 poolId) external view returns (NFTStakeInfo[] memory);
    function getPoolPrivileges(uint256 poolId) external view returns (string[] memory);
}