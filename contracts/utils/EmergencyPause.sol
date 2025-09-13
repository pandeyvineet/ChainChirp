// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/Pausable.sol";

/**
 * @title EmergencyPause
 * @dev Enhanced emergency pause functionality with granular controls
 */
contract EmergencyPause is AccessControl, Pausable {
    bytes32 public constant EMERGENCY_PAUSER_ROLE = keccak256("EMERGENCY_PAUSER_ROLE");
    bytes32 public constant GUARDIAN_ROLE = keccak256("GUARDIAN_ROLE");
    
    // Granular pause states
    mapping(bytes32 => bool) private _functionPaused;
    mapping(bytes32 => uint256) private _pauseTimestamp;
    mapping(bytes32 => string) private _pauseReason;
    
    // Emergency contacts and procedures
    address[] public emergencyContacts;
    string public emergencyProcedureURI;
    uint256 public maxPauseDuration = 7 days;
    
    // Circuit breaker thresholds
    mapping(bytes32 => uint256) private _circuitBreakerThresholds;
    mapping(bytes32 => uint256) private _circuitBreakerCounters;
    mapping(bytes32 => uint256) private _circuitBreakerResetTime;
    
    // Events
    event EmergencyPauseTriggered(address indexed pauser, string reason, uint256 timestamp);
    event EmergencyUnpause(address indexed unpauser, uint256 timestamp);
    event FunctionPaused(bytes32 indexed functionSig, address indexed pauser, string reason);
    event FunctionUnpaused(bytes32 indexed functionSig, address indexed unpauser);
    event CircuitBreakerTriggered(bytes32 indexed functionSig, uint256 threshold, uint256 count);
    event EmergencyContactAdded(address indexed contact);
    event EmergencyContactRemoved(address indexed contact);
    event SecurityIncident(address indexed reporter, string incidentType, string description);
    
    // Errors
    error FunctionPausedError(bytes32 functionSig, string reason);
    error UnauthorizedEmergencyAction(address caller);
    error PauseDurationExceeded(uint256 duration, uint256 maxDuration);
    error CircuitBreakerActive(bytes32 functionSig, uint256 resetTime);
    error InvalidEmergencyContact(address contact);

    modifier whenFunctionNotPaused(bytes32 functionSig) {
        if (_functionPaused[functionSig]) {
            revert FunctionPausedError(functionSig, _pauseReason[functionSig]);
        }
        _;
    }

    modifier onlyEmergencyPauser() {
        if (!hasRole(EMERGENCY_PAUSER_ROLE, msg.sender) && !hasRole(DEFAULT_ADMIN_ROLE, msg.sender)) {
            revert UnauthorizedEmergencyAction(msg.sender);
        }
        _;
    }

    modifier onlyGuardian() {
        if (!hasRole(GUARDIAN_ROLE, msg.sender) && !hasRole(DEFAULT_ADMIN_ROLE, msg.sender)) {
            revert UnauthorizedEmergencyAction(msg.sender);
        }
        _;
    }

    modifier circuitBreakerCheck(bytes32 functionSig) {
        _checkCircuitBreaker(functionSig);
        _;
        _incrementCircuitBreakerCounter(functionSig);
    }

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(EMERGENCY_PAUSER_ROLE, msg.sender);
        _grantRole(GUARDIAN_ROLE, msg.sender);
        
        // Set default circuit breaker thresholds
        _setCircuitBreakerThreshold("BRIDGE_OPERATION", 10, 1 hours);
        _setCircuitBreakerThreshold("LARGE_TRANSFER", 5, 1 hours);
        _setCircuitBreakerThreshold("ADMIN_OPERATION", 3, 1 hours);
    }

    /**
     * @dev Emergency pause all contract functions
     */
    function emergencyPause(string memory reason) external onlyEmergencyPauser {
        _pause();
        emit EmergencyPauseTriggered(msg.sender, reason, block.timestamp);
        
        // Notify emergency contacts
        _notifyEmergencyContacts("EMERGENCY_PAUSE", reason);
    }

    /**
     * @dev Emergency unpause all contract functions
     */
    function emergencyUnpause() external onlyGuardian {
        _unpause();
        emit EmergencyUnpause(msg.sender, block.timestamp);
    }

    /**
     * @dev Pause a specific function
     */
    function pauseFunction(bytes32 functionSig, string memory reason) external onlyEmergencyPauser {
        _functionPaused[functionSig] = true;
        _pauseTimestamp[functionSig] = block.timestamp;
        _pauseReason[functionSig] = reason;
        
        emit FunctionPaused(functionSig, msg.sender, reason);
    }

    /**
     * @dev Unpause a specific function
     */
    function unpauseFunction(bytes32 functionSig) external onlyGuardian {
        _functionPaused[functionSig] = false;
        delete _pauseTimestamp[functionSig];
        delete _pauseReason[functionSig];
        
        emit FunctionUnpaused(functionSig, msg.sender);
    }

    /**
     * @dev Auto-unpause functions that have exceeded max duration
     */
    function autoUnpauseFunctions(bytes32[] calldata functionSigs) external {
        for (uint256 i = 0; i < functionSigs.length; i++) {
            bytes32 functionSig = functionSigs[i];
            if (_functionPaused[functionSig] && 
                block.timestamp > _pauseTimestamp[functionSig] + maxPauseDuration) {
                
                _functionPaused[functionSig] = false;
                delete _pauseTimestamp[functionSig];
                delete _pauseReason[functionSig];
                
                emit FunctionUnpaused(functionSig, address(this));
            }
        }
    }

    /**
     * @dev Set circuit breaker threshold for a function
     */
    function _setCircuitBreakerThreshold(
        string memory functionName, 
        uint256 threshold, 
        uint256 resetDuration
    ) internal {
        bytes32 functionSig = keccak256(abi.encodePacked(functionName));
        _circuitBreakerThresholds[functionSig] = threshold;
        _circuitBreakerResetTime[functionSig] = resetDuration;
    }

    /**
     * @dev Check circuit breaker status
     */
    function _checkCircuitBreaker(bytes32 functionSig) internal view {
        uint256 threshold = _circuitBreakerThresholds[functionSig];
        if (threshold == 0) return; // No circuit breaker set
        
        uint256 counter = _circuitBreakerCounters[functionSig];
        uint256 resetTime = _circuitBreakerResetTime[functionSig];
        
        if (counter >= threshold) {
            revert CircuitBreakerActive(functionSig, block.timestamp + resetTime);
        }
    }

    /**
     * @dev Increment circuit breaker counter
     */
    function _incrementCircuitBreakerCounter(bytes32 functionSig) internal {
        uint256 threshold = _circuitBreakerThresholds[functionSig];
        if (threshold == 0) return;
        
        _circuitBreakerCounters[functionSig]++;
        
        if (_circuitBreakerCounters[functionSig] >= threshold) {
            emit CircuitBreakerTriggered(functionSig, threshold, _circuitBreakerCounters[functionSig]);
            
            // Auto-pause the function
            _functionPaused[functionSig] = true;
            _pauseTimestamp[functionSig] = block.timestamp;
            _pauseReason[functionSig] = "Circuit breaker triggered";
            
            emit FunctionPaused(functionSig, address(this), "Circuit breaker triggered");
        }
    }

    /**
     * @dev Reset circuit breaker counter
     */
    function resetCircuitBreaker(bytes32 functionSig) external onlyGuardian {
        _circuitBreakerCounters[functionSig] = 0;
    }

    /**
     * @dev Add emergency contact
     */
    function addEmergencyContact(address contact) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (contact == address(0)) revert InvalidEmergencyContact(contact);
        
        emergencyContacts.push(contact);
        emit EmergencyContactAdded(contact);
    }

    /**
     * @dev Remove emergency contact
     */
    function removeEmergencyContact(address contact) external onlyRole(DEFAULT_ADMIN_ROLE) {
        for (uint256 i = 0; i < emergencyContacts.length; i++) {
            if (emergencyContacts[i] == contact) {
                emergencyContacts[i] = emergencyContacts[emergencyContacts.length - 1];
                emergencyContacts.pop();
                emit EmergencyContactRemoved(contact);
                break;
            }
        }
    }

    /**
     * @dev Set emergency procedure URI
     */
    function setEmergencyProcedureURI(string memory uri) external onlyRole(DEFAULT_ADMIN_ROLE) {
        emergencyProcedureURI = uri;
    }

    /**
     * @dev Set maximum pause duration
     */
    function setMaxPauseDuration(uint256 duration) external onlyRole(DEFAULT_ADMIN_ROLE) {
        maxPauseDuration = duration;
    }

    /**
     * @dev Report security incident
     */
    function reportSecurityIncident(
        string memory incidentType, 
        string memory description
    ) external {
        emit SecurityIncident(msg.sender, incidentType, description);
        
        // Auto-trigger emergency pause for critical incidents
        if (keccak256(abi.encodePacked(incidentType)) == keccak256(abi.encodePacked("CRITICAL"))) {
            if (hasRole(EMERGENCY_PAUSER_ROLE, msg.sender) || hasRole(DEFAULT_ADMIN_ROLE, msg.sender)) {
                _pause();
                emit EmergencyPauseTriggered(msg.sender, string(abi.encodePacked("Security incident: ", description)), block.timestamp);
            }
        }
    }

    /**
     * @dev Notify emergency contacts (internal function)
     */
    function _notifyEmergencyContacts(string memory eventType, string memory details) internal {
        // This would typically integrate with an oracle or off-chain service
        // For now, we emit an event that can be monitored
        for (uint256 i = 0; i < emergencyContacts.length; i++) {
            // In a real implementation, this might call an external notification service
            // or use an oracle to send notifications
        }
    }

    /**
     * @dev Check if a function is paused
     */
    function isFunctionPaused(bytes32 functionSig) external view returns (bool) {
        return _functionPaused[functionSig];
    }

    /**
     * @dev Get pause information for a function
     */
    function getPauseInfo(bytes32 functionSig) external view returns (
        bool isPaused,
        uint256 pauseTimestamp,
        string memory reason
    ) {
        return (
            _functionPaused[functionSig],
            _pauseTimestamp[functionSig],
            _pauseReason[functionSig]
        );
    }

    /**
     * @dev Get circuit breaker status
     */
    function getCircuitBreakerStatus(bytes32 functionSig) external view returns (
        uint256 threshold,
        uint256 currentCount,
        uint256 resetDuration,
        bool isTriggered
    ) {
        threshold = _circuitBreakerThresholds[functionSig];
        currentCount = _circuitBreakerCounters[functionSig];
        resetDuration = _circuitBreakerResetTime[functionSig];
        isTriggered = currentCount >= threshold;
    }

    /**
     * @dev Get all emergency contacts
     */
    function getEmergencyContacts() external view returns (address[] memory) {
        return emergencyContacts;
    }

    /**
     * @dev Health check function
     */
    function healthCheck() external view returns (
        bool contractPaused,
        uint256 pausedFunctionsCount,
        uint256 activeCircuitBreakers,
        uint256 emergencyContactsCount
    ) {
        contractPaused = paused();
        // Note: In a real implementation, you'd need to track paused functions count
        pausedFunctionsCount = 0; // Simplified for this example
        activeCircuitBreakers = 0; // Simplified for this example
        emergencyContactsCount = emergencyContacts.length;
    }
}