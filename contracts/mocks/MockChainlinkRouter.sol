// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "../interfaces/IChainlinkCCIP.sol";

/**
 * @title MockChainlinkRouter
 * @dev Mock implementation of Chainlink CCIP Router for testing
 */
contract MockChainlinkRouter is IChainlinkCCIP {
    mapping(uint64 => bool) public supportedChains;
    mapping(bytes32 => bool) public sentMessages;
    
    uint256 public constant MOCK_FEE = 0.001 ether;
    
    event CCIPSendCalled(
        uint64 indexed destinationChainSelector,
        bytes receiver,
        bytes data,
        address feeToken,
        uint256 fee
    );

    constructor() {
        // Add some default supported chains
        supportedChains[5009297550715157269] = true; // Ethereum
        supportedChains[4051577828743386545] = true; // Polygon
        supportedChains[6433500567565415381] = true; // Arbitrum
    }

    function ccipSend(
        uint64 destinationChainSelector,
        Client_EVM2AnyMessage calldata message
    ) external payable override returns (bytes32) {
        require(supportedChains[destinationChainSelector], "Chain not supported");
        require(msg.value >= MOCK_FEE, "Insufficient fee");

        bytes32 messageId = keccak256(abi.encodePacked(
            destinationChainSelector,
            message.receiver,
            message.data,
            block.timestamp,
            block.number
        ));

        sentMessages[messageId] = true;

        emit CCIPSendCalled(
            destinationChainSelector,
            message.receiver,
            message.data,
            message.feeToken,
            msg.value
        );

        return messageId;
    }

    function getFee(
        uint64 destinationChainSelector,
        Client_EVM2AnyMessage calldata /* message */
    ) external view override returns (uint256 fee) {
        if (supportedChains[destinationChainSelector]) {
            return MOCK_FEE;
        }
        return 0;
    }

    function isChainSupported(uint64 chainSelector) external view override returns (bool) {
        return supportedChains[chainSelector];
    }

    // Admin functions for testing
    function setSupportedChain(uint64 chainSelector, bool supported) external {
        supportedChains[chainSelector] = supported;
    }

    function isMessageSent(bytes32 messageId) external view returns (bool) {
        return sentMessages[messageId];
    }

    // Add fallback function to handle unknown calls
    fallback() external payable {
        // Do nothing, just accept the call
    }

    receive() external payable {
        // Accept ETH
    }
}