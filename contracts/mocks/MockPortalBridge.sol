// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "../interfaces/IPortalBridge.sol";

/**
 * @title MockPortalBridge
 * @dev Mock implementation of Portal Bridge for testing
 */
contract MockPortalBridge is IPortalBridge {
    uint64 public sequenceCounter = 1;
    uint256 public constant MOCK_MESSAGE_FEE = 0.002 ether;
    uint16 public constant CHAIN_ID = 1; // Ethereum
    uint16 public constant GOVERNANCE_CHAIN_ID = 1;
    bytes32 public constant GOVERNANCE_CONTRACT = keccak256("governance");

    mapping(uint64 => TransferRequest) public transfers;
    mapping(bytes32 => bool) public completedTransfers;

    event MockTransferInitiated(
        uint64 indexed sequence,
        address indexed token,
        uint256 amount,
        bytes32 indexed recipient,
        uint16 recipientChain
    );

    event MockTransferCompleted(
        bytes32 indexed hash,
        address indexed token,
        uint256 amount
    );

    function transferTokens(
        address token,
        uint256 amount,
        uint16 recipientChain,
        bytes32 recipient,
        uint256 /* arbiterFee */,
        uint32 nonce
    ) external payable override returns (uint64 sequence) {
        require(msg.value >= MOCK_MESSAGE_FEE, "Insufficient message fee");
        require(amount > 0, "Amount must be greater than 0");
        require(recipientChain == 101, "Only Solana supported in mock"); // Solana chain ID

        sequence = sequenceCounter++;

        transfers[sequence] = TransferRequest({
            token: token,
            amount: amount,
            recipient: recipient,
            recipientChain: recipientChain,
            nonce: nonce
        });

        // In a real implementation, tokens would be locked here
        // For testing, we'll just emit the event

        emit TransferInitiated(token, amount, recipient, recipientChain, sequence);
        emit MockTransferInitiated(sequence, token, amount, recipient, recipientChain);

        return sequence;
    }

    function completeTransfer(bytes memory encodedVaa) external override {
        // In a real implementation, this would verify the VAA and release tokens
        // For testing, we'll just mark it as completed
        
        bytes32 hash = keccak256(encodedVaa);
        require(!completedTransfers[hash], "Transfer already completed");
        
        completedTransfers[hash] = true;

        // Mock completion - in reality this would parse the VAA and transfer tokens
        emit TransferCompleted(hash, address(0), 0);
        emit MockTransferCompleted(hash, address(0), 0);
    }

    function parseAndVerifyVAA(bytes memory encodedVaa) external view override returns (VAA memory vaa, bool valid, string memory reason) {
        // Mock implementation - always return valid for testing
        vaa = VAA({
            version: 1,
            guardianSetIndex: 0,
            lenSignatures: 1,
            signatures: "",
            timestamp: uint32(block.timestamp),
            nonce: 0,
            emitterChainId: 1,
            emitterAddress: keccak256("emitter"),
            sequence: 1,
            consistencyLevel: 15,
            payload: encodedVaa
        });
        
        valid = true;
        reason = "";
    }

    function messageFee() external pure override returns (uint256) {
        return MOCK_MESSAGE_FEE;
    }

    function chainId() external pure override returns (uint16) {
        return CHAIN_ID;
    }

    function governanceChainId() external pure override returns (uint16) {
        return GOVERNANCE_CHAIN_ID;
    }

    function governanceContract() external pure override returns (bytes32) {
        return GOVERNANCE_CONTRACT;
    }

    // Helper functions for testing
    function getTransfer(uint64 sequence) external view returns (TransferRequest memory) {
        return transfers[sequence];
    }

    function isTransferCompleted(bytes32 hash) external view returns (bool) {
        return completedTransfers[hash];
    }

    function getCurrentSequence() external view returns (uint64) {
        return sequenceCounter;
    }
}