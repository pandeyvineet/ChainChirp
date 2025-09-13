// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "../utils/SecurityUtils.sol";
import "../utils/RateLimiter.sol";
import "../utils/EmergencyPause.sol";
import "../utils/SecurityMonitor.sol";

/**
 * @title BaseContract
 * @dev Enhanced base contract with comprehensive security features and access control
 */
abstract contract BaseContract is AccessControl, Pausable, ReentrancyGuard, RateLimiter, EmergencyPause {
    using SecurityUtils for string;
    using SecurityUtils for address;
    using SecurityUtils for uint256;
    
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    bytes32 public constant OPERATOR_ROLE = keccak256("OPERATOR_ROLE");
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");
    bytes32 public constant SECURITY_ROLE = keccak256("SECURITY_ROLE");
    
    // Security monitoring
    SecurityMonitor public securityMonitor;
    
    // Enhanced security tracking
    mapping(address => uint256) private _lastActionTimestamp;
    mapping(bytes4 => bool) private _criticalFunctions;
    mapping(address => bool) private _trustedContracts;
    
    // Function pause tracking (from EmergencyPause)
    mapping(bytes32 => bool) private _functionPaused;
    mapping(bytes32 => string) private _pauseReason;
    




    // Enhanced security modifiers
    modifier onlyAdmin() {
        if (!hasRole(ADMIN_ROLE, msg.sender)) {
            _logSecurityEvent(
                SecurityMonitor.SecurityEventType.UNAUTHORIZED_ACCESS,
                SecurityMonitor.SeverityLevel.HIGH,
                msg.sender,
                address(this),
                "Unauthorized admin access attempt"
            );
            revert("BaseContract: caller is not an admin");
        }
        _;
    }

    modifier onlyOperator() {
        if (!hasRole(OPERATOR_ROLE, msg.sender)) {
            _logSecurityEvent(
                SecurityMonitor.SecurityEventType.UNAUTHORIZED_ACCESS,
                SecurityMonitor.SeverityLevel.MEDIUM,
                msg.sender,
                address(this),
                "Unauthorized operator access attempt"
            );
            revert("BaseContract: caller is not an operator");
        }
        _;
    }

    modifier onlyMinter() {
        if (!hasRole(MINTER_ROLE, msg.sender)) {
            _logSecurityEvent(
                SecurityMonitor.SecurityEventType.UNAUTHORIZED_ACCESS,
                SecurityMonitor.SeverityLevel.HIGH,
                msg.sender,
                address(this),
                "Unauthorized minter access attempt"
            );
            revert("BaseContract: caller is not a minter");
        }
        _;
    }

    modifier onlyPauser() {
        if (!hasRole(PAUSER_ROLE, msg.sender)) {
            _logSecurityEvent(
                SecurityMonitor.SecurityEventType.UNAUTHORIZED_ACCESS,
                SecurityMonitor.SeverityLevel.HIGH,
                msg.sender,
                address(this),
                "Unauthorized pauser access attempt"
            );
            revert("BaseContract: caller is not a pauser");
        }
        _;
    }

    modifier secureFunction(bytes32 functionSig) {
        // Check if function is paused
        if (_functionPaused[functionSig]) {
            revert FunctionPausedError(functionSig, _pauseReason[functionSig]);
        }
        
        // Rate limiting and anti-spam
        _;
        
        // Log the action
        _logSecurityEvent(
            SecurityMonitor.SecurityEventType.SMART_CONTRACT_INTERACTION,
            SecurityMonitor.SeverityLevel.LOW,
            msg.sender,
            address(this),
            "Function called"
        );
        
        _lastActionTimestamp[msg.sender] = block.timestamp;
    }

    modifier validateInput(string memory input, uint256 maxLength) {
        SecurityUtils.validateStringLength(input, maxLength);
        _;
    }

    modifier validateAddress(address addr) {
        SecurityUtils.validateAddress(addr);
        _;
    }

    modifier validateAmount(uint256 amount, uint256 min, uint256 max) {
        SecurityUtils.validateAmount(amount, min, max);
        _;
    }

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ADMIN_ROLE, msg.sender);
        _grantRole(OPERATOR_ROLE, msg.sender);
        _grantRole(MINTER_ROLE, msg.sender);
        _grantRole(PAUSER_ROLE, msg.sender);
        _grantRole(SECURITY_ROLE, msg.sender);
        
        // Deploy security monitor
        securityMonitor = new SecurityMonitor();
        
        // Mark critical functions
        _criticalFunctions[bytes4(keccak256("grantRole(bytes32,address)"))] = true;
        _criticalFunctions[bytes4(keccak256("revokeRole(bytes32,address)"))] = true;
        _criticalFunctions[bytes4(keccak256("pause()"))] = true;
        _criticalFunctions[bytes4(keccak256("unpause()"))] = true;
    }

    /**
     * @dev Pause the contract
     */
    function pause() public virtual onlyPauser {
        _pause();
    }

    /**
     * @dev Unpause the contract
     */
    function unpause() public virtual onlyPauser {
        _unpause();
    }

    /**
     * @dev Grant a role to an account with enhanced security logging
     */
    function grantRole(bytes32 role, address account) 
        public 
        override 
        onlyAdmin 
        validateAddress(account)
        secureFunction(keccak256("grantRole"))
    {
        _grantRole(role, account);
        
        _logSecurityEvent(
            SecurityMonitor.SecurityEventType.ADMIN_ACTION,
            SecurityMonitor.SeverityLevel.HIGH,
            msg.sender,
            account,
            "Role granted"
        );
    }

    /**
     * @dev Revoke a role from an account with enhanced security logging
     */
    function revokeRole(bytes32 role, address account) 
        public 
        override 
        onlyAdmin 
        validateAddress(account)
        secureFunction(keccak256("revokeRole"))
    {
        _revokeRole(role, account);
        
        _logSecurityEvent(
            SecurityMonitor.SecurityEventType.ADMIN_ACTION,
            SecurityMonitor.SeverityLevel.HIGH,
            msg.sender,
            account,
            "Role revoked"
        );
    }

    /**
     * @dev Check if an account has a specific role
     */
    function hasRole(bytes32 role, address account) public view override returns (bool) {
        return super.hasRole(role, account);
    }

    /**
     * @dev Set security monitor address (admin only)
     */
    function setSecurityMonitor(address _securityMonitor) external onlyAdmin validateAddress(_securityMonitor) {
        securityMonitor = SecurityMonitor(_securityMonitor);
        
        _logSecurityEvent(
            SecurityMonitor.SecurityEventType.ADMIN_ACTION,
            SecurityMonitor.SeverityLevel.HIGH,
            msg.sender,
            _securityMonitor,
            "Security monitor updated"
        );
    }

    /**
     * @dev Add trusted contract
     */
    function addTrustedContract(address contractAddr) external onlyAdmin validateAddress(contractAddr) {
        _trustedContracts[contractAddr] = true;
        
        _logSecurityEvent(
            SecurityMonitor.SecurityEventType.ADMIN_ACTION,
            SecurityMonitor.SeverityLevel.MEDIUM,
            msg.sender,
            contractAddr,
            "Contract added to trusted list"
        );
    }

    /**
     * @dev Remove trusted contract
     */
    function removeTrustedContract(address contractAddr) external onlyAdmin validateAddress(contractAddr) {
        _trustedContracts[contractAddr] = false;
        
        _logSecurityEvent(
            SecurityMonitor.SecurityEventType.ADMIN_ACTION,
            SecurityMonitor.SeverityLevel.MEDIUM,
            msg.sender,
            contractAddr,
            "Contract removed from trusted list"
        );
    }

    /**
     * @dev Check if contract is trusted
     */
    function isTrustedContract(address contractAddr) external view returns (bool) {
        return _trustedContracts[contractAddr];
    }

    /**
     * @dev Log security event (internal)
     */
    function _logSecurityEvent(
        SecurityMonitor.SecurityEventType eventType,
        SecurityMonitor.SeverityLevel severity,
        address actor,
        address target,
        string memory description
    ) internal {
        if (address(securityMonitor) != address(0)) {
            try securityMonitor.logSecurityEvent(
                eventType,
                severity,
                actor,
                target,
                description,
                ""
            ) {} catch {
                // Fail silently to prevent blocking main functionality
            }
        }
    }

    /**
     * @dev Emergency function to disable security monitoring
     */
    function disableSecurityMonitoring() external onlyRole(DEFAULT_ADMIN_ROLE) {
        securityMonitor = SecurityMonitor(address(0));
    }

    /**
     * @dev Get last action timestamp for user
     */
    function getLastActionTimestamp(address user) external view returns (uint256) {
        return _lastActionTimestamp[user];
    }

    /**
     * @dev Check if function is marked as critical
     */
    function isCriticalFunction(bytes4 functionSig) external view returns (bool) {
        return _criticalFunctions[functionSig];
    }
}