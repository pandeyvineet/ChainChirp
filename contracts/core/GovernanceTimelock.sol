// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/governance/TimelockController.sol";

/**
 * @title GovernanceTimelock
 * @dev Timelock contract for governance operations
 */
contract GovernanceTimelock is TimelockController {
    /**
     * @dev Constructor
     * @param minDelay Minimum delay for operations
     * @param proposers List of addresses that can propose
     * @param executors List of addresses that can execute
     * @param admin Admin address (can be zero address for full decentralization)
     */
    constructor(
        uint256 minDelay,
        address[] memory proposers,
        address[] memory executors,
        address admin
    ) TimelockController(minDelay, proposers, executors, admin) {}
}