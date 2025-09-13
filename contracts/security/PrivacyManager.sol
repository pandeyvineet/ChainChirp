// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/**
 * @title PrivacyManager
 * @dev Comprehensive privacy settings and user data controls
 * Implements GDPR-compliant data management and privacy features
 */
contract PrivacyManager is AccessControl, ReentrancyGuard {
    using ECDSA for bytes32;

    bytes32 public constant PRIVACY_ADMIN_ROLE = keccak256("PRIVACY_ADMIN_ROLE");
    bytes32 public constant DATA_PROCESSOR_ROLE = keccak256("DATA_PROCESSOR_ROLE");

    struct UserDataProfile {
        address user;
        bytes32 encryptedDataHash;
        uint256 dataVersion;
        uint256 lastUpdated;
        bool dataProcessingConsent;
        bool marketingConsent;
        bool analyticsConsent;
        DataRetentionPolicy retentionPolicy;
    }

    struct DataRetentionPolicy {
        uint256 retentionPeriod; // in seconds
        bool autoDelete;
        uint256 lastAccessTime;
        DataCategory[] categories;
    }

    struct PrivacyPreferences {
        bool profileVisibility; // true = public, false = private
        bool showWalletAddress;
        bool showTransactionHistory;
        bool showEarnings;
        bool allowDirectMessages;
        bool allowDataSharing;
        bool enableEncryption;
        uint256 privacyLevel; // 0-4: public, limited, private, confidential, anonymous
    }

    struct DataAccessRequest {
        bytes32 requestId;
        address requester;
        address dataOwner;
        DataCategory category;
        string purpose;
        uint256 requestTime;
        uint256 expirationTime;
        bool approved;
        bool processed;
    }

    struct DataDeletionRequest {
        bytes32 requestId;
        address user;
        DataCategory[] categories;
        uint256 requestTime;
        bool processed;
        string reason;
    }

    enum DataCategory {
        PROFILE_DATA,
        TRANSACTION_HISTORY,
        ENGAGEMENT_DATA,
        CONTENT_DATA,
        COMMUNICATION_DATA,
        ANALYTICS_DATA
    }

    mapping(address => UserDataProfile) public userDataProfiles;
    mapping(address => PrivacyPreferences) public userPrivacyPreferences;
    mapping(bytes32 => DataAccessRequest) public dataAccessRequests;
    mapping(bytes32 => DataDeletionRequest) public dataDeletionRequests;
    mapping(address => mapping(DataCategory => bytes32)) public encryptedUserData;
    mapping(address => uint256) public dataRetentionDeadlines;

    // Data encryption keys (in production, use proper key management)
    mapping(address => bytes32) private userEncryptionKeys;
    mapping(DataCategory => bool) public encryptionRequired;

    event PrivacyPreferencesUpdated(
        address indexed user,
        uint256 privacyLevel,
        uint256 timestamp
    );

    event DataAccessRequested(
        bytes32 indexed requestId,
        address indexed requester,
        address indexed dataOwner,
        DataCategory category,
        uint256 timestamp
    );

    event DataAccessGranted(
        bytes32 indexed requestId,
        address indexed dataOwner,
        uint256 timestamp
    );

    event DataDeletionRequested(
        bytes32 indexed requestId,
        address indexed user,
        uint256 timestamp
    );

    event DataDeleted(
        bytes32 indexed requestId,
        address indexed user,
        DataCategory[] categories,
        uint256 timestamp
    );

    event ConsentUpdated(
        address indexed user,
        bool dataProcessing,
        bool marketing,
        bool analytics,
        uint256 timestamp
    );

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(PRIVACY_ADMIN_ROLE, msg.sender);
        _grantRole(DATA_PROCESSOR_ROLE, msg.sender);

        // Set default encryption requirements
        encryptionRequired[DataCategory.TRANSACTION_HISTORY] = true;
        encryptionRequired[DataCategory.COMMUNICATION_DATA] = true;
    }

    /**
     * @dev Update user privacy preferences
     * @param preferences New privacy preferences
     */
    function updatePrivacyPreferences(
        PrivacyPreferences calldata preferences
    ) external {
        require(preferences.privacyLevel <= 4, "Invalid privacy level");
        
        userPrivacyPreferences[msg.sender] = preferences;
        
        // Update data profile if encryption preference changed
        if (preferences.enableEncryption) {
            _generateEncryptionKey(msg.sender);
        }
        
        emit PrivacyPreferencesUpdated(msg.sender, preferences.privacyLevel, block.timestamp);
    }

    /**
     * @dev Update user consent settings
     * @param dataProcessing Consent for data processing
     * @param marketing Consent for marketing communications
     * @param analytics Consent for analytics tracking
     */
    function updateConsent(
        bool dataProcessing,
        bool marketing,
        bool analytics
    ) external {
        UserDataProfile storage profile = userDataProfiles[msg.sender];
        
        if (profile.user == address(0)) {
            // Initialize new profile
            profile.user = msg.sender;
            profile.dataVersion = 1;
        } else {
            profile.dataVersion++;
        }
        
        profile.dataProcessingConsent = dataProcessing;
        profile.marketingConsent = marketing;
        profile.analyticsConsent = analytics;
        profile.lastUpdated = block.timestamp;
        
        emit ConsentUpdated(msg.sender, dataProcessing, marketing, analytics, block.timestamp);
    }

    /**
     * @dev Request access to user data
     * @param dataOwner Owner of the data
     * @param category Category of data requested
     * @param purpose Purpose of data access
     * @param duration Duration of access in seconds
     */
    function requestDataAccess(
        address dataOwner,
        DataCategory category,
        string calldata purpose,
        uint256 duration
    ) external returns (bytes32) {
        bytes32 requestId = keccak256(abi.encodePacked(
            msg.sender,
            dataOwner,
            category,
            purpose,
            block.timestamp
        ));

        require(dataAccessRequests[requestId].requestTime == 0, "Request already exists");
        require(duration <= 30 days, "Duration too long");

        dataAccessRequests[requestId] = DataAccessRequest({
            requestId: requestId,
            requester: msg.sender,
            dataOwner: dataOwner,
            category: category,
            purpose: purpose,
            requestTime: block.timestamp,
            expirationTime: block.timestamp + duration,
            approved: false,
            processed: false
        });

        emit DataAccessRequested(requestId, msg.sender, dataOwner, category, block.timestamp);
        return requestId;
    }

    /**
     * @dev Approve or deny data access request
     * @param requestId ID of the access request
     * @param approved Whether to approve the request
     */
    function respondToDataAccessRequest(
        bytes32 requestId,
        bool approved
    ) external {
        DataAccessRequest storage request = dataAccessRequests[requestId];
        require(request.dataOwner == msg.sender, "Not data owner");
        require(!request.processed, "Request already processed");
        require(block.timestamp <= request.expirationTime, "Request expired");

        request.approved = approved;
        request.processed = true;

        if (approved) {
            emit DataAccessGranted(requestId, msg.sender, block.timestamp);
        }
    }

    /**
     * @dev Request deletion of user data (Right to be forgotten)
     * @param categories Categories of data to delete
     * @param reason Reason for deletion
     */
    function requestDataDeletion(
        DataCategory[] calldata categories,
        string calldata reason
    ) external returns (bytes32) {
        bytes32 requestId = keccak256(abi.encodePacked(
            msg.sender,
            categories,
            reason,
            block.timestamp
        ));

        dataDeletionRequests[requestId] = DataDeletionRequest({
            requestId: requestId,
            user: msg.sender,
            categories: categories,
            requestTime: block.timestamp,
            processed: false,
            reason: reason
        });

        emit DataDeletionRequested(requestId, msg.sender, block.timestamp);
        return requestId;
    }

    /**
     * @dev Process data deletion request
     * @param requestId ID of the deletion request
     */
    function processDataDeletion(
        bytes32 requestId
    ) external onlyRole(DATA_PROCESSOR_ROLE) {
        DataDeletionRequest storage request = dataDeletionRequests[requestId];
        require(!request.processed, "Request already processed");

        // Delete encrypted data for specified categories
        for (uint i = 0; i < request.categories.length; i++) {
            delete encryptedUserData[request.user][request.categories[i]];
        }

        request.processed = true;

        emit DataDeleted(requestId, request.user, request.categories, block.timestamp);
    }

    /**
     * @dev Encrypt and store user data
     * @param user User address
     * @param category Data category
     * @param dataHash Hash of the data to encrypt
     */
    function encryptAndStoreData(
        address user,
        DataCategory category,
        bytes32 dataHash
    ) external onlyRole(DATA_PROCESSOR_ROLE) {
        require(userDataProfiles[user].dataProcessingConsent, "No data processing consent");
        
        bytes32 encryptionKey = userEncryptionKeys[user];
        if (encryptionKey == bytes32(0)) {
            _generateEncryptionKey(user);
            encryptionKey = userEncryptionKeys[user];
        }

        // Simulate encryption (in production, use proper encryption)
        bytes32 encryptedData = keccak256(abi.encodePacked(dataHash, encryptionKey));
        encryptedUserData[user][category] = encryptedData;

        // Update data profile
        UserDataProfile storage profile = userDataProfiles[user];
        profile.lastUpdated = block.timestamp;
        profile.dataVersion++;
    }

    /**
     * @dev Get user's privacy preferences
     * @param user User address
     */
    function getPrivacyPreferences(address user) external view returns (PrivacyPreferences memory) {
        return userPrivacyPreferences[user];
    }

    /**
     * @dev Check if user has given consent for specific data processing
     * @param user User address
     * @param category Data category
     */
    function hasDataProcessingConsent(
        address user,
        DataCategory category
    ) external view returns (bool) {
        UserDataProfile memory profile = userDataProfiles[user];
        
        if (category == DataCategory.ANALYTICS_DATA) {
            return profile.analyticsConsent;
        } else if (category == DataCategory.COMMUNICATION_DATA) {
            return profile.marketingConsent;
        }
        
        return profile.dataProcessingConsent;
    }

    /**
     * @dev Check if data should be encrypted
     * @param user User address
     * @param category Data category
     */
    function shouldEncryptData(
        address user,
        DataCategory category
    ) external view returns (bool) {
        PrivacyPreferences memory prefs = userPrivacyPreferences[user];
        return prefs.enableEncryption || encryptionRequired[category] || prefs.privacyLevel >= 3;
    }

    /**
     * @dev Set data retention policy
     * @param user User address
     * @param policy Retention policy
     */
    function setDataRetentionPolicy(
        address user,
        DataRetentionPolicy calldata policy
    ) external onlyRole(PRIVACY_ADMIN_ROLE) {
        userDataProfiles[user].retentionPolicy = policy;
        dataRetentionDeadlines[user] = block.timestamp + policy.retentionPeriod;
    }

    /**
     * @dev Generate encryption key for user
     * @param user User address
     */
    function _generateEncryptionKey(address user) internal {
        userEncryptionKeys[user] = keccak256(abi.encodePacked(
            user,
            block.timestamp,
            block.prevrandao,
            "PRIVACY_KEY"
        ));
    }

    /**
     * @dev Get data access request details
     * @param requestId Request ID
     */
    function getDataAccessRequest(bytes32 requestId) external view returns (DataAccessRequest memory) {
        return dataAccessRequests[requestId];
    }

    /**
     * @dev Get data deletion request details
     * @param requestId Request ID
     */
    function getDataDeletionRequest(bytes32 requestId) external view returns (DataDeletionRequest memory) {
        return dataDeletionRequests[requestId];
    }

    /**
     * @dev Check if user data should be auto-deleted
     * @param user User address
     */
    function shouldAutoDeleteData(address user) external view returns (bool) {
        return dataRetentionDeadlines[user] != 0 && 
               block.timestamp >= dataRetentionDeadlines[user] &&
               userDataProfiles[user].retentionPolicy.autoDelete;
    }
}