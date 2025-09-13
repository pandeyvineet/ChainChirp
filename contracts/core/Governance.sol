// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/governance/Governor.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorSettings.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorCountingSimple.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotes.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotesQuorumFraction.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorTimelockControl.sol";
import "../interfaces/IGovernance.sol";

/**
 * @title Governance
 * @dev Main governance contract for the decentralized social platform
 */
contract Governance is 
    Governor,
    GovernorSettings,
    GovernorCountingSimple,
    GovernorVotes,
    GovernorVotesQuorumFraction,
    GovernorTimelockControl,
    IGovernance
{
    constructor(
        IVotes _token,
        TimelockController _timelock
    )
        Governor("Social Platform Governance")
        GovernorSettings(
            43200, // 1 day voting delay
            302400, // 7 days voting period  
            100_000 * 10**18 // 100,000 tokens proposal threshold
        )
        GovernorVotes(_token)
        GovernorVotesQuorumFraction(4) // 4% quorum
        GovernorTimelockControl(_timelock)
    {}

    /**
     * @dev Update proposal threshold (governance only)
     */
    function updateProposalThreshold(uint256 newThreshold) external override onlyGovernance {
        uint256 oldThreshold = proposalThreshold();
        _setProposalThreshold(newThreshold);
        emit ProposalThresholdUpdated(oldThreshold, newThreshold);
    }

    /**
     * @dev Update quorum percentage (governance only)
     */
    function updateQuorumNumerator(uint256 newQuorumNumerator) external override(GovernorVotesQuorumFraction, IGovernance) onlyGovernance {
        uint256 oldQuorum = quorumNumerator();
        _updateQuorumNumerator(newQuorumNumerator);
        emit QuorumUpdated(oldQuorum, newQuorumNumerator);
    }

    /**
     * @dev Emergency pause function (admin only)
     */
    function emergencyPause() external override {
        // This is a placeholder - in a real implementation you'd want proper access control
        revert("Not implemented - use timelock for emergency actions");
    }

    /**
     * @dev Unpause function (governance only)
     */
    function unpause() external override onlyGovernance {
        // This is a placeholder - in a real implementation you'd want proper pause functionality
        revert("Not implemented - use timelock for emergency actions");
    }

    // Required overrides
    function votingDelay()
        public
        view
        override(IGovernor, GovernorSettings)
        returns (uint256)
    {
        return super.votingDelay();
    }

    function votingPeriod()
        public
        view
        override(IGovernor, GovernorSettings)
        returns (uint256)
    {
        return super.votingPeriod();
    }

    function quorum(uint256 blockNumber)
        public
        view
        override(IGovernor, GovernorVotesQuorumFraction)
        returns (uint256)
    {
        return super.quorum(blockNumber);
    }

    function state(uint256 proposalId)
        public
        view
        override(Governor, GovernorTimelockControl)
        returns (ProposalState)
    {
        return super.state(proposalId);
    }

    function proposalThreshold()
        public
        view
        override(Governor, GovernorSettings)
        returns (uint256)
    {
        return super.proposalThreshold();
    }

    function _execute(
        uint256 proposalId,
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        bytes32 descriptionHash
    ) internal override(Governor, GovernorTimelockControl) {
        super._execute(proposalId, targets, values, calldatas, descriptionHash);
    }

    function _cancel(
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        bytes32 descriptionHash
    ) internal override(Governor, GovernorTimelockControl) returns (uint256) {
        return super._cancel(targets, values, calldatas, descriptionHash);
    }

    function _executor()
        internal
        view
        override(Governor, GovernorTimelockControl)
        returns (address)
    {
        return super._executor();
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(Governor, GovernorTimelockControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}