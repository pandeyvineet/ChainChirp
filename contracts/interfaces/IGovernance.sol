// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title IGovernance
 * @dev Interface for the governance contract - extends OpenZeppelin Governor functionality
 */
interface IGovernance {
    // Custom events for governance parameter updates
    event ProposalThresholdUpdated(uint256 oldThreshold, uint256 newThreshold);
    event QuorumUpdated(uint256 oldQuorum, uint256 newQuorum);

    // Custom governance functions
    function updateProposalThreshold(uint256 newThreshold) external;
    function updateQuorumNumerator(uint256 newQuorumNumerator) external;
    function emergencyPause() external;
    function unpause() external;
}