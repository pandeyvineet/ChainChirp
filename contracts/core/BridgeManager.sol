// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "../interfaces/IBridgeManager.sol";
import "../interfaces/IChainlinkCCIP.sol";
import "../interfaces/IPortalBridge.sol";
import "./BaseContract.sol";

/**
 * @title BridgeManager
 * @dev Manages cross-chain bridge operations with multiple protocol support
 */
contract BridgeManager is BaseContract, IBridgeManager {
    using SafeERC20 for IERC20;

    bytes32 public constant BRIDGE_OPERATOR_ROLE = keccak256("BRIDGE_OPERATOR_ROLE");
    bytes32 public constant EMERGENCY_ROLE = keccak256("EMERGENCY_ROLE");

    // State variables
    mapping(bytes32 => BridgeOperation) public bridgeOperations;
    mapping(address => bytes32[]) public userBridgeOperations;
    mapping(BridgeProtocol => BridgeConfig) public bridgeConfigs;
    mapping(bytes32 => uint256) public failureRetryCount;
    
    uint256 public constant MAX_RETRY_ATTEMPTS = 3;
    uint256 public constant OPERATION_TIMEOUT = 24 hours;
    
    // Protocol-specific addresses
    address public chainlinkRouter;
    address public portalBridge;
    
    // Chain selectors for Chainlink CCIP
    mapping(uint256 => uint64) public chainIdToSelector;
    mapping(uint64 => uint256) public selectorToChainId;

    constructor(
        address _chainlinkRouter,
        address _portalBridge
    ) BaseContract() {
        chainlinkRouter = _chainlinkRouter;
        portalBridge = _portalBridge;
        
        _grantRole(BRIDGE_OPERATOR_ROLE, msg.sender);
        _grantRole(EMERGENCY_ROLE, msg.sender);
        
        _initializeDefaultConfigs();
    }

    /**
     * @dev Initialize default bridge configurations
     */
    function _initializeDefaultConfigs() internal {
        // Chainlink CCIP config
        uint256[] memory ccipChains = new uint256[](3);
        ccipChains[0] = 1; // Ethereum
        ccipChains[1] = 137; // Polygon
        ccipChains[2] = 42161; // Arbitrum
        
        bridgeConfigs[BridgeProtocol.CHAINLINK_CCIP] = BridgeConfig({
            protocol: BridgeProtocol.CHAINLINK_CCIP,
            protocolAddress: chainlinkRouter,
            supportedChains: ccipChains,
            minAmount: 1e15, // 0.001 tokens
            maxAmount: 1000000e18, // 1M tokens
            fee: 1e15, // 0.001 ETH
            active: true
        });

        // Portal Bridge config
        uint256[] memory portalChains = new uint256[](2);
        portalChains[0] = 1; // Ethereum
        portalChains[1] = 101; // Solana (represented as 101)
        
        bridgeConfigs[BridgeProtocol.PORTAL_BRIDGE] = BridgeConfig({
            protocol: BridgeProtocol.PORTAL_BRIDGE,
            protocolAddress: portalBridge,
            supportedChains: portalChains,
            minAmount: 1e15,
            maxAmount: 100000e18,
            fee: 2e15, // 0.002 ETH
            active: true
        });
    }

    /**
     * @dev Initiate a cross-chain bridge operation
     */
    function initiateBridge(
        address token,
        uint256 amount,
        uint256 destinationChainId,
        BridgeProtocol protocol,
        bytes calldata bridgeData
    ) external payable nonReentrant whenNotPaused returns (bytes32 operationId) {
        require(token != address(0), "Invalid token address");
        require(amount > 0, "Amount must be greater than 0");
        
        BridgeConfig memory config = bridgeConfigs[protocol];
        require(config.active, "Bridge protocol not active");
        require(amount >= config.minAmount && amount <= config.maxAmount, "Amount out of range");
        require(_isChainSupported(protocol, destinationChainId), "Destination chain not supported");
        require(msg.value >= config.fee, "Insufficient bridge fee");

        // Generate unique operation ID
        operationId = keccak256(abi.encodePacked(
            msg.sender,
            token,
            amount,
            destinationChainId,
            protocol,
            block.timestamp,
            block.number
        ));

        // Transfer tokens from user
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);

        // Create bridge operation record
        bridgeOperations[operationId] = BridgeOperation({
            operationId: operationId,
            user: msg.sender,
            token: token,
            amount: amount,
            sourceChainId: block.chainid,
            destinationChainId: destinationChainId,
            protocol: protocol,
            status: BridgeStatus.PENDING,
            timestamp: block.timestamp,
            completedAt: 0,
            externalTxHash: bytes32(0),
            failureReason: ""
        });

        userBridgeOperations[msg.sender].push(operationId);

        // Execute bridge operation based on protocol
        if (protocol == BridgeProtocol.CHAINLINK_CCIP) {
            _executeCCIPBridge(operationId, token, amount, destinationChainId, bridgeData);
        } else if (protocol == BridgeProtocol.PORTAL_BRIDGE) {
            _executePortalBridge(operationId, token, amount, destinationChainId, bridgeData);
        } else {
            revert("Unsupported bridge protocol");
        }

        bridgeOperations[operationId].status = BridgeStatus.IN_PROGRESS;

        emit BridgeOperationInitiated(
            operationId,
            msg.sender,
            token,
            amount,
            block.chainid,
            destinationChainId,
            protocol
        );
    }

    /**
     * @dev Execute Chainlink CCIP bridge operation
     */
    function _executeCCIPBridge(
        bytes32 operationId,
        address token,
        uint256 amount,
        uint256 destinationChainId,
        bytes calldata bridgeData
    ) internal {
        uint64 destinationSelector = chainIdToSelector[destinationChainId];
        require(destinationSelector != 0, "Destination chain selector not configured");

        // Approve token for CCIP router
        IERC20(token).safeApprove(chainlinkRouter, amount);

        // Prepare CCIP message
        IChainlinkCCIP.EVMTokenAmount[] memory tokenAmounts = new IChainlinkCCIP.EVMTokenAmount[](1);
        tokenAmounts[0] = IChainlinkCCIP.EVMTokenAmount({
            token: token,
            amount: amount
        });

        IChainlinkCCIP.Client_EVM2AnyMessage memory message = IChainlinkCCIP.Client_EVM2AnyMessage({
            receiver: bridgeData, // Destination address
            data: abi.encode(operationId, msg.sender),
            tokenAmounts: tokenAmounts,
            feeToken: address(0), // Pay in native token
            extraArgs: ""
        });

        // Send CCIP message
        try IChainlinkCCIP(chainlinkRouter).ccipSend{value: msg.value}(destinationSelector, message) returns (bytes32 messageId) {
            bridgeOperations[operationId].externalTxHash = messageId;
        } catch Error(string memory reason) {
            _handleBridgeFailure(operationId, reason);
        } catch {
            _handleBridgeFailure(operationId, "CCIP bridge execution failed");
        }
    }

    /**
     * @dev Execute Portal Bridge operation
     */
    function _executePortalBridge(
        bytes32 operationId,
        address token,
        uint256 amount,
        uint256 destinationChainId,
        bytes calldata bridgeData
    ) internal {
        require(destinationChainId == 101, "Portal bridge only supports Solana");

        // Approve token for Portal Bridge
        IERC20(token).safeApprove(portalBridge, amount);

        // Decode bridge data to get Solana recipient address
        bytes32 recipient = abi.decode(bridgeData, (bytes32));

        try IPortalBridge(portalBridge).transferTokens{value: msg.value}(
            token,
            amount,
            uint16(destinationChainId),
            recipient,
            0, // arbiter fee
            uint32(block.timestamp)
        ) returns (uint64 sequence) {
            bridgeOperations[operationId].externalTxHash = bytes32(uint256(sequence));
        } catch Error(string memory reason) {
            _handleBridgeFailure(operationId, reason);
        } catch {
            _handleBridgeFailure(operationId, "Portal bridge execution failed");
        }
    }

    /**
     * @dev Complete a bridge operation
     */
    function completeBridge(
        bytes32 operationId,
        bytes32 externalTxHash
    ) external onlyRole(BRIDGE_OPERATOR_ROLE) {
        BridgeOperation storage operation = bridgeOperations[operationId];
        require(operation.operationId != bytes32(0), "Operation not found");
        require(operation.status == BridgeStatus.IN_PROGRESS, "Operation not in progress");

        operation.status = BridgeStatus.COMPLETED;
        operation.completedAt = block.timestamp;
        operation.externalTxHash = externalTxHash;

        emit BridgeOperationCompleted(operationId, externalTxHash);
    }

    /**
     * @dev Cancel a bridge operation
     */
    function cancelBridge(bytes32 operationId) external {
        BridgeOperation storage operation = bridgeOperations[operationId];
        require(operation.operationId != bytes32(0), "Operation not found");
        require(operation.user == msg.sender || hasRole(BRIDGE_OPERATOR_ROLE, msg.sender), "Unauthorized");
        require(operation.status == BridgeStatus.PENDING || operation.status == BridgeStatus.FAILED || operation.status == BridgeStatus.IN_PROGRESS, "Cannot cancel operation");

        operation.status = BridgeStatus.CANCELLED;

        // Refund tokens to user
        IERC20(operation.token).safeTransfer(operation.user, operation.amount);

        emit BridgeOperationFailed(operationId, "Operation cancelled by user");
    }

    /**
     * @dev Retry a failed bridge operation
     */
    function retryBridge(bytes32 operationId) external payable nonReentrant {
        BridgeOperation storage operation = bridgeOperations[operationId];
        require(operation.operationId != bytes32(0), "Operation not found");
        require(operation.user == msg.sender, "Unauthorized");
        require(operation.status == BridgeStatus.FAILED, "Operation not failed");
        require(failureRetryCount[operationId] < MAX_RETRY_ATTEMPTS, "Max retry attempts exceeded");

        BridgeConfig memory config = bridgeConfigs[operation.protocol];
        require(msg.value >= config.fee, "Insufficient bridge fee");

        failureRetryCount[operationId]++;
        operation.status = BridgeStatus.PENDING;
        operation.failureReason = "";

        // Re-execute bridge operation
        bytes memory bridgeDataMem = abi.encode(operation.user); // Simple encoding for retry
        
        if (operation.protocol == BridgeProtocol.CHAINLINK_CCIP) {
            _executeCCIPBridgeMemory(operationId, operation.token, operation.amount, operation.destinationChainId, bridgeDataMem);
        } else if (operation.protocol == BridgeProtocol.PORTAL_BRIDGE) {
            _executePortalBridgeMemory(operationId, operation.token, operation.amount, operation.destinationChainId, bridgeDataMem);
        }

        operation.status = BridgeStatus.IN_PROGRESS;
    }

    /**
     * @dev Execute Chainlink CCIP bridge operation with memory data
     */
    function _executeCCIPBridgeMemory(
        bytes32 operationId,
        address token,
        uint256 amount,
        uint256 destinationChainId,
        bytes memory bridgeData
    ) internal {
        uint64 destinationSelector = chainIdToSelector[destinationChainId];
        require(destinationSelector != 0, "Destination chain selector not configured");

        // Approve token for CCIP router
        IERC20(token).safeApprove(chainlinkRouter, amount);

        // Prepare CCIP message
        IChainlinkCCIP.EVMTokenAmount[] memory tokenAmounts = new IChainlinkCCIP.EVMTokenAmount[](1);
        tokenAmounts[0] = IChainlinkCCIP.EVMTokenAmount({
            token: token,
            amount: amount
        });

        IChainlinkCCIP.Client_EVM2AnyMessage memory message = IChainlinkCCIP.Client_EVM2AnyMessage({
            receiver: bridgeData, // Destination address
            data: abi.encode(operationId, msg.sender),
            tokenAmounts: tokenAmounts,
            feeToken: address(0), // Pay in native token
            extraArgs: ""
        });

        // Send CCIP message
        try IChainlinkCCIP(chainlinkRouter).ccipSend{value: msg.value}(destinationSelector, message) returns (bytes32 messageId) {
            bridgeOperations[operationId].externalTxHash = messageId;
        } catch Error(string memory reason) {
            _handleBridgeFailure(operationId, reason);
        } catch {
            _handleBridgeFailure(operationId, "CCIP bridge execution failed");
        }
    }

    /**
     * @dev Execute Portal Bridge operation with memory data
     */
    function _executePortalBridgeMemory(
        bytes32 operationId,
        address token,
        uint256 amount,
        uint256 destinationChainId,
        bytes memory bridgeData
    ) internal {
        require(destinationChainId == 101, "Portal bridge only supports Solana");

        // Approve token for Portal Bridge
        IERC20(token).safeApprove(portalBridge, amount);

        // Decode bridge data to get Solana recipient address
        bytes32 recipient = abi.decode(bridgeData, (bytes32));

        try IPortalBridge(portalBridge).transferTokens{value: msg.value}(
            token,
            amount,
            uint16(destinationChainId),
            recipient,
            0, // arbiter fee
            uint32(block.timestamp)
        ) returns (uint64 sequence) {
            bridgeOperations[operationId].externalTxHash = bytes32(uint256(sequence));
        } catch Error(string memory reason) {
            _handleBridgeFailure(operationId, reason);
        } catch {
            _handleBridgeFailure(operationId, "Portal bridge execution failed");
        }
    }

    /**
     * @dev Handle bridge operation failure
     */
    function _handleBridgeFailure(bytes32 operationId, string memory reason) internal {
        BridgeOperation storage operation = bridgeOperations[operationId];
        operation.status = BridgeStatus.FAILED;
        operation.failureReason = reason;

        emit BridgeOperationFailed(operationId, reason);
    }

    /**
     * @dev Check if a chain is supported by a bridge protocol
     */
    function _isChainSupported(BridgeProtocol protocol, uint256 chainId) internal view returns (bool) {
        BridgeConfig memory config = bridgeConfigs[protocol];
        for (uint256 i = 0; i < config.supportedChains.length; i++) {
            if (config.supportedChains[i] == chainId) {
                return true;
            }
        }
        return false;
    }

    // View functions
    function getBridgeOperation(bytes32 operationId) external view returns (BridgeOperation memory) {
        return bridgeOperations[operationId];
    }

    function getUserBridgeOperations(address user) external view returns (bytes32[] memory) {
        return userBridgeOperations[user];
    }

    function getBridgeConfig(BridgeProtocol protocol) external view returns (BridgeConfig memory) {
        return bridgeConfigs[protocol];
    }

    function estimateBridgeFee(
        address token,
        uint256 amount,
        uint256 destinationChainId,
        BridgeProtocol protocol
    ) external view returns (uint256) {
        BridgeConfig memory config = bridgeConfigs[protocol];
        
        if (protocol == BridgeProtocol.CHAINLINK_CCIP) {
            uint64 destinationSelector = chainIdToSelector[destinationChainId];
            if (destinationSelector == 0) return 0;
            
            // Prepare message for fee estimation
            IChainlinkCCIP.EVMTokenAmount[] memory tokenAmounts = new IChainlinkCCIP.EVMTokenAmount[](1);
            tokenAmounts[0] = IChainlinkCCIP.EVMTokenAmount({
                token: token,
                amount: amount
            });

            IChainlinkCCIP.Client_EVM2AnyMessage memory message = IChainlinkCCIP.Client_EVM2AnyMessage({
                receiver: abi.encode(msg.sender),
                data: "",
                tokenAmounts: tokenAmounts,
                feeToken: address(0),
                extraArgs: ""
            });

            try IChainlinkCCIP(chainlinkRouter).getFee(destinationSelector, message) returns (uint256 fee) {
                return fee;
            } catch {
                return config.fee;
            }
        }
        
        return config.fee;
    }

    // Admin functions
    function updateBridgeConfig(
        BridgeProtocol protocol,
        address protocolAddress,
        uint256[] calldata supportedChains,
        uint256 minAmount,
        uint256 maxAmount,
        uint256 fee,
        bool active
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        bridgeConfigs[protocol] = BridgeConfig({
            protocol: protocol,
            protocolAddress: protocolAddress,
            supportedChains: supportedChains,
            minAmount: minAmount,
            maxAmount: maxAmount,
            fee: fee,
            active: active
        });

        emit BridgeConfigUpdated(protocol, protocolAddress, active);
    }

    function setChainSelector(uint256 chainId, uint64 selector) external onlyRole(DEFAULT_ADMIN_ROLE) {
        chainIdToSelector[chainId] = selector;
        selectorToChainId[selector] = chainId;
    }

    function emergencyPause(BridgeProtocol protocol) external onlyRole(EMERGENCY_ROLE) {
        bridgeConfigs[protocol].active = false;
        emit BridgeConfigUpdated(protocol, bridgeConfigs[protocol].protocolAddress, false);
    }

    function emergencyUnpause(BridgeProtocol protocol) external onlyRole(EMERGENCY_ROLE) {
        bridgeConfigs[protocol].active = true;
        emit BridgeConfigUpdated(protocol, bridgeConfigs[protocol].protocolAddress, true);
    }

    function pause() public override onlyRole(EMERGENCY_ROLE) {
        _pause();
    }

    function unpause() public override onlyRole(EMERGENCY_ROLE) {
        _unpause();
    }

    /**
     * @dev Emergency withdrawal function
     */
    function emergencyWithdraw(address token, uint256 amount) external onlyRole(EMERGENCY_ROLE) {
        if (token == address(0)) {
            payable(msg.sender).transfer(amount);
        } else {
            IERC20(token).safeTransfer(msg.sender, amount);
        }
    }

    /**
     * @dev Receive function to accept ETH
     */
    receive() external payable {}
}