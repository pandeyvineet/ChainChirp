// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "../utils/EmergencyPause.sol";

/**
 * @title RiskManager
 * @dev Comprehensive risk management protocols and emergency response procedures
 * Implements threat detection, risk assessment, and automated response systems
 */
contract RiskManager is AccessControl, ReentrancyGuard, Pausable {
    bytes32 public constant RISK_ADMIN_ROLE = keccak256("RISK_ADMIN_ROLE");
    bytes32 public constant EMERGENCY_ROLE = keccak256("EMERGENCY_ROLE");
    bytes32 public constant MONITOR_ROLE = keccak256("MONITOR_ROLE");

    struct RiskProfile {
        address entity;
        uint256 riskScore; // 0-1000 (0 = no risk, 1000 = maximum risk)
        RiskLevel riskLevel;
        uint256 lastAssessment;
        uint256 incidentCount;
        bool isBlacklisted;
        string[] riskFactors;
    }

    struct SecurityIncident {
        bytes32 incidentId;
        address reportedBy;
        address targetEntity;
        IncidentType incidentType;
        IncidentSeverity severity;
        uint256 timestamp;
        string description;
        bool resolved;
        bytes32 responseActionId;
    }

    struct ResponseAction {
        bytes32 actionId;
        ResponseType responseType;
        address targetEntity;
        uint256 executionTime;
        uint256 duration;
        bool executed;
        bool reverted;
        string reason;
    }

    struct ThreatDetectionRule {
        bytes32 ruleId;
        string name;
        ThreatType threatType;
        uint256 threshold;
        uint256 timeWindow;
        bool active;
        ResponseType autoResponse;
    }

    enum RiskLevel {
        LOW,
        MEDIUM,
        HIGH,
        CRITICAL,
        EXTREME
    }

    enum IncidentType {
        SUSPICIOUS_TRANSACTION,
        UNUSUAL_ACTIVITY,
        POTENTIAL_EXPLOIT,
        GOVERNANCE_ATTACK,
        BRIDGE_ANOMALY,
        SMART_CONTRACT_VULNERABILITY,
        SOCIAL_ENGINEERING,
        PHISHING_ATTEMPT
    }

    enum IncidentSeverity {
        INFO,
        LOW,
        MEDIUM,
        HIGH,
        CRITICAL
    }

    enum ResponseType {
        MONITOR,
        RATE_LIMIT,
        TEMPORARY_SUSPEND,
        PERMANENT_BAN,
        EMERGENCY_PAUSE,
        FUND_FREEZE,
        CONTRACT_UPGRADE,
        GOVERNANCE_INTERVENTION
    }

    enum ThreatType {
        TRANSACTION_VOLUME,
        FAILED_ATTEMPTS,
        UNUSUAL_PATTERNS,
        BRIDGE_FAILURES,
        GOVERNANCE_MANIPULATION
    }

    mapping(address => RiskProfile) public riskProfiles;
    mapping(bytes32 => SecurityIncident) public securityIncidents;
    mapping(bytes32 => ResponseAction) public responseActions;
    mapping(bytes32 => ThreatDetectionRule) public threatDetectionRules;
    mapping(address => uint256) public suspendedUntil;
    mapping(address => bool) public emergencyContacts;

    // Risk monitoring data
    mapping(address => mapping(uint256 => uint256)) public dailyTransactionCounts;
    mapping(address => uint256) public failedAttemptCounts;
    mapping(address => uint256) public lastActivityTime;

    EmergencyPause public emergencyPause;

    event RiskAssessmentUpdated(
        address indexed entity,
        uint256 oldRiskScore,
        uint256 newRiskScore,
        RiskLevel riskLevel,
        uint256 timestamp
    );

    event SecurityIncidentReported(
        bytes32 indexed incidentId,
        address indexed reportedBy,
        address indexed targetEntity,
        IncidentType incidentType,
        IncidentSeverity severity,
        uint256 timestamp
    );

    event ResponseActionExecuted(
        bytes32 indexed actionId,
        ResponseType responseType,
        address indexed targetEntity,
        uint256 timestamp
    );

    event ThreatDetected(
        address indexed entity,
        ThreatType threatType,
        uint256 threshold,
        uint256 actualValue,
        uint256 timestamp
    );

    event EmergencyActivated(
        address indexed activatedBy,
        string reason,
        uint256 timestamp
    );

    constructor(address _emergencyPause) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(RISK_ADMIN_ROLE, msg.sender);
        _grantRole(EMERGENCY_ROLE, msg.sender);
        _grantRole(MONITOR_ROLE, msg.sender);

        emergencyPause = EmergencyPause(_emergencyPause);
        emergencyContacts[msg.sender] = true;

        // Initialize default threat detection rules
        _initializeDefaultRules();
    }

    /**
     * @dev Report a security incident
     * @param targetEntity Entity involved in the incident
     * @param incidentType Type of incident
     * @param severity Severity level
     * @param description Description of the incident
     */
    function reportSecurityIncident(
        address targetEntity,
        IncidentType incidentType,
        IncidentSeverity severity,
        string calldata description
    ) external returns (bytes32) {
        bytes32 incidentId = keccak256(abi.encodePacked(
            msg.sender,
            targetEntity,
            incidentType,
            block.timestamp
        ));

        securityIncidents[incidentId] = SecurityIncident({
            incidentId: incidentId,
            reportedBy: msg.sender,
            targetEntity: targetEntity,
            incidentType: incidentType,
            severity: severity,
            timestamp: block.timestamp,
            description: description,
            resolved: false,
            responseActionId: bytes32(0)
        });

        // Update risk profile
        _updateRiskProfile(targetEntity, incidentType, severity);

        // Auto-execute response if severity is high
        if (severity >= IncidentSeverity.HIGH) {
            _executeAutoResponse(incidentId, targetEntity, incidentType, severity);
        }

        emit SecurityIncidentReported(
            incidentId,
            msg.sender,
            targetEntity,
            incidentType,
            severity,
            block.timestamp
        );

        return incidentId;
    }

    /**
     * @dev Execute emergency response action
     * @param targetEntity Entity to apply action to
     * @param responseType Type of response
     * @param duration Duration of the action (if applicable)
     * @param reason Reason for the action
     */
    function executeEmergencyResponse(
        address targetEntity,
        ResponseType responseType,
        uint256 duration,
        string calldata reason
    ) external onlyRole(EMERGENCY_ROLE) returns (bytes32) {
        bytes32 actionId = keccak256(abi.encodePacked(
            targetEntity,
            responseType,
            block.timestamp
        ));

        responseActions[actionId] = ResponseAction({
            actionId: actionId,
            responseType: responseType,
            targetEntity: targetEntity,
            executionTime: block.timestamp,
            duration: duration,
            executed: false,
            reverted: false,
            reason: reason
        });

        _executeResponseAction(actionId);

        emit ResponseActionExecuted(actionId, responseType, targetEntity, block.timestamp);
        return actionId;
    }

    /**
     * @dev Activate emergency pause
     * @param reason Reason for emergency activation
     */
    function activateEmergency(
        string calldata reason
    ) external onlyRole(EMERGENCY_ROLE) {
        require(!paused(), "Already in emergency mode");
        
        _pause();
        emergencyPause.emergencyPause(reason);

        // Notify all emergency contacts
        emit EmergencyActivated(msg.sender, reason, block.timestamp);
    }

    /**
     * @dev Deactivate emergency pause
     */
    function deactivateEmergency() external onlyRole(EMERGENCY_ROLE) {
        require(paused(), "Not in emergency mode");
        
        _unpause();
        emergencyPause.emergencyUnpause();
    }

    /**
     * @dev Monitor transaction for risk assessment
     * @param user User address
     * @param amount Transaction amount
     * @param transactionType Type of transaction
     */
    function monitorTransaction(
        address user,
        uint256 amount,
        string calldata transactionType
    ) external onlyRole(MONITOR_ROLE) {
        uint256 today = block.timestamp / 1 days;
        dailyTransactionCounts[user][today]++;
        lastActivityTime[user] = block.timestamp;

        // Check threat detection rules
        _checkThreatDetectionRules(user, amount);

        // Update risk assessment if needed
        if (dailyTransactionCounts[user][today] > 100) {
            _assessRisk(user);
        }
    }

    /**
     * @dev Record failed attempt
     * @param user User address
     * @param attemptType Type of failed attempt
     */
    function recordFailedAttempt(
        address user,
        string calldata attemptType
    ) external onlyRole(MONITOR_ROLE) {
        failedAttemptCounts[user]++;

        // Check if threshold exceeded
        if (failedAttemptCounts[user] >= 10) {
            this.reportSecurityIncident(
                user,
                IncidentType.SUSPICIOUS_TRANSACTION,
                IncidentSeverity.MEDIUM,
                string(abi.encodePacked("Multiple failed attempts: ", attemptType))
            );
        }
    }

    /**
     * @dev Add threat detection rule
     * @param name Rule name
     * @param threatType Type of threat to detect
     * @param threshold Threshold value
     * @param timeWindow Time window in seconds
     * @param autoResponse Automatic response type
     */
    function addThreatDetectionRule(
        string calldata name,
        ThreatType threatType,
        uint256 threshold,
        uint256 timeWindow,
        ResponseType autoResponse
    ) external onlyRole(RISK_ADMIN_ROLE) returns (bytes32) {
        bytes32 ruleId = keccak256(abi.encodePacked(name, threatType, block.timestamp));

        threatDetectionRules[ruleId] = ThreatDetectionRule({
            ruleId: ruleId,
            name: name,
            threatType: threatType,
            threshold: threshold,
            timeWindow: timeWindow,
            active: true,
            autoResponse: autoResponse
        });

        return ruleId;
    }

    /**
     * @dev Get risk profile for an entity
     * @param entity Entity address
     */
    function getRiskProfile(address entity) external view returns (RiskProfile memory) {
        return riskProfiles[entity];
    }

    /**
     * @dev Check if entity is suspended
     * @param entity Entity address
     */
    function isSuspended(address entity) external view returns (bool) {
        return suspendedUntil[entity] > block.timestamp;
    }

    /**
     * @dev Internal function to update risk profile
     * @param entity Entity address
     * @param incidentType Type of incident
     * @param severity Severity of incident
     */
    function _updateRiskProfile(
        address entity,
        IncidentType incidentType,
        IncidentSeverity severity
    ) internal {
        RiskProfile storage profile = riskProfiles[entity];
        
        if (profile.entity == address(0)) {
            profile.entity = entity;
            profile.riskLevel = RiskLevel.LOW;
        }

        uint256 oldRiskScore = profile.riskScore;
        
        // Increase risk score based on incident
        uint256 scoreIncrease = uint256(severity) * 50;
        profile.riskScore = profile.riskScore + scoreIncrease;
        
        if (profile.riskScore > 1000) {
            profile.riskScore = 1000;
        }

        // Update risk level
        if (profile.riskScore >= 800) {
            profile.riskLevel = RiskLevel.EXTREME;
        } else if (profile.riskScore >= 600) {
            profile.riskLevel = RiskLevel.CRITICAL;
        } else if (profile.riskScore >= 400) {
            profile.riskLevel = RiskLevel.HIGH;
        } else if (profile.riskScore >= 200) {
            profile.riskLevel = RiskLevel.MEDIUM;
        } else {
            profile.riskLevel = RiskLevel.LOW;
        }

        profile.lastAssessment = block.timestamp;
        profile.incidentCount++;

        emit RiskAssessmentUpdated(
            entity,
            oldRiskScore,
            profile.riskScore,
            profile.riskLevel,
            block.timestamp
        );
    }

    /**
     * @dev Execute automatic response based on incident
     * @param incidentId Incident ID
     * @param targetEntity Target entity
     * @param incidentType Type of incident
     * @param severity Severity level
     */
    function _executeAutoResponse(
        bytes32 incidentId,
        address targetEntity,
        IncidentType incidentType,
        IncidentSeverity severity
    ) internal {
        ResponseType responseType;
        uint256 duration = 0;

        if (severity == IncidentSeverity.CRITICAL) {
            responseType = ResponseType.EMERGENCY_PAUSE;
        } else if (severity == IncidentSeverity.HIGH) {
            responseType = ResponseType.TEMPORARY_SUSPEND;
            duration = 24 hours;
        } else {
            responseType = ResponseType.RATE_LIMIT;
            duration = 1 hours;
        }

        bytes32 actionId = keccak256(abi.encodePacked(
            targetEntity,
            responseType,
            block.timestamp,
            "AUTO"
        ));

        responseActions[actionId] = ResponseAction({
            actionId: actionId,
            responseType: responseType,
            targetEntity: targetEntity,
            executionTime: block.timestamp,
            duration: duration,
            executed: false,
            reverted: false,
            reason: "Automatic response to security incident"
        });

        securityIncidents[incidentId].responseActionId = actionId;
        _executeResponseAction(actionId);
    }

    /**
     * @dev Execute response action
     * @param actionId Action ID
     */
    function _executeResponseAction(bytes32 actionId) internal {
        ResponseAction storage action = responseActions[actionId];
        require(!action.executed, "Action already executed");

        if (action.responseType == ResponseType.TEMPORARY_SUSPEND) {
            suspendedUntil[action.targetEntity] = block.timestamp + action.duration;
        } else if (action.responseType == ResponseType.PERMANENT_BAN) {
            riskProfiles[action.targetEntity].isBlacklisted = true;
        } else if (action.responseType == ResponseType.EMERGENCY_PAUSE) {
            _pause();
        }

        action.executed = true;
    }

    /**
     * @dev Check threat detection rules
     * @param user User address
     * @param amount Transaction amount
     */
    function _checkThreatDetectionRules(address user, uint256 amount) internal {
        uint256 today = block.timestamp / 1 days;
        uint256 dailyCount = dailyTransactionCounts[user][today];

        // Check transaction volume rule
        if (dailyCount > 50) {
            emit ThreatDetected(user, ThreatType.TRANSACTION_VOLUME, 50, dailyCount, block.timestamp);
        }

        // Check failed attempts rule
        if (failedAttemptCounts[user] > 5) {
            emit ThreatDetected(user, ThreatType.FAILED_ATTEMPTS, 5, failedAttemptCounts[user], block.timestamp);
        }
    }

    /**
     * @dev Assess risk for an entity
     * @param entity Entity address
     */
    function _assessRisk(address entity) internal {
        // Implement risk assessment logic
        uint256 today = block.timestamp / 1 days;
        uint256 dailyTxCount = dailyTransactionCounts[entity][today];
        uint256 failedAttempts = failedAttemptCounts[entity];

        uint256 riskScore = (dailyTxCount * 2) + (failedAttempts * 10);
        
        RiskProfile storage profile = riskProfiles[entity];
        profile.riskScore = riskScore > 1000 ? 1000 : riskScore;
        profile.lastAssessment = block.timestamp;
    }

    /**
     * @dev Initialize default threat detection rules
     */
    function _initializeDefaultRules() internal {
        // High transaction volume rule
        bytes32 ruleId1 = keccak256("HIGH_TX_VOLUME");
        threatDetectionRules[ruleId1] = ThreatDetectionRule({
            ruleId: ruleId1,
            name: "High Transaction Volume",
            threatType: ThreatType.TRANSACTION_VOLUME,
            threshold: 100,
            timeWindow: 1 days,
            active: true,
            autoResponse: ResponseType.RATE_LIMIT
        });

        // Multiple failed attempts rule
        bytes32 ruleId2 = keccak256("FAILED_ATTEMPTS");
        threatDetectionRules[ruleId2] = ThreatDetectionRule({
            ruleId: ruleId2,
            name: "Multiple Failed Attempts",
            threatType: ThreatType.FAILED_ATTEMPTS,
            threshold: 10,
            timeWindow: 1 hours,
            active: true,
            autoResponse: ResponseType.TEMPORARY_SUSPEND
        });
    }
}