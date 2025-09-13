// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title IPlatformToken
 * @dev Interface for the platform ERC-20 token
 */
interface IPlatformToken {
    function mint(address to, uint256 amount) external;
    function burn(uint256 amount) external;
    function transfer(address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
    function totalSupply() external view returns (uint256);
}