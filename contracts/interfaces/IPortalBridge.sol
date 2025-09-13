// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title IPortalBridge
 * @dev Interface for Portal Bridge (Ethereum-Solana connectivity)
 */
interface IPortalBridge {
    struct TransferRequest {
        address token;
        uint256 amount;
        bytes32 recipient; // Solana address as bytes32
        uint16 recipientChain;
        uint32 nonce;
    }

    struct VAA {
        uint8 version;
        uint32 guardianSetIndex;
        uint8 lenSignatures;
        bytes signatures;
        uint32 timestamp;
        uint32 nonce;
        uint16 emitterChainId;
        bytes32 emitterAddress;
        uint64 sequence;
        uint8 consistencyLevel;
        bytes payload;
    }

    // Events
    event TransferInitiated(
        address indexed token,
        uint256 amount,
        bytes32 indexed recipient,
        uint16 recipientChain,
        uint64 sequence
    );

    event TransferCompleted(
        bytes32 indexed hash,
        address indexed token,
        uint256 amount
    );

    // Core functions
    function transferTokens(
        address token,
        uint256 amount,
        uint16 recipientChain,
        bytes32 recipient,
        uint256 arbiterFee,
        uint32 nonce
    ) external payable returns (uint64 sequence);

    function completeTransfer(bytes memory encodedVaa) external;

    function parseAndVerifyVAA(bytes memory encodedVaa) external view returns (VAA memory vaa, bool valid, string memory reason);

    // View functions
    function messageFee() external view returns (uint256);
    function chainId() external view returns (uint16);
    function governanceChainId() external view returns (uint16);
    function governanceContract() external view returns (bytes32);
}