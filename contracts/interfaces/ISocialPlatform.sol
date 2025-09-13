// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title ISocialPlatform
 * @dev Interface for the main social platform contract
 */
interface ISocialPlatform {
    enum PostType { TEXT, IMAGE, VIDEO, AUDIO }
    enum EngagementType { LIKE, SHARE, COMMENT }
    
    struct Post {
        uint256 id;
        address author;
        string contentHash;
        uint256 timestamp;
        uint256 tokenId;
        PostType postType;
        uint256 engagementScore;
    }
    
    function createPost(string memory contentHash, PostType postType) external returns (uint256);
    function engageWithPost(uint256 postId, EngagementType engagementType) external;
    function getPost(uint256 postId) external view returns (Post memory);
    function getUserPosts(address user) external view returns (uint256[] memory);
}