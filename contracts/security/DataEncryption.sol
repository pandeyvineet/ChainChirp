// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/**
 * @title DataEncryption
 * @dev Data encryption and secure communication protocols
 * Implements end-to-end encryption, secure key management, and encrypted data storage
 */
contract DataEncryption is AccessControl, ReentrancyGuard {
    using ECDSA for bytes32;

    bytes32 public constant ENCRYPTION_ADMIN_ROLE = keccak256("ENCRYPTION_ADMIN_ROLE");
    bytes32 public constant KEY_MANAGER_ROLE = keccak256("KEY_MANAGER_ROLE");
    bytes32 public constant DATA_PROCESSOR_ROLE = keccak256("DATA_PROCESSOR_ROLE");

    struct EncryptedData {
        bytes32 dataId;
        address owner;
        bytes32 encryptedHash;
        bytes32 keyHash;
        uint256 timestamp;
        DataType dataType;
        bool isPublic;
        uint256 accessCount;
        mapping(address => bool) authorizedUsers;
    }

    struct EncryptionKey {
        bytes32 keyId;
        address owner;
        bytes32 publicKeyHash;
        bytes32 encryptedPrivateKey;
        uint256 createdAt;
        uint256 expiresAt;
        bool revoked;
        KeyType keyType;
    }

    struct SecureMessage {
        bytes32 messageId;
        address sender;
        address recipient;
        bytes32 encryptedContent;
        bytes32 signature;
        uint256 timestamp;
        bool delivered;
        bool read;
    }

    struct CommunicationChannel {
        bytes32 channelId;
        address[] participants;
        bytes32 channelKey;
        uint256 createdAt;
        bool active;
        uint256 messageCount;
        ChannelType channelType;
    }

    enum DataType {
        PROFILE_DATA,
        TRANSACTION_DATA,
        CONTENT_DATA,
        COMMUNICATION_DATA,
        METADATA
    }

    enum KeyType {
        SYMMETRIC,
        ASYMMETRIC_PUBLIC,
        ASYMMETRIC_PRIVATE,
        CHANNEL_KEY
    }

    enum ChannelType {
        DIRECT_MESSAGE,
        GROUP_CHAT,
        BROADCAST,
        SECURE_CHANNEL
    }

    mapping(bytes32 => EncryptedData) public encryptedDataStore;
    mapping(bytes32 => EncryptionKey) public encryptionKeys;
    mapping(bytes32 => SecureMessage) public secureMessages;
    mapping(bytes32 => CommunicationChannel) public communicationChannels;
    mapping(address => bytes32[]) public userEncryptionKeys;
    mapping(address => bytes32[]) public userEncryptedData;
    mapping(address => bytes32[]) public userMessages;
    mapping(address => bytes32[]) public userChannels;

    // Encryption configuration
    mapping(DataType => bool) public encryptionRequired;
    mapping(address => bool) public encryptionEnabled;
    uint256 public defaultKeyExpiration = 365 days;
    bytes32 public masterKeyHash;

    event DataEncrypted(
        bytes32 indexed dataId,
        address indexed owner,
        DataType dataType,
        uint256 timestamp
    );

    event EncryptionKeyGenerated(
        bytes32 indexed keyId,
        address indexed owner,
        KeyType keyType,
        uint256 expiresAt,
        uint256 timestamp
    );

    event SecureMessageSent(
        bytes32 indexed messageId,
        address indexed sender,
        address indexed recipient,
        uint256 timestamp
    );

    event CommunicationChannelCreated(
        bytes32 indexed channelId,
        address indexed creator,
        ChannelType channelType,
        uint256 participantCount,
        uint256 timestamp
    );

    event DataAccessGranted(
        bytes32 indexed dataId,
        address indexed owner,
        address indexed accessor,
        uint256 timestamp
    );

    event EncryptionKeyRevoked(
        bytes32 indexed keyId,
        address indexed owner,
        uint256 timestamp
    );

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ENCRYPTION_ADMIN_ROLE, msg.sender);
        _grantRole(KEY_MANAGER_ROLE, msg.sender);
        _grantRole(DATA_PROCESSOR_ROLE, msg.sender);

        // Set default encryption requirements
        encryptionRequired[DataType.TRANSACTION_DATA] = true;
        encryptionRequired[DataType.COMMUNICATION_DATA] = true;

        // Generate master key hash
        masterKeyHash = keccak256(abi.encodePacked(
            block.timestamp,
            block.prevrandao,
            msg.sender,
            "MASTER_KEY"
        ));
    }

    /**
     * @dev Generate encryption key for user
     * @param keyType Type of encryption key
     * @param expirationTime Expiration time (0 for default)
     */
    function generateEncryptionKey(
        KeyType keyType,
        uint256 expirationTime
    ) external returns (bytes32) {
        bytes32 keyId = keccak256(abi.encodePacked(
            msg.sender,
            keyType,
            block.timestamp
        ));

        uint256 expiresAt = expirationTime == 0 ? 
            block.timestamp + defaultKeyExpiration : 
            expirationTime;

        // Generate key components (in production, use proper cryptographic libraries)
        bytes32 publicKeyHash = keccak256(abi.encodePacked(keyId, "PUBLIC"));
        bytes32 encryptedPrivateKey = keccak256(abi.encodePacked(keyId, "PRIVATE", masterKeyHash));

        encryptionKeys[keyId] = EncryptionKey({
            keyId: keyId,
            owner: msg.sender,
            publicKeyHash: publicKeyHash,
            encryptedPrivateKey: encryptedPrivateKey,
            createdAt: block.timestamp,
            expiresAt: expiresAt,
            revoked: false,
            keyType: keyType
        });

        userEncryptionKeys[msg.sender].push(keyId);

        emit EncryptionKeyGenerated(keyId, msg.sender, keyType, expiresAt, block.timestamp);
        return keyId;
    }

    /**
     * @dev Encrypt and store data
     * @param data Data to encrypt (hash)
     * @param dataType Type of data
     * @param isPublic Whether data can be publicly accessed
     * @param keyId Encryption key to use
     */
    function encryptAndStoreData(
        bytes32 data,
        DataType dataType,
        bool isPublic,
        bytes32 keyId
    ) external nonReentrant returns (bytes32) {
        require(encryptionKeys[keyId].owner == msg.sender, "Not key owner");
        require(!encryptionKeys[keyId].revoked, "Key revoked");
        require(block.timestamp <= encryptionKeys[keyId].expiresAt, "Key expired");

        bytes32 dataId = keccak256(abi.encodePacked(
            msg.sender,
            data,
            dataType,
            block.timestamp
        ));

        // Encrypt data (simulate encryption)
        bytes32 encryptedHash = keccak256(abi.encodePacked(
            data,
            encryptionKeys[keyId].publicKeyHash
        ));

        EncryptedData storage encryptedData = encryptedDataStore[dataId];
        encryptedData.dataId = dataId;
        encryptedData.owner = msg.sender;
        encryptedData.encryptedHash = encryptedHash;
        encryptedData.keyHash = keyId;
        encryptedData.timestamp = block.timestamp;
        encryptedData.dataType = dataType;
        encryptedData.isPublic = isPublic;
        encryptedData.accessCount = 0;

        userEncryptedData[msg.sender].push(dataId);

        emit DataEncrypted(dataId, msg.sender, dataType, block.timestamp);
        return dataId;
    }

    /**
     * @dev Send secure message
     * @param recipient Recipient address
     * @param encryptedContent Encrypted message content
     * @param signature Message signature
     */
    function sendSecureMessage(
        address recipient,
        bytes32 encryptedContent,
        bytes32 signature
    ) external nonReentrant returns (bytes32) {
        bytes32 messageId = keccak256(abi.encodePacked(
            msg.sender,
            recipient,
            encryptedContent,
            block.timestamp
        ));

        secureMessages[messageId] = SecureMessage({
            messageId: messageId,
            sender: msg.sender,
            recipient: recipient,
            encryptedContent: encryptedContent,
            signature: signature,
            timestamp: block.timestamp,
            delivered: false,
            read: false
        });

        userMessages[msg.sender].push(messageId);
        userMessages[recipient].push(messageId);

        emit SecureMessageSent(messageId, msg.sender, recipient, block.timestamp);
        return messageId;
    }

    /**
     * @dev Create secure communication channel
     * @param participants Channel participants
     * @param channelType Type of channel
     */
    function createCommunicationChannel(
        address[] calldata participants,
        ChannelType channelType
    ) external returns (bytes32) {
        require(participants.length > 0, "No participants");
        
        bytes32 channelId = keccak256(abi.encodePacked(
            msg.sender,
            participants,
            channelType,
            block.timestamp
        ));

        // Generate channel key
        bytes32 channelKey = keccak256(abi.encodePacked(
            channelId,
            masterKeyHash,
            block.timestamp
        ));

        communicationChannels[channelId] = CommunicationChannel({
            channelId: channelId,
            participants: participants,
            channelKey: channelKey,
            createdAt: block.timestamp,
            active: true,
            messageCount: 0,
            channelType: channelType
        });

        // Add channel to all participants
        for (uint i = 0; i < participants.length; i++) {
            userChannels[participants[i]].push(channelId);
        }
        userChannels[msg.sender].push(channelId);

        emit CommunicationChannelCreated(
            channelId,
            msg.sender,
            channelType,
            participants.length,
            block.timestamp
        );

        return channelId;
    }

    /**
     * @dev Grant access to encrypted data
     * @param dataId ID of encrypted data
     * @param accessor Address to grant access to
     */
    function grantDataAccess(
        bytes32 dataId,
        address accessor
    ) external {
        EncryptedData storage data = encryptedDataStore[dataId];
        require(data.owner == msg.sender, "Not data owner");
        require(!data.authorizedUsers[accessor], "Access already granted");

        data.authorizedUsers[accessor] = true;

        emit DataAccessGranted(dataId, msg.sender, accessor, block.timestamp);
    }

    /**
     * @dev Revoke access to encrypted data
     * @param dataId ID of encrypted data
     * @param accessor Address to revoke access from
     */
    function revokeDataAccess(
        bytes32 dataId,
        address accessor
    ) external {
        EncryptedData storage data = encryptedDataStore[dataId];
        require(data.owner == msg.sender, "Not data owner");
        require(data.authorizedUsers[accessor], "Access not granted");

        data.authorizedUsers[accessor] = false;
    }

    /**
     * @dev Revoke encryption key
     * @param keyId ID of key to revoke
     */
    function revokeEncryptionKey(bytes32 keyId) external {
        EncryptionKey storage key = encryptionKeys[keyId];
        require(key.owner == msg.sender, "Not key owner");
        require(!key.revoked, "Key already revoked");

        key.revoked = true;

        emit EncryptionKeyRevoked(keyId, msg.sender, block.timestamp);
    }

    /**
     * @dev Mark message as delivered
     * @param messageId ID of the message
     */
    function markMessageDelivered(bytes32 messageId) external {
        SecureMessage storage message = secureMessages[messageId];
        require(message.recipient == msg.sender, "Not message recipient");
        require(!message.delivered, "Message already delivered");

        message.delivered = true;
    }

    /**
     * @dev Mark message as read
     * @param messageId ID of the message
     */
    function markMessageRead(bytes32 messageId) external {
        SecureMessage storage message = secureMessages[messageId];
        require(message.recipient == msg.sender, "Not message recipient");
        require(message.delivered, "Message not delivered");
        require(!message.read, "Message already read");

        message.read = true;
    }

    /**
     * @dev Check if user can access encrypted data
     * @param dataId ID of encrypted data
     * @param user User address
     */
    function canAccessData(
        bytes32 dataId,
        address user
    ) external view returns (bool) {
        EncryptedData storage data = encryptedDataStore[dataId];
        
        if (data.owner == user) return true;
        if (data.isPublic) return true;
        if (data.authorizedUsers[user]) return true;
        
        return false;
    }

    /**
     * @dev Get user's encryption keys
     * @param user User address
     */
    function getUserEncryptionKeys(address user) external view returns (bytes32[] memory) {
        return userEncryptionKeys[user];
    }

    /**
     * @dev Get user's encrypted data
     * @param user User address
     */
    function getUserEncryptedData(address user) external view returns (bytes32[] memory) {
        return userEncryptedData[user];
    }

    /**
     * @dev Get user's messages
     * @param user User address
     */
    function getUserMessages(address user) external view returns (bytes32[] memory) {
        return userMessages[user];
    }

    /**
     * @dev Get user's communication channels
     * @param user User address
     */
    function getUserChannels(address user) external view returns (bytes32[] memory) {
        return userChannels[user];
    }

    /**
     * @dev Check if encryption is required for data type
     * @param dataType Type of data
     */
    function isEncryptionRequired(DataType dataType) external view returns (bool) {
        return encryptionRequired[dataType];
    }

    /**
     * @dev Enable encryption for user
     */
    function enableEncryption() external {
        encryptionEnabled[msg.sender] = true;
    }

    /**
     * @dev Disable encryption for user
     */
    function disableEncryption() external {
        encryptionEnabled[msg.sender] = false;
    }

    /**
     * @dev Set encryption requirement for data type
     * @param dataType Type of data
     * @param required Whether encryption is required
     */
    function setEncryptionRequired(
        DataType dataType,
        bool required
    ) external onlyRole(ENCRYPTION_ADMIN_ROLE) {
        encryptionRequired[dataType] = required;
    }

    /**
     * @dev Set default key expiration time
     * @param expiration New expiration time in seconds
     */
    function setDefaultKeyExpiration(
        uint256 expiration
    ) external onlyRole(ENCRYPTION_ADMIN_ROLE) {
        require(expiration >= 1 days, "Expiration too short");
        defaultKeyExpiration = expiration;
    }

    /**
     * @dev Get encrypted data info
     * @param dataId ID of encrypted data
     */
    function getEncryptedDataInfo(
        bytes32 dataId
    ) external view returns (
        address owner,
        DataType dataType,
        bool isPublic,
        uint256 timestamp,
        uint256 accessCount
    ) {
        EncryptedData storage data = encryptedDataStore[dataId];
        return (
            data.owner,
            data.dataType,
            data.isPublic,
            data.timestamp,
            data.accessCount
        );
    }

    /**
     * @dev Get encryption key info
     * @param keyId ID of encryption key
     */
    function getEncryptionKeyInfo(
        bytes32 keyId
    ) external view returns (
        address owner,
        KeyType keyType,
        uint256 createdAt,
        uint256 expiresAt,
        bool revoked
    ) {
        EncryptionKey storage key = encryptionKeys[keyId];
        return (
            key.owner,
            key.keyType,
            key.createdAt,
            key.expiresAt,
            key.revoked
        );
    }

    /**
     * @dev Get secure message info
     * @param messageId ID of secure message
     */
    function getSecureMessageInfo(
        bytes32 messageId
    ) external view returns (
        address sender,
        address recipient,
        uint256 timestamp,
        bool delivered,
        bool read
    ) {
        SecureMessage storage message = secureMessages[messageId];
        return (
            message.sender,
            message.recipient,
            message.timestamp,
            message.delivered,
            message.read
        );
    }
}