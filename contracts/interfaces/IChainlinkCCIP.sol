// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title IChainlinkCCIP
 * @dev Interface for Chainlink Cross-Chain Interoperability Protocol
 */
interface IChainlinkCCIP {
    struct EVMTokenAmount {
        address token;
        uint256 amount;
    }

    struct Client_EVM2AnyMessage {
        bytes receiver;
        bytes data;
        EVMTokenAmount[] tokenAmounts;
        address feeToken;
        bytes extraArgs;
    }

    struct Client_Any2EVMMessage {
        bytes32 messageId;
        uint64 sourceChainSelector;
        bytes sender;
        bytes data;
        EVMTokenAmount[] destTokenAmounts;
    }

    // Router interface
    function ccipSend(
        uint64 destinationChainSelector,
        Client_EVM2AnyMessage calldata message
    ) external payable returns (bytes32);

    function getFee(
        uint64 destinationChainSelector,
        Client_EVM2AnyMessage calldata message
    ) external view returns (uint256 fee);

    function isChainSupported(uint64 chainSelector) external view returns (bool);
}

/**
 * @title ICCIPReceiver
 * @dev Interface for receiving CCIP messages
 */
interface ICCIPReceiver {
    function ccipReceive(IChainlinkCCIP.Client_Any2EVMMessage calldata message) external;
}