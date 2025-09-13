// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title IBridgeManager
 * @dev Interface for managing cross-chain bridge operations
 */
interface IBridgeManager {
    enum BridgeProtocol {
        CHAINLINK_CCIP,
        PORTAL_BRIDGE,
        BINANCE_BRIDGE,
        ACROSS_PROTOCOL
    }

    enum BridgeStatus {
        PENDING,
        IN_PROGRESS,
        COMPLETED,
        FAILED,
        CANCELLED
    }

    struct BridgeOperation {
        bytes32 operationId;
        address user;
        address token;
        uint256 amount;
        uint256 sourceChainId;
        uint256 destinationChainId;
        BridgeProtocol protocol;
        BridgeStatus status;
        uint256 timestamp;
        uint256 completedAt;
        bytes32 externalTxHash;
        string failureReason;
    }

    struct BridgeConfig {
        BridgeProtocol protocol;
        address protocolAddress;
        uint256[] supportedChains;
        uint256 minAmount;
        uint256 maxAmount;
        uint256 fee;
        bool active;
    }

    // Events
    event BridgeOperationInitiated(
        bytes32 indexed operationId,
        address indexed user,
        address indexed token,
        uint256 amount,
        uint256 sourceChainId,
        uint256 destinationChainId,
        BridgeProtocol protocol
    );

    event BridgeOperationCompleted(
        bytes32 indexed operationId,
        bytes32 indexed externalTxHash
    );

    event BridgeOperationFailed(
        bytes32 indexed operationId,
        string reason
    );

    event BridgeConfigUpdated(
        BridgeProtocol indexed protocol,
        address protocolAddress,
        bool active
    );

    // Core bridge functions
    function initiateBridge(
        address token,
        uint256 amount,
        uint256 destinationChainId,
        BridgeProtocol protocol,
        bytes calldata bridgeData
    ) external payable returns (bytes32 operationId);

    function completeBridge(
        bytes32 operationId,
        bytes32 externalTxHash
    ) external;

    function cancelBridge(bytes32 operationId) external;

    function retryBridge(bytes32 operationId) external payable;

    // View functions
    function getBridgeOperation(bytes32 operationId) external view returns (BridgeOperation memory);
    function getUserBridgeOperations(address user) external view returns (bytes32[] memory);
    function getBridgeConfig(BridgeProtocol protocol) external view returns (BridgeConfig memory);
    function estimateBridgeFee(
        address token,
        uint256 amount,
        uint256 destinationChainId,
        BridgeProtocol protocol
    ) external view returns (uint256);

    // Admin functions
    function updateBridgeConfig(
        BridgeProtocol protocol,
        address protocolAddress,
        uint256[] calldata supportedChains,
        uint256 minAmount,
        uint256 maxAmount,
        uint256 fee,
        bool active
    ) external;

    function emergencyPause(BridgeProtocol protocol) external;
    function emergencyUnpause(BridgeProtocol protocol) external;
}