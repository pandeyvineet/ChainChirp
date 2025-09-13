// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title SecurityAuditFramework
 * @dev Comprehensive security audit framework and vulnerability scanning system
 * Implements automated security checks, audit trails, and vulnerability reporting
 */
contract SecurityAuditFramework is AccessControl, ReentrancyGuard {
    bytes32 public constant AUDITOR_ROLE = keccak256("AUDITOR_ROLE");
    bytes32 public constant SECURITY_ADMIN_ROLE = keccak256("SECURITY_ADMIN_ROLE");
    bytes32 public constant SCANNER_ROLE = keccak256("SCANNER_ROLE");

    struct SecurityAudit {
        bytes32 auditId;
        address contractAddress;
        address auditor;
        uint256 startTime;
        uint256 endTime;
        AuditStatus status;
        uint256 vulnerabilityCount;
        uint256 criticalIssues;
        uint256 highIssues;
        uint256 mediumIssues;
        uint256 lowIssues;
        string reportHash; // IPFS hash of detailed report
        bool approved;
    }

    struct Vulnerability {
        bytes32 vulnerabilityId;
        address contractAddress;
        VulnerabilityType vulnType;
        Severity severity;
        string description;
        string location; // Function or line reference
        uint256 discoveredAt;
        bool isFixed;
        uint256 fixedAt;
        address discoveredBy;
        string proofOfConcept;
    }

    struct SecurityCheck {
        bytes32 checkId;
        string name;
        CheckType checkType;
        bool automated;
        uint256 lastRun;
        CheckStatus status;
        string[] targetContracts;
        uint256 issuesFound;
    }

    struct AuditReport {
        bytes32 reportId;
        bytes32 auditId;
        string title;
        string summary;
        string recommendations;
        uint256 createdAt;
        address createdBy;
        bool published;
    }

    enum AuditStatus {
        PENDING,
        IN_PROGRESS,
        COMPLETED,
        FAILED,
        CANCELLED
    }

    enum VulnerabilityType {
        REENTRANCY,
        INTEGER_OVERFLOW,
        ACCESS_CONTROL,
        FRONT_RUNNING,
        TIMESTAMP_DEPENDENCE,
        UNCHECKED_CALL,
        DENIAL_OF_SERVICE,
        LOGIC_ERROR,
        CENTRALIZATION_RISK,
        ORACLE_MANIPULATION
    }

    enum Severity {
        INFO,
        LOW,
        MEDIUM,
        HIGH,
        CRITICAL
    }

    enum CheckType {
        STATIC_ANALYSIS,
        DYNAMIC_ANALYSIS,
        FORMAL_VERIFICATION,
        MANUAL_REVIEW,
        PENETRATION_TEST
    }

    enum CheckStatus {
        SCHEDULED,
        RUNNING,
        COMPLETED,
        FAILED
    }

    mapping(bytes32 => SecurityAudit) public securityAudits;
    mapping(bytes32 => Vulnerability) public vulnerabilities;
    mapping(bytes32 => SecurityCheck) public securityChecks;
    mapping(bytes32 => AuditReport) public auditReports;
    mapping(address => bytes32[]) public contractAudits;
    mapping(address => bytes32[]) public contractVulnerabilities;
    mapping(address => uint256) public contractRiskScores;

    // Automated scanning configuration
    mapping(CheckType => bool) public automatedChecksEnabled;
    mapping(VulnerabilityType => uint256) public severityWeights;
    uint256 public scanningInterval = 24 hours;
    uint256 public lastGlobalScan;

    event SecurityAuditStarted(
        bytes32 indexed auditId,
        address indexed contractAddress,
        address indexed auditor,
        uint256 timestamp
    );

    event VulnerabilityDiscovered(
        bytes32 indexed vulnerabilityId,
        address indexed contractAddress,
        VulnerabilityType vulnType,
        Severity severity,
        address discoveredBy,
        uint256 timestamp
    );

    event VulnerabilityFixed(
        bytes32 indexed vulnerabilityId,
        address indexed contractAddress,
        uint256 timestamp
    );

    event SecurityCheckCompleted(
        bytes32 indexed checkId,
        CheckType checkType,
        uint256 issuesFound,
        uint256 timestamp
    );

    event AuditReportPublished(
        bytes32 indexed reportId,
        bytes32 indexed auditId,
        address indexed auditor,
        uint256 timestamp
    );

    event RiskScoreUpdated(
        address indexed contractAddress,
        uint256 oldScore,
        uint256 newScore,
        uint256 timestamp
    );

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(SECURITY_ADMIN_ROLE, msg.sender);
        _grantRole(AUDITOR_ROLE, msg.sender);
        _grantRole(SCANNER_ROLE, msg.sender);

        // Initialize severity weights
        severityWeights[VulnerabilityType.REENTRANCY] = 100;
        severityWeights[VulnerabilityType.INTEGER_OVERFLOW] = 90;
        severityWeights[VulnerabilityType.ACCESS_CONTROL] = 95;
        severityWeights[VulnerabilityType.FRONT_RUNNING] = 70;
        severityWeights[VulnerabilityType.TIMESTAMP_DEPENDENCE] = 60;
        severityWeights[VulnerabilityType.UNCHECKED_CALL] = 80;
        severityWeights[VulnerabilityType.DENIAL_OF_SERVICE] = 85;
        severityWeights[VulnerabilityType.LOGIC_ERROR] = 75;
        severityWeights[VulnerabilityType.CENTRALIZATION_RISK] = 65;
        severityWeights[VulnerabilityType.ORACLE_MANIPULATION] = 90;

        // Enable automated checks
        automatedChecksEnabled[CheckType.STATIC_ANALYSIS] = true;
        automatedChecksEnabled[CheckType.DYNAMIC_ANALYSIS] = true;
    }

    /**
     * @dev Start a security audit for a contract
     * @param contractAddress Address of contract to audit
     * @param auditor Address of the auditor
     */
    function startSecurityAudit(
        address contractAddress,
        address auditor
    ) external onlyRole(SECURITY_ADMIN_ROLE) returns (bytes32) {
        bytes32 auditId = keccak256(abi.encodePacked(
            contractAddress,
            auditor,
            block.timestamp
        ));

        securityAudits[auditId] = SecurityAudit({
            auditId: auditId,
            contractAddress: contractAddress,
            auditor: auditor,
            startTime: block.timestamp,
            endTime: 0,
            status: AuditStatus.IN_PROGRESS,
            vulnerabilityCount: 0,
            criticalIssues: 0,
            highIssues: 0,
            mediumIssues: 0,
            lowIssues: 0,
            reportHash: "",
            approved: false
        });

        contractAudits[contractAddress].push(auditId);

        emit SecurityAuditStarted(auditId, contractAddress, auditor, block.timestamp);
        return auditId;
    }

    /**
     * @dev Report a discovered vulnerability
     * @param contractAddress Address of vulnerable contract
     * @param vulnType Type of vulnerability
     * @param severity Severity level
     * @param description Description of the vulnerability
     * @param location Location in code
     * @param proofOfConcept Proof of concept or exploit details
     */
    function reportVulnerability(
        address contractAddress,
        VulnerabilityType vulnType,
        Severity severity,
        string calldata description,
        string calldata location,
        string calldata proofOfConcept
    ) external onlyRole(AUDITOR_ROLE) returns (bytes32) {
        bytes32 vulnerabilityId = keccak256(abi.encodePacked(
            contractAddress,
            vulnType,
            description,
            block.timestamp
        ));

        vulnerabilities[vulnerabilityId] = Vulnerability({
            vulnerabilityId: vulnerabilityId,
            contractAddress: contractAddress,
            vulnType: vulnType,
            severity: severity,
            description: description,
            location: location,
            discoveredAt: block.timestamp,
            isFixed: false,
            fixedAt: 0,
            discoveredBy: msg.sender,
            proofOfConcept: proofOfConcept
        });

        contractVulnerabilities[contractAddress].push(vulnerabilityId);

        // Update contract risk score
        _updateContractRiskScore(contractAddress, vulnType, severity, false);

        emit VulnerabilityDiscovered(
            vulnerabilityId,
            contractAddress,
            vulnType,
            severity,
            msg.sender,
            block.timestamp
        );

        return vulnerabilityId;
    }

    /**
     * @dev Mark vulnerability as fixed
     * @param vulnerabilityId ID of the vulnerability
     */
    function markVulnerabilityFixed(
        bytes32 vulnerabilityId
    ) external onlyRole(AUDITOR_ROLE) {
        Vulnerability storage vuln = vulnerabilities[vulnerabilityId];
        require(vuln.discoveredAt != 0, "Vulnerability does not exist");
        require(!vuln.isFixed, "Vulnerability already marked as fixed");

        vuln.isFixed = true;
        vuln.fixedAt = block.timestamp;

        // Update contract risk score (reduce risk)
        _updateContractRiskScore(
            vuln.contractAddress,
            vuln.vulnType,
            vuln.severity,
            true
        );

        emit VulnerabilityFixed(vulnerabilityId, vuln.contractAddress, block.timestamp);
    }

    /**
     * @dev Run automated security check
     * @param contractAddress Address of contract to check
     * @param checkType Type of security check
     */
    function runSecurityCheck(
        address contractAddress,
        CheckType checkType
    ) external onlyRole(SCANNER_ROLE) returns (bytes32) {
        bytes32 checkId = keccak256(abi.encodePacked(
            contractAddress,
            checkType,
            block.timestamp
        ));

        securityChecks[checkId] = SecurityCheck({
            checkId: checkId,
            name: _getCheckName(checkType),
            checkType: checkType,
            automated: true,
            lastRun: block.timestamp,
            status: CheckStatus.RUNNING,
            targetContracts: new string[](1),
            issuesFound: 0
        });

        // Simulate running the check (in production, integrate with actual tools)
        uint256 issuesFound = _simulateSecurityCheck(contractAddress, checkType);
        
        securityChecks[checkId].status = CheckStatus.COMPLETED;
        securityChecks[checkId].issuesFound = issuesFound;

        emit SecurityCheckCompleted(checkId, checkType, issuesFound, block.timestamp);
        return checkId;
    }

    /**
     * @dev Complete security audit
     * @param auditId ID of the audit
     * @param reportHash IPFS hash of the audit report
     */
    function completeSecurityAudit(
        bytes32 auditId,
        string calldata reportHash
    ) external onlyRole(AUDITOR_ROLE) {
        SecurityAudit storage audit = securityAudits[auditId];
        require(audit.startTime != 0, "Audit does not exist");
        require(audit.status == AuditStatus.IN_PROGRESS, "Audit not in progress");

        audit.endTime = block.timestamp;
        audit.status = AuditStatus.COMPLETED;
        audit.reportHash = reportHash;

        // Count vulnerabilities for this audit
        _countAuditVulnerabilities(auditId);
    }

    /**
     * @dev Publish audit report
     * @param auditId ID of the audit
     * @param title Report title
     * @param summary Executive summary
     * @param recommendations Security recommendations
     */
    function publishAuditReport(
        bytes32 auditId,
        string calldata title,
        string calldata summary,
        string calldata recommendations
    ) external onlyRole(AUDITOR_ROLE) returns (bytes32) {
        require(securityAudits[auditId].status == AuditStatus.COMPLETED, "Audit not completed");

        bytes32 reportId = keccak256(abi.encodePacked(
            auditId,
            title,
            block.timestamp
        ));

        auditReports[reportId] = AuditReport({
            reportId: reportId,
            auditId: auditId,
            title: title,
            summary: summary,
            recommendations: recommendations,
            createdAt: block.timestamp,
            createdBy: msg.sender,
            published: true
        });

        emit AuditReportPublished(reportId, auditId, msg.sender, block.timestamp);
        return reportId;
    }

    /**
     * @dev Run global security scan
     */
    function runGlobalSecurityScan() external onlyRole(SCANNER_ROLE) {
        require(
            block.timestamp >= lastGlobalScan + scanningInterval,
            "Scan interval not reached"
        );

        lastGlobalScan = block.timestamp;

        // In production, this would trigger comprehensive scans across all contracts
        // For now, we simulate the process
    }

    /**
     * @dev Get contract risk score
     * @param contractAddress Address of the contract
     */
    function getContractRiskScore(address contractAddress) external view returns (uint256) {
        return contractRiskScores[contractAddress];
    }

    /**
     * @dev Get vulnerabilities for a contract
     * @param contractAddress Address of the contract
     */
    function getContractVulnerabilities(
        address contractAddress
    ) external view returns (bytes32[] memory) {
        return contractVulnerabilities[contractAddress];
    }

    /**
     * @dev Get audit history for a contract
     * @param contractAddress Address of the contract
     */
    function getContractAudits(
        address contractAddress
    ) external view returns (bytes32[] memory) {
        return contractAudits[contractAddress];
    }

    /**
     * @dev Check if contract is safe to interact with
     * @param contractAddress Address of the contract
     */
    function isContractSafe(address contractAddress) external view returns (bool) {
        uint256 riskScore = contractRiskScores[contractAddress];
        
        // Consider contract safe if risk score is below threshold
        return riskScore < 500; // Threshold can be adjusted
    }

    /**
     * @dev Internal function to update contract risk score
     * @param contractAddress Address of the contract
     * @param vulnType Type of vulnerability
     * @param severity Severity level
     * @param isFixed Whether the vulnerability is being fixed
     */
    function _updateContractRiskScore(
        address contractAddress,
        VulnerabilityType vulnType,
        Severity severity,
        bool isFixed
    ) internal {
        uint256 oldScore = contractRiskScores[contractAddress];
        uint256 weight = severityWeights[vulnType];
        uint256 severityMultiplier = uint256(severity) + 1;
        uint256 scoreChange = weight * severityMultiplier;

        uint256 newScore;
        if (isFixed) {
            newScore = oldScore > scoreChange ? oldScore - scoreChange : 0;
        } else {
            newScore = oldScore + scoreChange;
            if (newScore > 1000) newScore = 1000; // Cap at 1000
        }

        contractRiskScores[contractAddress] = newScore;

        emit RiskScoreUpdated(contractAddress, oldScore, newScore, block.timestamp);
    }

    /**
     * @dev Internal function to simulate security check
     * @param contractAddress Address of the contract
     * @param checkType Type of check
     */
    function _simulateSecurityCheck(
        address contractAddress,
        CheckType checkType
    ) internal pure returns (uint256) {
        // Simulate finding issues based on contract address and check type
        uint256 addressNum = uint256(uint160(contractAddress));
        uint256 checkNum = uint256(checkType);
        
        return (addressNum + checkNum) % 5; // Return 0-4 issues found
    }

    /**
     * @dev Internal function to get check name
     * @param checkType Type of check
     */
    function _getCheckName(CheckType checkType) internal pure returns (string memory) {
        if (checkType == CheckType.STATIC_ANALYSIS) return "Static Analysis";
        if (checkType == CheckType.DYNAMIC_ANALYSIS) return "Dynamic Analysis";
        if (checkType == CheckType.FORMAL_VERIFICATION) return "Formal Verification";
        if (checkType == CheckType.MANUAL_REVIEW) return "Manual Review";
        if (checkType == CheckType.PENETRATION_TEST) return "Penetration Test";
        return "Unknown Check";
    }

    /**
     * @dev Internal function to count vulnerabilities for an audit
     * @param auditId ID of the audit
     */
    function _countAuditVulnerabilities(bytes32 auditId) internal {
        SecurityAudit storage audit = securityAudits[auditId];
        bytes32[] memory vulns = contractVulnerabilities[audit.contractAddress];
        
        for (uint i = 0; i < vulns.length; i++) {
            Vulnerability memory vuln = vulnerabilities[vulns[i]];
            if (vuln.discoveredAt >= audit.startTime && 
                vuln.discoveredAt <= audit.endTime) {
                
                audit.vulnerabilityCount++;
                
                if (vuln.severity == Severity.CRITICAL) {
                    audit.criticalIssues++;
                } else if (vuln.severity == Severity.HIGH) {
                    audit.highIssues++;
                } else if (vuln.severity == Severity.MEDIUM) {
                    audit.mediumIssues++;
                } else if (vuln.severity == Severity.LOW) {
                    audit.lowIssues++;
                }
            }
        }
    }

    /**
     * @dev Set scanning interval
     * @param interval New scanning interval in seconds
     */
    function setScanningInterval(uint256 interval) external onlyRole(SECURITY_ADMIN_ROLE) {
        require(interval >= 1 hours, "Interval too short");
        scanningInterval = interval;
    }

    /**
     * @dev Enable or disable automated checks
     * @param checkType Type of check
     * @param enabled Whether to enable the check
     */
    function setAutomatedCheckEnabled(
        CheckType checkType,
        bool enabled
    ) external onlyRole(SECURITY_ADMIN_ROLE) {
        automatedChecksEnabled[checkType] = enabled;
    }
}