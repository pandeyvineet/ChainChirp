// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import "./BaseContract.sol";
import "../interfaces/IPlatformToken.sol";

/**
 * @title PlatformToken
 * @dev ERC-20 token for the decentralized social platform
 */
contract PlatformToken is ERC20, ERC20Burnable, ERC20Votes, BaseContract, IPlatformToken {
    uint256 public constant MAX_SUPPLY = 1_000_000_000 * 10**18; // 1 billion tokens
    uint256 public constant INITIAL_SUPPLY = 100_000_000 * 10**18; // 100 million tokens
    
    event TokensMinted(address indexed to, uint256 amount);
    event TokensBurned(address indexed from, uint256 amount);

    constructor() ERC20("Social Platform Token", "SPT") ERC20Permit("Social Platform Token") {
        _mint(msg.sender, INITIAL_SUPPLY);
        emit TokensMinted(msg.sender, INITIAL_SUPPLY);
    }

    /**
     * @dev Mint tokens to an address
     */
    function mint(address to, uint256 amount) external onlyMinter whenNotPaused {
        require(to != address(0), "PlatformToken: cannot mint to zero address");
        require(amount > 0, "PlatformToken: amount must be greater than zero");
        require(totalSupply() + amount <= MAX_SUPPLY, "PlatformToken: would exceed max supply");
        
        _mint(to, amount);
        emit TokensMinted(to, amount);
    }

    /**
     * @dev Burn tokens from caller's balance
     */
    function burn(uint256 amount) public override(ERC20Burnable, IPlatformToken) whenNotPaused {
        require(amount > 0, "PlatformToken: amount must be greater than zero");
        require(balanceOf(msg.sender) >= amount, "PlatformToken: insufficient balance");
        
        super.burn(amount);
        emit TokensBurned(msg.sender, amount);
    }

    /**
     * @dev Transfer tokens
     */
    function transfer(address to, uint256 amount) 
        public 
        override(ERC20, IPlatformToken) 
        whenNotPaused 
        returns (bool) 
    {
        return super.transfer(to, amount);
    }

    /**
     * @dev Transfer tokens from one address to another
     */
    function transferFrom(address from, address to, uint256 amount) 
        public 
        override 
        whenNotPaused 
        returns (bool) 
    {
        return super.transferFrom(from, to, amount);
    }

    /**
     * @dev Get balance of an account
     */
    function balanceOf(address account) 
        public 
        view 
        override(ERC20, IPlatformToken) 
        returns (uint256) 
    {
        return super.balanceOf(account);
    }

    /**
     * @dev Get total supply
     */
    function totalSupply() 
        public 
        view 
        override(ERC20, IPlatformToken) 
        returns (uint256) 
    {
        return super.totalSupply();
    }

    /**
     * @dev Emergency withdrawal function (admin only)
     */
    function emergencyWithdraw(address token, address to, uint256 amount) external onlyAdmin {
        require(to != address(0), "PlatformToken: cannot withdraw to zero address");
        
        if (token == address(0)) {
            // Withdraw ETH
            payable(to).transfer(amount);
        } else {
            // Withdraw ERC20 tokens
            IERC20(token).transfer(to, amount);
        }
    }

    /**
     * @dev Override required by ERC20Votes
     */
    function _afterTokenTransfer(address from, address to, uint256 amount)
        internal
        override(ERC20, ERC20Votes)
    {
        super._afterTokenTransfer(from, to, amount);
    }

    /**
     * @dev Override required by ERC20Votes
     */
    function _mint(address to, uint256 amount)
        internal
        override(ERC20, ERC20Votes)
    {
        super._mint(to, amount);
    }

    /**
     * @dev Override required by ERC20Votes
     */
    function _burn(address account, uint256 amount)
        internal
        override(ERC20, ERC20Votes)
    {
        super._burn(account, amount);
    }

    /**
     * @dev Allow contract to receive ETH
     */
    receive() external payable {}
}