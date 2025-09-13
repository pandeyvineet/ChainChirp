// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title RateLimiter
 * @dev Contract for implementing rate limiting and anti-spam mechanisms
 */
contract RateLimiter {
    struct RateLimit {
        uint256 maxActions;
        uint256 timeWindow;
        mapping(address => uint256[]) actionTimestamps;
    }
    
    struct UserActivity {
        uint256 lastActionTime;
        uint256 actionCount;
        uint256 windowStart;
        bool isBlacklisted;
        uint256 reputationScore;
    }
    
    mapping(bytes32 => RateLimit) private _rateLimits;
    mapping(address => UserActivity) private _userActivity;
    mapping(address => bool) private _whitelistedAddresses;
    
    // Anti-spam configuration
    uint256 public constant MIN_TIME_BETWEEN_POSTS = 30 seconds;
    uint256 public constant MIN_TIME_BETWEEN_ENGAGEMENTS = 1 seconds;
    uint256 public constant MAX_POSTS_PER_HOUR = 10;
    uint256 public constant MAX_ENGAGEMENTS_PER_MINUTE = 20;
    uint256 public constant REPUTATION_THRESHOLD = 100;
    uint256 public constant BLACKLIST_DURATION = 24 hours;
    
    // Events
    event RateLimitExceeded(address indexed user, bytes32 indexed action, uint256 timestamp);
    event UserBlacklisted(address indexed user, uint256 duration);
    event UserWhitelisted(address indexed user);
    event SuspiciousActivity(address indexed user, string reason);
    
    // Errors
    error RateLimitExceededError(bytes32 action, uint256 maxActions, uint256 timeWindow);
    error UserBlacklistedError(address user, uint256 unblacklistTime);
    error TooFrequentActions(uint256 minInterval, uint256 timeSinceLastAction);
    error SuspiciousActivityDetected(string reason);

    modifier rateLimited(bytes32 action) {
        _checkRateLimit(msg.sender, action);
        _;
        _recordAction(msg.sender, action);
    }

    modifier notBlacklisted() {
        UserActivity storage activity = _userActivity[msg.sender];
        if (activity.isBlacklisted) {
            if (block.timestamp < activity.lastActionTime + BLACKLIST_DURATION) {
                revert UserBlacklistedError(msg.sender, activity.lastActionTime + BLACKLIST_DURATION);
            } else {
                // Unblacklist user after duration
                activity.isBlacklisted = false;
            }
        }
        _;
    }

    modifier antiSpam(uint256 minInterval) {
        if (!_whitelistedAddresses[msg.sender]) {
            UserActivity storage activity = _userActivity[msg.sender];
            uint256 timeSinceLastAction = block.timestamp - activity.lastActionTime;
            
            if (timeSinceLastAction < minInterval) {
                revert TooFrequentActions(minInterval, timeSinceLastAction);
            }
            
            _detectSuspiciousActivity(msg.sender);
        }
        _;
        _updateUserActivity(msg.sender);
    }

    constructor() {
        // Initialize rate limits
        _setRateLimit("POST_CREATION", MAX_POSTS_PER_HOUR, 1 hours);
        _setRateLimit("ENGAGEMENT", MAX_ENGAGEMENTS_PER_MINUTE, 1 minutes);
        _setRateLimit("BRIDGE_OPERATION", 5, 1 hours);
        _setRateLimit("STAKE_OPERATION", 10, 1 hours);
        _setRateLimit("MARKETPLACE_LISTING", 20, 1 hours);
    }

    /**
     * @dev Set rate limit for a specific action
     */
    function _setRateLimit(string memory action, uint256 maxActions, uint256 timeWindow) internal {
        bytes32 actionHash = keccak256(abi.encodePacked(action));
        _rateLimits[actionHash].maxActions = maxActions;
        _rateLimits[actionHash].timeWindow = timeWindow;
    }

    /**
     * @dev Check if user has exceeded rate limit for an action
     */
    function _checkRateLimit(address user, bytes32 action) internal view {
        if (_whitelistedAddresses[user]) return;
        
        RateLimit storage rateLimit = _rateLimits[action];
        if (rateLimit.maxActions == 0) return; // No limit set
        
        uint256[] storage timestamps = rateLimit.actionTimestamps[user];
        uint256 currentTime = block.timestamp;
        uint256 windowStart = currentTime - rateLimit.timeWindow;
        
        // Count actions within the time window
        uint256 actionsInWindow = 0;
        for (uint256 i = 0; i < timestamps.length; i++) {
            if (timestamps[i] > windowStart) {
                actionsInWindow++;
            }
        }
        
        if (actionsInWindow >= rateLimit.maxActions) {
            revert RateLimitExceededError(action, rateLimit.maxActions, rateLimit.timeWindow);
        }
    }

    /**
     * @dev Record an action for rate limiting
     */
    function _recordAction(address user, bytes32 action) internal {
        RateLimit storage rateLimit = _rateLimits[action];
        uint256[] storage timestamps = rateLimit.actionTimestamps[user];
        
        // Add current timestamp
        timestamps.push(block.timestamp);
        
        // Clean up old timestamps to prevent unbounded growth
        _cleanupOldTimestamps(timestamps, rateLimit.timeWindow);
        
        emit RateLimitExceeded(user, action, block.timestamp);
    }

    /**
     * @dev Clean up timestamps older than the time window
     */
    function _cleanupOldTimestamps(uint256[] storage timestamps, uint256 timeWindow) internal {
        uint256 cutoff = block.timestamp - timeWindow;
        uint256 validIndex = 0;
        
        // Move valid timestamps to the front
        for (uint256 i = 0; i < timestamps.length; i++) {
            if (timestamps[i] > cutoff) {
                if (validIndex != i) {
                    timestamps[validIndex] = timestamps[i];
                }
                validIndex++;
            }
        }
        
        // Remove invalid timestamps
        while (timestamps.length > validIndex) {
            timestamps.pop();
        }
    }

    /**
     * @dev Update user activity tracking
     */
    function _updateUserActivity(address user) internal {
        UserActivity storage activity = _userActivity[user];
        
        // Reset window if needed
        if (block.timestamp - activity.windowStart > 1 hours) {
            activity.windowStart = block.timestamp;
            activity.actionCount = 0;
        }
        
        activity.lastActionTime = block.timestamp;
        activity.actionCount++;
        
        // Increase reputation for normal activity
        if (activity.actionCount <= MAX_POSTS_PER_HOUR) {
            activity.reputationScore++;
        }
    }

    /**
     * @dev Detect suspicious activity patterns
     */
    function _detectSuspiciousActivity(address user) internal {
        UserActivity storage activity = _userActivity[user];
        
        // Check for rapid-fire actions
        if (activity.actionCount > MAX_POSTS_PER_HOUR * 2) {
            _blacklistUser(user, "Excessive activity");
            return;
        }
        
        // Check for bot-like behavior (very regular intervals)
        if (activity.actionCount > 5) {
            uint256 timeSinceWindowStart = block.timestamp - activity.windowStart;
            uint256 averageInterval = timeSinceWindowStart / activity.actionCount;
            
            // If actions are too regular (within 1 second variance), flag as suspicious
            if (averageInterval > 0 && averageInterval < 10 seconds) {
                emit SuspiciousActivity(user, "Bot-like regular intervals");
                activity.reputationScore = activity.reputationScore > 10 ? activity.reputationScore - 10 : 0;
            }
        }
        
        // Check reputation score
        if (activity.reputationScore == 0 && activity.actionCount > 10) {
            _blacklistUser(user, "Low reputation with high activity");
        }
    }

    /**
     * @dev Blacklist a user for suspicious activity
     */
    function _blacklistUser(address user, string memory reason) internal {
        UserActivity storage activity = _userActivity[user];
        activity.isBlacklisted = true;
        activity.lastActionTime = block.timestamp;
        
        emit UserBlacklisted(user, BLACKLIST_DURATION);
        emit SuspiciousActivity(user, reason);
    }

    /**
     * @dev Whitelist an address (admin function)
     */
    function whitelistAddress(address user) external {
        // This should be called by admin role in the inheriting contract
        _whitelistedAddresses[user] = true;
        emit UserWhitelisted(user);
    }

    /**
     * @dev Remove address from whitelist
     */
    function removeFromWhitelist(address user) external {
        // This should be called by admin role in the inheriting contract
        _whitelistedAddresses[user] = false;
    }

    /**
     * @dev Check if address is whitelisted
     */
    function isWhitelisted(address user) external view returns (bool) {
        return _whitelistedAddresses[user];
    }

    /**
     * @dev Check if address is blacklisted
     */
    function isBlacklisted(address user) external view returns (bool) {
        UserActivity storage activity = _userActivity[user];
        if (!activity.isBlacklisted) return false;
        
        // Check if blacklist period has expired
        return block.timestamp < activity.lastActionTime + BLACKLIST_DURATION;
    }

    /**
     * @dev Get user activity information
     */
    function getUserActivity(address user) external view returns (
        uint256 lastActionTime,
        uint256 actionCount,
        uint256 windowStart,
        bool blacklisted,
        uint256 reputationScore
    ) {
        UserActivity storage activity = _userActivity[user];
        return (
            activity.lastActionTime,
            activity.actionCount,
            activity.windowStart,
            activity.isBlacklisted,
            activity.reputationScore
        );
    }

    /**
     * @dev Get rate limit information for an action
     */
    function getRateLimit(string memory action) external view returns (uint256 maxActions, uint256 timeWindow) {
        bytes32 actionHash = keccak256(abi.encodePacked(action));
        RateLimit storage rateLimit = _rateLimits[actionHash];
        return (rateLimit.maxActions, rateLimit.timeWindow);
    }

    /**
     * @dev Get remaining actions for a user and action type
     */
    function getRemainingActions(address user, string memory action) external view returns (uint256) {
        if (_whitelistedAddresses[user]) return type(uint256).max;
        
        bytes32 actionHash = keccak256(abi.encodePacked(action));
        RateLimit storage rateLimit = _rateLimits[actionHash];
        
        if (rateLimit.maxActions == 0) return type(uint256).max;
        
        uint256[] storage timestamps = rateLimit.actionTimestamps[user];
        uint256 currentTime = block.timestamp;
        uint256 windowStart = currentTime - rateLimit.timeWindow;
        
        uint256 actionsInWindow = 0;
        for (uint256 i = 0; i < timestamps.length; i++) {
            if (timestamps[i] > windowStart) {
                actionsInWindow++;
            }
        }
        
        return rateLimit.maxActions > actionsInWindow ? rateLimit.maxActions - actionsInWindow : 0;
    }
}