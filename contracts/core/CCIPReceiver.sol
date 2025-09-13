// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "../interfaces/IChainlinkCCIP.sol";
import "./BaseContract.sol";

/**
 * @title CCIPReceiver
 * @dev Handles incoming CCIP messages and token transfers
 */
contract CCIPReceiver is BaseContract {
    using SafeERC20 for IERC20;

    bytes32 public constant CCIP_ADMIN_ROLE = keccak256("CCIP_ADMIN_ROLE");

    address public immutable ccipRouter;
    address public bridgeManager;
    
    mapping(uint64 => bool) public allowlistedSourceChains;
    mapping(bytes => bool) public allowlistedSenders;
    
    event MessageReceived(
        bytes32 indexed messageId,
        uint64 indexed sourceChainSelector,
        address sender,
        bytes data,
        address token,
        uint256 amount
    );

    event SourceChainConfigured(uint64 sourceChainSelector, bool allowed);
    event SenderConfigured(bytes sender, bool allowed);

    modifier onlyRouter() {
        require(msg.sender == ccipRouter, "Only CCIP router can call");
        _;
    }

    modifier onlyAllowlistedSourceChain(uint64 sourceChainSelector) {
        require(allowlistedSourceChains[sourceChainSelector], "Source chain not allowlisted");
        _;
    }

    modifier onlyAllowlistedSender(bytes memory sender) {
        require(allowlistedSenders[sender], "Sender not allowlisted");
        _;
    }

    constructor(
        address _ccipRouter,
        address _bridgeManager
    ) BaseContract() {
        ccipRouter = _ccipRouter;
        bridgeManager = _bridgeManager;
        
        _grantRole(CCIP_ADMIN_ROLE, msg.sender);
    }

    /**
     * @dev Handle incoming CCIP message
     */
    function ccipReceive(
        IChainlinkCCIP.Client_Any2EVMMessage calldata message
    ) external onlyRouter onlyAllowlistedSourceChain(message.sourceChainSelector) onlyAllowlistedSender(message.sender) nonReentrant {
        
        // Decode the message data
        (bytes32 operationId, address recipient) = abi.decode(message.data, (bytes32, address));
        
        // Process token transfers
        for (uint256 i = 0; i < message.destTokenAmounts.length; i++) {
            IChainlinkCCIP.EVMTokenAmount memory tokenAmount = message.destTokenAmounts[i];
            
            // Transfer tokens to recipient
            IERC20(tokenAmount.token).safeTransfer(recipient, tokenAmount.amount);
            
            emit MessageReceived(
                message.messageId,
                message.sourceChainSelector,
                abi.decode(message.sender, (address)),
                message.data,
                tokenAmount.token,
                tokenAmount.amount
            );
        }

        // Notify bridge manager of completion
        if (bridgeManager != address(0)) {
            try IBridgeManager(bridgeManager).completeBridge(operationId, message.messageId) {
                // Bridge completion successful
            } catch {
                // Log error but don't revert to avoid blocking the message
            }
        }
    }

    /**
     * @dev Configure allowlisted source chains
     */
    function allowlistSourceChain(
        uint64 sourceChainSelector,
        bool allowed
    ) external onlyRole(CCIP_ADMIN_ROLE) {
        allowlistedSourceChains[sourceChainSelector] = allowed;
        emit SourceChainConfigured(sourceChainSelector, allowed);
    }

    /**
     * @dev Configure allowlisted senders
     */
    function allowlistSender(
        bytes calldata sender,
        bool allowed
    ) external onlyRole(CCIP_ADMIN_ROLE) {
        allowlistedSenders[sender] = allowed;
        emit SenderConfigured(sender, allowed);
    }

    /**
     * @dev Update bridge manager address
     */
    function setBridgeManager(address _bridgeManager) external onlyRole(CCIP_ADMIN_ROLE) {
        bridgeManager = _bridgeManager;
    }

    /**
     * @dev Emergency withdrawal function
     */
    function emergencyWithdraw(
        address token,
        uint256 amount,
        address to
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (token == address(0)) {
            payable(to).transfer(amount);
        } else {
            IERC20(token).safeTransfer(to, amount);
        }
    }

    /**
     * @dev Check if source chain is allowlisted
     */
    function isSourceChainAllowlisted(uint64 sourceChainSelector) external view returns (bool) {
        return allowlistedSourceChains[sourceChainSelector];
    }

    /**
     * @dev Check if sender is allowlisted
     */
    function isSenderAllowlisted(bytes calldata sender) external view returns (bool) {
        return allowlistedSenders[sender];
    }
}

// Interface for bridge manager completion callback
interface IBridgeManager {
    function completeBridge(bytes32 operationId, bytes32 externalTxHash) external;
}