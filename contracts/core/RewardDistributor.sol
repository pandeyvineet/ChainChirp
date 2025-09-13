// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/utils/math/Math.sol";
import "./BaseContract.sol";
import "../interfaces/IRewardDistributor.sol";
import "../interfaces/IPlatformToken.sol";
import "../interfaces/IStakingManager.sol";

/**
 * @title RewardDistributor
 * @dev Automated reward distribution engine with transparent tracking
 */
contract RewardDistributor is BaseContract, IRewardDistributor {
    using Math for uint256;
    
    IPlatformToken public immutable platformToken;
    IStakingManager public stakingManager;
    
    // Configuration mappings
    mapping(RewardCategory => RewardConfig) public rewardConfigs;
    EngagementReward public engagementRewards;
    StakingReward public stakingRewards;
    
    // Tracking mappings
    mapping(address => mapping(RewardCategory => uint256)) public userTotalRewards;
    mapping(RewardCategory => uint256) public totalRewardsDistributed;
    mapping(address => RewardDistribution[]) public userRewardHistory;
    
    // Constants for calculations
    uint256 public constant PRECISION = 1e18;
    uint256 public constant MAX_COMPOUND_FREQUENCY = 365; // Daily compounding max
    uint256 public constant SECONDS_PER_YEAR = 365 days;
    
    constructor(
        address _platformToken,
        address _stakingManager
    ) {
        require(_platformToken != address(0), "RewardDistributor: invalid token address");
        require(_stakingManager != address(0), "RewardDistributor: invalid staking manager");
        
        platformToken = IPlatformToken(_platformToken);
        stakingManager = IStakingManager(_stakingManager);
        
        // Initialize default configurations
        _initializeDefaultConfigs();
    }
    
    /**
     * @dev Initialize default reward configurations
     */
    function _initializeDefaultConfigs() internal {
        // Engagement rewards
        rewardConfigs[RewardCategory.ENGAGEMENT] = RewardConfig({
            baseReward: 10 * 10**18, // 10 tokens
            multiplier: 150, // 1.5x multiplier (100 = 1x)
            maxReward: 1000 * 10**18, // 1000 tokens max
            active: true
        });
        
        // Staking rewards
        rewardConfigs[RewardCategory.STAKING] = RewardConfig({
            baseReward: 5 * 10**18, // 5 tokens
            multiplier: 120, // 1.2x multiplier
            maxReward: 10000 * 10**18, // 10000 tokens max
            active: true
        });
        
        // Creation rewards
        rewardConfigs[RewardCategory.CREATION] = RewardConfig({
            baseReward: 20 * 10**18, // 20 tokens
            multiplier: 200, // 2x multiplier
            maxReward: 500 * 10**18, // 500 tokens max
            active: true
        });
        
        // Curation rewards
        rewardConfigs[RewardCategory.CURATION] = RewardConfig({
            baseReward: 5 * 10**18, // 5 tokens
            multiplier: 110, // 1.1x multiplier
            maxReward: 100 * 10**18, // 100 tokens max
            active: true
        });
        
        // Engagement reward details
        engagementRewards = EngagementReward({
            likeReward: 1 * 10**18, // 1 token per like
            shareReward: 5 * 10**18, // 5 tokens per share
            commentReward: 3 * 10**18, // 3 tokens per comment
            creatorBonus: 150, // 1.5x bonus for creator
            curatorBonus: 110 // 1.1x bonus for curator
        });
        
        // Staking reward details
        stakingRewards = StakingReward({
            baseRate: 10, // 10% APY
            compoundFrequency: 12, // Monthly compounding
            bonusMultiplier: 125, // 1.25x bonus multiplier
            lockPeriodBonus: 20 // 20% bonus for longer lock periods
        });
    }
    
    /**
     * @dev Set reward configuration for a category
     */
    function setRewardConfig(
        RewardCategory category,
        uint256 baseReward,
        uint256 multiplier,
        uint256 maxReward
    ) external onlyAdmin {
        require(baseReward > 0, "RewardDistributor: base reward must be positive");
        require(multiplier >= 100, "RewardDistributor: multiplier must be at least 1x");
        require(maxReward >= baseReward, "RewardDistributor: max reward must be >= base reward");
        
        rewardConfigs[category] = RewardConfig({
            baseReward: baseReward,
            multiplier: multiplier,
            maxReward: maxReward,
            active: true
        });
        
        emit RewardConfigUpdated(category, baseReward, multiplier, maxReward);
    }
    
    /**
     * @dev Set engagement reward parameters
     */
    function setEngagementRewards(EngagementReward memory rewards) external onlyAdmin {
        require(rewards.likeReward > 0, "RewardDistributor: like reward must be positive");
        require(rewards.shareReward > 0, "RewardDistributor: share reward must be positive");
        require(rewards.commentReward > 0, "RewardDistributor: comment reward must be positive");
        require(rewards.creatorBonus >= 100, "RewardDistributor: creator bonus must be at least 1x");
        require(rewards.curatorBonus >= 100, "RewardDistributor: curator bonus must be at least 1x");
        
        engagementRewards = rewards;
    }
    
    /**
     * @dev Set staking reward parameters
     */
    function setStakingRewards(StakingReward memory rewards) external onlyAdmin {
        require(rewards.baseRate > 0, "RewardDistributor: base rate must be positive");
        require(rewards.compoundFrequency > 0 && rewards.compoundFrequency <= MAX_COMPOUND_FREQUENCY, 
                "RewardDistributor: invalid compound frequency");
        require(rewards.bonusMultiplier >= 100, "RewardDistributor: bonus multiplier must be at least 1x");
        
        stakingRewards = rewards;
    }
    
    /**
     * @dev Distribute engagement rewards to creator and curator
     */
    function distributeEngagementReward(
        uint256 postId,
        address creator,
        address curator,
        uint256 engagementType,
        uint256 engagementScore
    ) external onlyMinter nonReentrant returns (uint256 creatorReward, uint256 curatorReward) {
        require(creator != address(0), "RewardDistributor: invalid creator address");
        require(curator != address(0), "RewardDistributor: invalid curator address");
        require(rewardConfigs[RewardCategory.ENGAGEMENT].active, "RewardDistributor: engagement rewards inactive");
        
        (creatorReward, curatorReward) = calculateEngagementReward(
            engagementType,
            engagementScore,
            creator,
            curator
        );
        
        if (creatorReward > 0) {
            _distributeReward(
                creator,
                creatorReward,
                RewardCategory.ENGAGEMENT,
                string(abi.encodePacked("Engagement reward for post ", _toString(postId)))
            );
        }
        
        if (curatorReward > 0) {
            _distributeReward(
                curator,
                curatorReward,
                RewardCategory.CURATION,
                string(abi.encodePacked("Curation reward for post ", _toString(postId)))
            );
        }
        
        emit EngagementRewardCalculated(postId, creator, curator, creatorReward, curatorReward);
    }
    
    /**
     * @dev Distribute staking rewards
     */
    function distributeStakingReward(
        address user,
        uint256 poolId,
        uint256 stakedAmount,
        uint256 stakingDuration
    ) external onlyMinter nonReentrant returns (uint256 reward) {
        require(user != address(0), "RewardDistributor: invalid user address");
        require(stakedAmount > 0, "RewardDistributor: staked amount must be positive");
        require(rewardConfigs[RewardCategory.STAKING].active, "RewardDistributor: staking rewards inactive");
        
        reward = calculateStakingReward(stakedAmount, stakingDuration, poolId);
        
        if (reward > 0) {
            _distributeReward(
                user,
                reward,
                RewardCategory.STAKING,
                string(abi.encodePacked("Staking reward for pool ", _toString(poolId)))
            );
        }
    }
    
    /**
     * @dev Compound staking rewards with interest
     */
    function compoundStakingRewards(
        address user,
        uint256 poolId,
        uint256 principal,
        uint256 timeElapsed
    ) external onlyMinter nonReentrant returns (uint256 compoundedAmount) {
        require(user != address(0), "RewardDistributor: invalid user address");
        require(principal > 0, "RewardDistributor: principal must be positive");
        require(timeElapsed > 0, "RewardDistributor: time elapsed must be positive");
        
        compoundedAmount = calculateCompoundInterest(
            principal,
            stakingRewards.baseRate,
            timeElapsed,
            stakingRewards.compoundFrequency
        );
        
        uint256 interest = compoundedAmount - principal;
        
        if (interest > 0) {
            _distributeReward(
                user,
                interest,
                RewardCategory.STAKING,
                string(abi.encodePacked("Compound interest for pool ", _toString(poolId)))
            );
            
            emit StakingRewardCompounded(user, poolId, principal, interest, compoundedAmount);
        }
    }
    
    /**
     * @dev Batch distribute rewards to multiple recipients
     */
    function batchDistributeRewards(
        address[] calldata recipients,
        uint256[] calldata amounts,
        RewardCategory[] calldata categories,
        string[] calldata reasons
    ) external onlyMinter nonReentrant {
        require(recipients.length == amounts.length, "RewardDistributor: array length mismatch");
        require(recipients.length == categories.length, "RewardDistributor: array length mismatch");
        require(recipients.length == reasons.length, "RewardDistributor: array length mismatch");
        require(recipients.length > 0, "RewardDistributor: empty arrays");
        
        for (uint256 i = 0; i < recipients.length; i++) {
            require(recipients[i] != address(0), "RewardDistributor: invalid recipient");
            require(amounts[i] > 0, "RewardDistributor: amount must be positive");
            
            _distributeReward(recipients[i], amounts[i], categories[i], reasons[i]);
        }
    }
    
    /**
     * @dev Calculate engagement reward amounts
     */
    function calculateEngagementReward(
        uint256 engagementType,
        uint256 engagementScore,
        address creator,
        address curator
    ) public view returns (uint256 creatorReward, uint256 curatorReward) {
        RewardConfig memory config = rewardConfigs[RewardCategory.ENGAGEMENT];
        if (!config.active) return (0, 0);
        
        uint256 baseReward;
        
        // Determine base reward by engagement type (0=like, 1=share, 2=comment)
        if (engagementType == 0) {
            baseReward = engagementRewards.likeReward;
        } else if (engagementType == 1) {
            baseReward = engagementRewards.shareReward;
        } else if (engagementType == 2) {
            baseReward = engagementRewards.commentReward;
        } else {
            return (0, 0);
        }
        
        // Apply engagement score multiplier
        uint256 scoreMultiplier = Math.min(engagementScore * 10 + 100, 500); // Max 5x multiplier
        baseReward = (baseReward * scoreMultiplier) / 100;
        
        // Calculate creator reward with bonus
        creatorReward = (baseReward * engagementRewards.creatorBonus) / 100;
        creatorReward = Math.min(creatorReward, config.maxReward);
        
        // Calculate curator reward with bonus
        curatorReward = (baseReward * engagementRewards.curatorBonus) / 100;
        curatorReward = Math.min(curatorReward, config.maxReward);
    }
    
    /**
     * @dev Calculate staking reward amount
     */
    function calculateStakingReward(
        uint256 stakedAmount,
        uint256 stakingDuration,
        uint256 poolId
    ) public view returns (uint256 reward) {
        RewardConfig memory config = rewardConfigs[RewardCategory.STAKING];
        if (!config.active || stakedAmount == 0 || stakingDuration == 0) return 0;
        
        // Calculate base reward: (amount * rate * duration) / (100 * seconds_per_year)
        reward = (stakedAmount * stakingRewards.baseRate * stakingDuration) / (100 * SECONDS_PER_YEAR);
        
        // Apply bonus multiplier
        reward = (reward * stakingRewards.bonusMultiplier) / 100;
        
        // Apply lock period bonus if applicable
        if (stakingDuration >= 30 days) {
            uint256 lockBonus = (reward * stakingRewards.lockPeriodBonus) / 100;
            reward += lockBonus;
        }
        
        // Cap at maximum reward
        reward = Math.min(reward, config.maxReward);
    }
    
    /**
     * @dev Calculate compound interest
     */
    function calculateCompoundInterest(
        uint256 principal,
        uint256 rate,
        uint256 timeElapsed,
        uint256 compoundFrequency
    ) public pure returns (uint256 compoundedAmount) {
        if (principal == 0 || rate == 0 || timeElapsed == 0 || compoundFrequency == 0) {
            return principal;
        }
        
        // Convert annual rate to period rate
        uint256 periodRate = (rate * PRECISION) / (100 * compoundFrequency);
        
        // Calculate number of compounding periods
        uint256 periods = (timeElapsed * compoundFrequency) / SECONDS_PER_YEAR;
        
        if (periods == 0) return principal;
        
        // Compound interest formula: A = P(1 + r/n)^(nt)
        // Using approximation for gas efficiency
        compoundedAmount = principal;
        
        for (uint256 i = 0; i < periods && i < 100; i++) { // Limit iterations for gas
            compoundedAmount = (compoundedAmount * (PRECISION + periodRate)) / PRECISION;
        }
    }
    
    /**
     * @dev Internal function to distribute reward
     */
    function _distributeReward(
        address recipient,
        uint256 amount,
        RewardCategory category,
        string memory reason
    ) internal {
        // Mint tokens to recipient
        platformToken.mint(recipient, amount);
        
        // Update tracking
        userTotalRewards[recipient][category] += amount;
        totalRewardsDistributed[category] += amount;
        
        // Record in history
        RewardDistribution memory distribution = RewardDistribution({
            recipient: recipient,
            amount: amount,
            category: category,
            timestamp: block.timestamp,
            transactionHash: blockhash(block.number - 1),
            reason: reason
        });
        
        userRewardHistory[recipient].push(distribution);
        
        emit RewardDistributed(recipient, amount, category, reason, block.timestamp);
    }
    
    /**
     * @dev Get reward history for a user within a time range
     */
    function getRewardHistory(
        address user,
        uint256 fromTimestamp,
        uint256 toTimestamp
    ) external view returns (RewardDistribution[] memory) {
        require(user != address(0), "RewardDistributor: invalid user address");
        require(fromTimestamp <= toTimestamp, "RewardDistributor: invalid time range");
        
        RewardDistribution[] memory allHistory = userRewardHistory[user];
        uint256 count = 0;
        
        // Count matching records
        for (uint256 i = 0; i < allHistory.length; i++) {
            if (allHistory[i].timestamp >= fromTimestamp && allHistory[i].timestamp <= toTimestamp) {
                count++;
            }
        }
        
        // Create filtered array
        RewardDistribution[] memory filteredHistory = new RewardDistribution[](count);
        uint256 index = 0;
        
        for (uint256 i = 0; i < allHistory.length; i++) {
            if (allHistory[i].timestamp >= fromTimestamp && allHistory[i].timestamp <= toTimestamp) {
                filteredHistory[index] = allHistory[i];
                index++;
            }
        }
        
        return filteredHistory;
    }
    
    /**
     * @dev Get total rewards distributed for a category
     */
    function getTotalRewardsDistributed(RewardCategory category) external view returns (uint256) {
        return totalRewardsDistributed[category];
    }
    
    /**
     * @dev Get user's total rewards for a category
     */
    function getUserTotalRewards(address user, RewardCategory category) external view returns (uint256) {
        return userTotalRewards[user][category];
    }
    
    /**
     * @dev Get reward configuration for a category
     */
    function getRewardConfig(RewardCategory category) external view returns (RewardConfig memory) {
        return rewardConfigs[category];
    }
    
    /**
     * @dev Get engagement reward configuration
     */
    function getEngagementRewards() external view returns (EngagementReward memory) {
        return engagementRewards;
    }
    
    /**
     * @dev Get staking reward configuration
     */
    function getStakingRewards() external view returns (StakingReward memory) {
        return stakingRewards;
    }
    
    /**
     * @dev Convert uint256 to string
     */
    function _toString(uint256 value) internal pure returns (string memory) {
        if (value == 0) {
            return "0";
        }
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits -= 1;
            buffer[digits] = bytes1(uint8(48 + uint256(value % 10)));
            value /= 10;
        }
        return string(buffer);
    }
    
    /**
     * @dev Emergency pause function
     */
    function pause() public override onlyAdmin {
        _pause();
    }
    
    /**
     * @dev Emergency unpause function
     */
    function unpause() public override onlyAdmin {
        _unpause();
    }
    
    /**
     * @dev Update staking manager address
     */
    function setStakingManager(address _stakingManager) external onlyAdmin {
        require(_stakingManager != address(0), "RewardDistributor: invalid staking manager");
        stakingManager = IStakingManager(_stakingManager);
    }
}