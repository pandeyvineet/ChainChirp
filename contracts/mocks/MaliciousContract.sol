// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title MaliciousContract
 * @dev Mock malicious contract for security testing purposes
 */
contract MaliciousContract {
    address public target;
    bool public attacking = false;
    uint256 public callCount = 0;
    
    event AttackAttempted(address target, uint256 callCount);
    event ReentrancyAttempted(address target);
    
    constructor() {}
    
    /**
     * @dev Set target contract for attacks
     */
    function setTarget(address _target) external {
        target = _target;
    }
    
    /**
     * @dev Attempt reentrancy attack
     */
    function attemptReentrancy() external {
        attacking = true;
        callCount++;
        
        emit ReentrancyAttempted(target);
        
        // Try to call target contract recursively
        if (target != address(0) && callCount < 5) {
            try this.attemptReentrancy() {
                // Recursive call succeeded
            } catch {
                // Recursive call failed (expected with reentrancy protection)
            }
        }
        
        attacking = false;
    }
    
    /**
     * @dev Simulate malicious callback
     */
    function maliciousCallback() external {
        if (attacking && target != address(0)) {
            callCount++;
            emit AttackAttempted(target, callCount);
            
            // Try to call target again
            if (callCount < 3) {
                try this.maliciousCallback() {
                    // Callback succeeded
                } catch {
                    // Callback failed
                }
            }
        }
    }
    
    /**
     * @dev Simulate gas exhaustion attack
     */
    function gasExhaustionAttack() external {
        uint256 i = 0;
        while (gasleft() > 10000) {
            i++;
            // Consume gas without doing useful work
            keccak256(abi.encodePacked(i, block.timestamp));
        }
    }
    
    /**
     * @dev Simulate storage exhaustion
     */
    mapping(uint256 => bytes32) public wasteStorage;
    
    function storageExhaustionAttack(uint256 iterations) external {
        for (uint256 i = 0; i < iterations && gasleft() > 50000; i++) {
            wasteStorage[i] = keccak256(abi.encodePacked(i, msg.sender));
        }
    }
    
    /**
     * @dev Simulate front-running attack
     */
    function frontRunAttack(address targetContract, bytes calldata data) external {
        // Try to execute the same transaction with higher gas price
        (bool success,) = targetContract.call{gas: gasleft() - 10000}(data);
        
        if (success) {
            emit AttackAttempted(targetContract, 1);
        }
    }
    
    /**
     * @dev Reset attack state
     */
    function reset() external {
        attacking = false;
        callCount = 0;
    }
    
    /**
     * @dev Fallback function that could be used for attacks
     */
    fallback() external payable {
        if (attacking && target != address(0)) {
            this.maliciousCallback();
        }
    }
    
    /**
     * @dev Receive function
     */
    receive() external payable {
        if (attacking && target != address(0)) {
            this.maliciousCallback();
        }
    }
}