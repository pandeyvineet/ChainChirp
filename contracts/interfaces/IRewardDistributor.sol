// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title IRewardDistributor
 * @dev Interface for reward distribution engine with transparent tracking
 */
interface IRewardDistributor {
    enum RewardCategory { ENGAGEMENT, STAKING, CREATION, CURATION }
    
    struct RewardConfig {
        uint256 baseReward;
        uint256 multiplier;
        uint256 maxReward;
        bool active;
    }
    
    struct EngagementReward {
        uint256 likeReward;
        uint256 shareReward;
        uint256 commentReward;
        uint256 creatorBonus;
        uint256 curatorBonus;
    }
    
    struct StakingReward {
        uint256 baseRate;
        uint256 compoundFrequency;
        uint256 bonusMultiplier;
        uint256 lockPeriodBonus;
    }
    
    struct RewardDistribution {
        address recipient;
        uint256 amount;
        RewardCategory category;
        uint256 timestamp;
        bytes32 transactionHash;
        string reason;
    }
    
    // Events
    event RewardDistributed(
        address indexed recipient,
        uint256 amount,
        RewardCategory category,
        string reason,
        uint256 timestamp
    );
    
    event RewardConfigUpdated(
        RewardCategory category,
        uint256 baseReward,
        uint256 multiplier,
        uint256 maxReward
    );
    
    event EngagementRewardCalculated(
        uint256 indexed postId,
        address indexed creator,
        address indexed curator,
        uint256 creatorReward,
        uint256 curatorReward
    );
    
    event StakingRewardCompounded(
        address indexed user,
        uint256 indexed poolId,
        uint256 principal,
        uint256 interest,
        uint256 newTotal
    );
    
    // Configuration Functions
    function setRewardConfig(
        RewardCategory category,
        uint256 baseReward,
        uint256 multiplier,
        uint256 maxReward
    ) external;
    
    function setEngagementRewards(EngagementReward memory rewards) external;
    function setStakingRewards(StakingReward memory rewards) external;
    
    // Reward Distribution Functions
    function distributeEngagementReward(
        uint256 postId,
        address creator,
        address curator,
        uint256 engagementType,
        uint256 engagementScore
    ) external returns (uint256 creatorReward, uint256 curatorReward);
    
    function distributeStakingReward(
        address user,
        uint256 poolId,
        uint256 stakedAmount,
        uint256 stakingDuration
    ) external returns (uint256 reward);
    
    function compoundStakingRewards(
        address user,
        uint256 poolId,
        uint256 principal,
        uint256 timeElapsed
    ) external returns (uint256 compoundedAmount);
    
    function batchDistributeRewards(
        address[] calldata recipients,
        uint256[] calldata amounts,
        RewardCategory[] calldata categories,
        string[] calldata reasons
    ) external;
    
    // View Functions
    function calculateEngagementReward(
        uint256 engagementType,
        uint256 engagementScore,
        address creator,
        address curator
    ) external view returns (uint256 creatorReward, uint256 curatorReward);
    
    function calculateStakingReward(
        uint256 stakedAmount,
        uint256 stakingDuration,
        uint256 poolId
    ) external view returns (uint256 reward);
    
    function calculateCompoundInterest(
        uint256 principal,
        uint256 rate,
        uint256 timeElapsed,
        uint256 compoundFrequency
    ) external pure returns (uint256 compoundedAmount);
    
    function getRewardHistory(
        address user,
        uint256 fromTimestamp,
        uint256 toTimestamp
    ) external view returns (RewardDistribution[] memory);
    
    function getTotalRewardsDistributed(
        RewardCategory category
    ) external view returns (uint256);
    
    function getUserTotalRewards(
        address user,
        RewardCategory category
    ) external view returns (uint256);
    
    // Configuration Getters
    function getRewardConfig(RewardCategory category) external view returns (RewardConfig memory);
    function getEngagementRewards() external view returns (EngagementReward memory);
    function getStakingRewards() external view returns (StakingReward memory);
}