// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title SecurityMonitor
 * @dev Comprehensive security event logging and monitoring system
 */
contract SecurityMonitor is AccessControl {
    bytes32 public constant MONITOR_ROLE = keccak256("MONITOR_ROLE");
    bytes32 public constant SECURITY_ADMIN_ROLE = keccak256("SECURITY_ADMIN_ROLE");
    
    // Security event types
    enum SecurityEventType {
        UNAUTHORIZED_ACCESS,
        SUSPICIOUS_TRANSACTION,
        RATE_LIMIT_EXCEEDED,
        LARGE_TRANSFER,
        ADMIN_ACTION,
        CONTRACT_UPGRADE,
        EMERGENCY_ACTION,
        BRIDGE_ANOMALY,
        GOVERNANCE_ANOMALY,
        SMART_CONTRACT_INTERACTION,
        EXTERNAL_CALL,
        TOKEN_MINT_BURN,
        PRIVILEGE_ESCALATION,
        DATA_BREACH_ATTEMPT,
        REENTRANCY_ATTEMPT
    }
    
    // Security event severity levels
    enum SeverityLevel {
        LOW,
        MEDIUM,
        HIGH,
        CRITICAL
    }
    
    // Security event structure
    struct SecurityEvent {
        uint256 id;
        SecurityEventType eventType;
        SeverityLevel severity;
        address actor;
        address target;
        bytes32 transactionHash;
        uint256 blockNumber;
        uint256 timestamp;
        string description;
        bytes additionalData;
        bool resolved;
        address resolver;
        uint256 resolvedAt;
    }
    
    // Monitoring configuration
    struct MonitoringConfig {
        bool enabled;
        uint256 alertThreshold;
        uint256 timeWindow;
        bool autoResponse;
        address[] notificationTargets;
    }
    
    // Storage
    uint256 private _eventIdCounter;
    mapping(uint256 => SecurityEvent) private _securityEvents;
    mapping(SecurityEventType => MonitoringConfig) private _monitoringConfigs;
    mapping(address => uint256[]) private _userEvents;
    mapping(bytes32 => uint256[]) private _transactionEvents;
    
    // Alert tracking
    mapping(SecurityEventType => uint256) private _eventCounts;
    mapping(SecurityEventType => uint256) private _lastAlertTime;
    mapping(address => uint256) private _userRiskScores;
    
    // Anomaly detection
    mapping(address => uint256) private _baselineActivity;
    mapping(address => uint256) private _recentActivity;
    mapping(address => uint256) private _lastActivityUpdate;
    
    // Events
    event SecurityEventLogged(
        uint256 indexed eventId,
        SecurityEventType indexed eventType,
        SeverityLevel indexed severity,
        address actor,
        address target
    );
    
    event SecurityAlert(
        SecurityEventType indexed eventType,
        SeverityLevel indexed severity,
        uint256 eventCount,
        string message
    );
    
    event AnomalyDetected(
        address indexed actor,
        string anomalyType,
        uint256 riskScore,
        string description
    );
    
    event SecurityEventResolved(
        uint256 indexed eventId,
        address indexed resolver,
        string resolution
    );
    
    event RiskScoreUpdated(
        address indexed user,
        uint256 oldScore,
        uint256 newScore,
        string reason
    );

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(SECURITY_ADMIN_ROLE, msg.sender);
        _grantRole(MONITOR_ROLE, msg.sender);
        
        _initializeMonitoringConfigs();
    }

    /**
     * @dev Log a security event
     */
    function logSecurityEvent(
        SecurityEventType eventType,
        SeverityLevel severity,
        address actor,
        address target,
        string memory description,
        bytes memory additionalData
    ) external onlyRole(MONITOR_ROLE) returns (uint256) {
        _eventIdCounter++;
        uint256 eventId = _eventIdCounter;
        
        SecurityEvent storage newEvent = _securityEvents[eventId];
        newEvent.id = eventId;
        newEvent.eventType = eventType;
        newEvent.severity = severity;
        newEvent.actor = actor;
        newEvent.target = target;
        newEvent.transactionHash = blockhash(block.number - 1);
        newEvent.blockNumber = block.number;
        newEvent.timestamp = block.timestamp;
        newEvent.description = description;
        newEvent.additionalData = additionalData;
        newEvent.resolved = false;
        
        // Track events by user and transaction
        _userEvents[actor].push(eventId);
        if (target != address(0) && target != actor) {
            _userEvents[target].push(eventId);
        }
        _transactionEvents[newEvent.transactionHash].push(eventId);
        
        // Update event counts and check for alerts
        _eventCounts[eventType]++;
        _checkForAlerts(eventType, severity);
        
        // Update user risk score
        _updateUserRiskScore(actor, eventType, severity);
        
        // Perform anomaly detection
        _performAnomalyDetection(actor, eventType);
        
        emit SecurityEventLogged(eventId, eventType, severity, actor, target);
        
        return eventId;
    }

    /**
     * @dev Log unauthorized access attempt
     */
    function logUnauthorizedAccess(
        address actor,
        address target,
        string memory attemptedAction
    ) external onlyRole(MONITOR_ROLE) {
        string memory description = string(abi.encodePacked(
            "Unauthorized access attempt: ", attemptedAction
        ));
        
        this.logSecurityEvent(
            SecurityEventType.UNAUTHORIZED_ACCESS,
            SeverityLevel.HIGH,
            actor,
            target,
            description,
            abi.encodePacked(attemptedAction)
        );
    }

    /**
     * @dev Log suspicious transaction
     */
    function logSuspiciousTransaction(
        address actor,
        uint256 amount,
        string memory reason
    ) external onlyRole(MONITOR_ROLE) {
        string memory description = string(abi.encodePacked(
            "Suspicious transaction detected: ", reason
        ));
        
        this.logSecurityEvent(
            SecurityEventType.SUSPICIOUS_TRANSACTION,
            SeverityLevel.MEDIUM,
            actor,
            address(0),
            description,
            abi.encodePacked(amount, reason)
        );
    }

    /**
     * @dev Log large transfer
     */
    function logLargeTransfer(
        address from,
        address to,
        uint256 amount,
        address token
    ) external onlyRole(MONITOR_ROLE) {
        string memory description = "Large transfer detected";
        
        this.logSecurityEvent(
            SecurityEventType.LARGE_TRANSFER,
            SeverityLevel.MEDIUM,
            from,
            to,
            description,
            abi.encodePacked(amount, token)
        );
    }

    /**
     * @dev Log admin action
     */
    function logAdminAction(
        address admin,
        string memory action,
        address target
    ) external onlyRole(MONITOR_ROLE) {
        string memory description = string(abi.encodePacked(
            "Admin action performed: ", action
        ));
        
        this.logSecurityEvent(
            SecurityEventType.ADMIN_ACTION,
            SeverityLevel.HIGH,
            admin,
            target,
            description,
            abi.encodePacked(action)
        );
    }

    /**
     * @dev Check for security alerts based on event patterns
     */
    function _checkForAlerts(SecurityEventType eventType, SeverityLevel severity) internal {
        MonitoringConfig storage config = _monitoringConfigs[eventType];
        if (!config.enabled) return;
        
        uint256 timeSinceLastAlert = block.timestamp - _lastAlertTime[eventType];
        
        // Check if we should trigger an alert
        if (_eventCounts[eventType] >= config.alertThreshold && 
            timeSinceLastAlert >= config.timeWindow) {
            
            _lastAlertTime[eventType] = block.timestamp;
            
            string memory alertMessage = _generateAlertMessage(eventType, _eventCounts[eventType]);
            
            emit SecurityAlert(eventType, severity, _eventCounts[eventType], alertMessage);
            
            // Reset counter after alert
            _eventCounts[eventType] = 0;
            
            // Trigger auto-response if configured
            if (config.autoResponse) {
                _triggerAutoResponse(eventType, severity);
            }
        }
    }

    /**
     * @dev Update user risk score based on security events
     */
    function _updateUserRiskScore(
        address user,
        SecurityEventType eventType,
        SeverityLevel severity
    ) internal {
        uint256 oldScore = _userRiskScores[user];
        uint256 scoreIncrease = _calculateRiskScoreIncrease(eventType, severity);
        uint256 newScore = oldScore + scoreIncrease;
        
        // Cap the risk score at 1000
        if (newScore > 1000) {
            newScore = 1000;
        }
        
        _userRiskScores[user] = newScore;
        
        emit RiskScoreUpdated(user, oldScore, newScore, "Security event");
        
        // Trigger additional monitoring for high-risk users
        if (newScore >= 800) {
            emit AnomalyDetected(
                user,
                "HIGH_RISK_USER",
                newScore,
                "User risk score exceeded threshold"
            );
        }
    }

    /**
     * @dev Calculate risk score increase based on event type and severity
     */
    function _calculateRiskScoreIncrease(
        SecurityEventType eventType,
        SeverityLevel severity
    ) internal pure returns (uint256) {
        uint256 baseScore = 0;
        
        // Base score by event type
        if (eventType == SecurityEventType.UNAUTHORIZED_ACCESS) baseScore = 50;
        else if (eventType == SecurityEventType.SUSPICIOUS_TRANSACTION) baseScore = 30;
        else if (eventType == SecurityEventType.RATE_LIMIT_EXCEEDED) baseScore = 10;
        else if (eventType == SecurityEventType.LARGE_TRANSFER) baseScore = 20;
        else if (eventType == SecurityEventType.REENTRANCY_ATTEMPT) baseScore = 100;
        else baseScore = 15;
        
        // Multiply by severity
        if (severity == SeverityLevel.LOW) return baseScore;
        else if (severity == SeverityLevel.MEDIUM) return baseScore * 2;
        else if (severity == SeverityLevel.HIGH) return baseScore * 3;
        else if (severity == SeverityLevel.CRITICAL) return baseScore * 5;
        
        return baseScore;
    }

    /**
     * @dev Perform anomaly detection on user behavior
     */
    function _performAnomalyDetection(address user, SecurityEventType eventType) internal {
        // Update activity tracking
        if (block.timestamp > _lastActivityUpdate[user] + 1 hours) {
            _baselineActivity[user] = _recentActivity[user];
            _recentActivity[user] = 1;
            _lastActivityUpdate[user] = block.timestamp;
        } else {
            _recentActivity[user]++;
        }
        
        // Check for activity spikes
        if (_baselineActivity[user] > 0) {
            uint256 activityRatio = (_recentActivity[user] * 100) / _baselineActivity[user];
            
            if (activityRatio > 500) { // 5x increase in activity
                emit AnomalyDetected(
                    user,
                    "ACTIVITY_SPIKE",
                    activityRatio,
                    "Unusual increase in user activity detected"
                );
            }
        }
        
        // Check for unusual event patterns
        uint256[] storage userEvents = _userEvents[user];
        if (userEvents.length >= 10) {
            uint256 recentEvents = 0;
            uint256 cutoff = block.timestamp - 1 hours;
            
            for (uint256 i = userEvents.length - 10; i < userEvents.length; i++) {
                if (_securityEvents[userEvents[i]].timestamp > cutoff) {
                    recentEvents++;
                }
            }
            
            if (recentEvents >= 8) {
                emit AnomalyDetected(
                    user,
                    "EVENT_CLUSTERING",
                    recentEvents,
                    "High concentration of security events detected"
                );
            }
        }
    }

    /**
     * @dev Generate alert message
     */
    function _generateAlertMessage(
        SecurityEventType eventType,
        uint256 eventCount
    ) internal pure returns (string memory) {
        if (eventType == SecurityEventType.UNAUTHORIZED_ACCESS) {
            return string(abi.encodePacked("Multiple unauthorized access attempts detected: ", _uint2str(eventCount)));
        } else if (eventType == SecurityEventType.SUSPICIOUS_TRANSACTION) {
            return string(abi.encodePacked("Suspicious transaction pattern detected: ", _uint2str(eventCount), " events"));
        } else if (eventType == SecurityEventType.RATE_LIMIT_EXCEEDED) {
            return string(abi.encodePacked("Rate limiting frequently triggered: ", _uint2str(eventCount), " violations"));
        }
        
        return string(abi.encodePacked("Security alert: ", _uint2str(eventCount), " events detected"));
    }

    /**
     * @dev Trigger automated response to security events
     */
    function _triggerAutoResponse(SecurityEventType eventType, SeverityLevel severity) internal {
        // This would integrate with the EmergencyPause contract or other response mechanisms
        // For now, we emit an event that can be monitored by external systems
        
        if (severity == SeverityLevel.CRITICAL) {
            // Could trigger emergency pause
            emit SecurityAlert(eventType, severity, 0, "CRITICAL: Auto-response triggered");
        }
    }

    /**
     * @dev Initialize monitoring configurations
     */
    function _initializeMonitoringConfigs() internal {
        // Configure monitoring for different event types
        _monitoringConfigs[SecurityEventType.UNAUTHORIZED_ACCESS] = MonitoringConfig({
            enabled: true,
            alertThreshold: 5,
            timeWindow: 1 hours,
            autoResponse: true,
            notificationTargets: new address[](0)
        });
        
        _monitoringConfigs[SecurityEventType.SUSPICIOUS_TRANSACTION] = MonitoringConfig({
            enabled: true,
            alertThreshold: 10,
            timeWindow: 1 hours,
            autoResponse: false,
            notificationTargets: new address[](0)
        });
        
        _monitoringConfigs[SecurityEventType.RATE_LIMIT_EXCEEDED] = MonitoringConfig({
            enabled: true,
            alertThreshold: 20,
            timeWindow: 1 hours,
            autoResponse: false,
            notificationTargets: new address[](0)
        });
    }

    /**
     * @dev Resolve a security event
     */
    function resolveSecurityEvent(
        uint256 eventId,
        string memory resolution
    ) external onlyRole(SECURITY_ADMIN_ROLE) {
        require(_securityEvents[eventId].id != 0, "SecurityMonitor: event does not exist");
        require(!_securityEvents[eventId].resolved, "SecurityMonitor: event already resolved");
        
        _securityEvents[eventId].resolved = true;
        _securityEvents[eventId].resolver = msg.sender;
        _securityEvents[eventId].resolvedAt = block.timestamp;
        
        emit SecurityEventResolved(eventId, msg.sender, resolution);
    }

    /**
     * @dev Get security event by ID
     */
    function getSecurityEvent(uint256 eventId) external view returns (SecurityEvent memory) {
        require(_securityEvents[eventId].id != 0, "SecurityMonitor: event does not exist");
        return _securityEvents[eventId];
    }

    /**
     * @dev Get user's security events
     */
    function getUserSecurityEvents(address user) external view returns (uint256[] memory) {
        return _userEvents[user];
    }

    /**
     * @dev Get user's risk score
     */
    function getUserRiskScore(address user) external view returns (uint256) {
        return _userRiskScores[user];
    }

    /**
     * @dev Get monitoring configuration for event type
     */
    function getMonitoringConfig(SecurityEventType eventType) external view returns (MonitoringConfig memory) {
        return _monitoringConfigs[eventType];
    }

    /**
     * @dev Update monitoring configuration
     */
    function updateMonitoringConfig(
        SecurityEventType eventType,
        bool enabled,
        uint256 alertThreshold,
        uint256 timeWindow,
        bool autoResponse
    ) external onlyRole(SECURITY_ADMIN_ROLE) {
        MonitoringConfig storage config = _monitoringConfigs[eventType];
        config.enabled = enabled;
        config.alertThreshold = alertThreshold;
        config.timeWindow = timeWindow;
        config.autoResponse = autoResponse;
    }

    /**
     * @dev Convert uint to string (helper function)
     */
    function _uint2str(uint256 _i) internal pure returns (string memory) {
        if (_i == 0) {
            return "0";
        }
        uint256 j = _i;
        uint256 len;
        while (j != 0) {
            len++;
            j /= 10;
        }
        bytes memory bstr = new bytes(len);
        uint256 k = len;
        while (_i != 0) {
            k = k - 1;
            uint8 temp = (48 + uint8(_i - _i / 10 * 10));
            bytes1 b1 = bytes1(temp);
            bstr[k] = b1;
            _i /= 10;
        }
        return string(bstr);
    }
}