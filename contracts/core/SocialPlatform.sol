// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./BaseContract.sol";
import "../interfaces/ISocialPlatform.sol";
import "../interfaces/IPlatformToken.sol";
import "../interfaces/IContentNFT.sol";

/**
 * @title SocialPlatform
 * @dev Main social platform contract implementing ISocialPlatform
 */
contract SocialPlatform is BaseContract, ISocialPlatform {
    IPlatformToken public platformToken;
    IContentNFT public contentNFT;
    
    uint256 private _postIdCounter;
    mapping(uint256 => Post) private _posts;
    mapping(address => uint256[]) private _userPosts;
    mapping(uint256 => mapping(address => bool)) private _postEngagements;
    
    // Reward configuration
    uint256 public constant POST_REWARD = 10 * 10**18; // 10 tokens
    uint256 public constant ENGAGEMENT_REWARD = 1 * 10**18; // 1 token
    uint256 public constant VIRAL_THRESHOLD = 10; // Engagement threshold for viral bonus
    uint256 public constant VIRAL_BONUS_MULTIPLIER = 2; // 2x bonus for viral content
    
    // Engagement tracking
    mapping(uint256 => mapping(EngagementType => uint256)) private _postEngagementCounts;
    mapping(uint256 => uint256) private _postTotalEngagements;
    
    event PostCreated(uint256 indexed postId, address indexed author, string contentHash, PostType postType);
    event PostEngagement(uint256 indexed postId, address indexed user, EngagementType engagementType);
    event RewardDistributed(address indexed user, uint256 amount, string reason);

    constructor(address _platformToken, address _contentNFT) {
        require(_platformToken != address(0), "SocialPlatform: invalid platform token address");
        require(_contentNFT != address(0), "SocialPlatform: invalid content NFT address");
        
        platformToken = IPlatformToken(_platformToken);
        contentNFT = IContentNFT(_contentNFT);
    }

    /**
     * @dev Create a new post with enhanced security
     */
    function createPost(string memory contentHash, PostType postType) 
        external 
        whenNotPaused 
        nonReentrant 
        notBlacklisted
        antiSpam(MIN_TIME_BETWEEN_POSTS)
        rateLimited(keccak256("POST_CREATION"))
        validateInput(contentHash, SecurityUtils.MAX_CONTENT_HASH_LENGTH)
        secureFunction(keccak256("createPost"))
        returns (uint256) 
    {
        // Validate content hash format
        SecurityUtils.validateContentHash(contentHash);
        
        _postIdCounter++;
        uint256 postId = _postIdCounter;
        
        // Mint NFT for the post
        uint256 tokenId = _mintContentNFT(msg.sender, contentHash);
        
        // Create and store post
        _posts[postId] = Post({
            id: postId,
            author: msg.sender,
            contentHash: contentHash,
            timestamp: block.timestamp,
            tokenId: tokenId,
            postType: postType,
            engagementScore: 0
        });
        _userPosts[msg.sender].push(postId);
        
        // Reward the creator
        platformToken.mint(msg.sender, POST_REWARD);
        
        emit PostCreated(postId, msg.sender, contentHash, postType);
        emit RewardDistributed(msg.sender, POST_REWARD, "Post creation");
        
        return postId;
    }

    /**
     * @dev Engage with a post with enhanced security
     */
    function engageWithPost(uint256 postId, EngagementType engagementType) 
        external 
        whenNotPaused 
        nonReentrant 
        notBlacklisted
        antiSpam(MIN_TIME_BETWEEN_ENGAGEMENTS)
        rateLimited(keccak256("ENGAGEMENT"))
        secureFunction(keccak256("engageWithPost"))
    {
        require(_posts[postId].id != 0, "SocialPlatform: post does not exist");
        require(_posts[postId].author != msg.sender, "SocialPlatform: cannot engage with own post");
        require(!_postEngagements[postId][msg.sender], "SocialPlatform: already engaged with this post");
        
        _postEngagements[postId][msg.sender] = true;
        _posts[postId].engagementScore++;
        _postEngagementCounts[postId][engagementType]++;
        _postTotalEngagements[postId]++;
        
        // Calculate rewards based on engagement type and viral status
        uint256 engagerReward = _calculateEngagementReward(engagementType);
        uint256 creatorReward = _calculateCreatorReward(postId, engagementType);
        
        // Reward both engager and creator
        platformToken.mint(msg.sender, engagerReward);
        platformToken.mint(_posts[postId].author, creatorReward);
        
        emit PostEngagement(postId, msg.sender, engagementType);
        emit RewardDistributed(msg.sender, engagerReward, "Post engagement");
        emit RewardDistributed(_posts[postId].author, creatorReward, "Content engagement reward");
    }

    /**
     * @dev Get post by ID
     */
    function getPost(uint256 postId) external view returns (Post memory) {
        require(_posts[postId].id != 0, "SocialPlatform: post does not exist");
        return _posts[postId];
    }

    /**
     * @dev Get all posts by a user
     */
    function getUserPosts(address user) external view returns (uint256[] memory) {
        return _userPosts[user];
    }

    /**
     * @dev Get total number of posts
     */
    function getTotalPosts() external view returns (uint256) {
        return _postIdCounter;
    }

    /**
     * @dev Check if user has engaged with a post
     */
    function hasUserEngaged(uint256 postId, address user) external view returns (bool) {
        return _postEngagements[postId][user];
    }

    /**
     * @dev Update platform token address (admin only) with enhanced security
     */
    function updatePlatformToken(address _platformToken) 
        external 
        onlyAdmin 
        validateAddress(_platformToken)
        secureFunction(keccak256("updatePlatformToken"))
    {
        address oldToken = address(platformToken);
        platformToken = IPlatformToken(_platformToken);
        
        _logSecurityEvent(
            SecurityMonitor.SecurityEventType.ADMIN_ACTION,
            SecurityMonitor.SeverityLevel.CRITICAL,
            msg.sender,
            _platformToken,
            "Platform token address updated"
        );
    }

    /**
     * @dev Update content NFT address (admin only) with enhanced security
     */
    function updateContentNFT(address _contentNFT) 
        external 
        onlyAdmin 
        validateAddress(_contentNFT)
        secureFunction(keccak256("updateContentNFT"))
    {
        address oldNFT = address(contentNFT);
        contentNFT = IContentNFT(_contentNFT);
        
        _logSecurityEvent(
            SecurityMonitor.SecurityEventType.ADMIN_ACTION,
            SecurityMonitor.SeverityLevel.CRITICAL,
            msg.sender,
            _contentNFT,
            "Content NFT address updated"
        );
    }

    /**
     * @dev Calculate engagement reward based on engagement type
     */
    function _calculateEngagementReward(EngagementType engagementType) internal pure returns (uint256) {
        if (engagementType == EngagementType.LIKE) {
            return ENGAGEMENT_REWARD;
        } else if (engagementType == EngagementType.SHARE) {
            return ENGAGEMENT_REWARD * 2; // Shares are worth more
        } else if (engagementType == EngagementType.COMMENT) {
            return ENGAGEMENT_REWARD * 3; // Comments are worth the most
        }
        return ENGAGEMENT_REWARD;
    }

    /**
     * @dev Calculate creator reward based on post engagement and viral status
     */
    function _calculateCreatorReward(uint256 postId, EngagementType engagementType) internal view returns (uint256) {
        uint256 baseReward = _calculateEngagementReward(engagementType);
        
        // Check if post has gone viral
        if (_postTotalEngagements[postId] >= VIRAL_THRESHOLD) {
            return baseReward * VIRAL_BONUS_MULTIPLIER;
        }
        
        return baseReward;
    }

    /**
     * @dev Get engagement counts for a post
     */
    function getPostEngagementCounts(uint256 postId) 
        external 
        view 
        returns (uint256 likes, uint256 shares, uint256 comments) 
    {
        require(_posts[postId].id != 0, "SocialPlatform: post does not exist");
        
        likes = _postEngagementCounts[postId][EngagementType.LIKE];
        shares = _postEngagementCounts[postId][EngagementType.SHARE];
        comments = _postEngagementCounts[postId][EngagementType.COMMENT];
    }

    /**
     * @dev Get total engagements for a post
     */
    function getPostTotalEngagements(uint256 postId) external view returns (uint256) {
        require(_posts[postId].id != 0, "SocialPlatform: post does not exist");
        return _postTotalEngagements[postId];
    }

    /**
     * @dev Check if a post has gone viral
     */
    function isPostViral(uint256 postId) external view returns (bool) {
        require(_posts[postId].id != 0, "SocialPlatform: post does not exist");
        return _postTotalEngagements[postId] >= VIRAL_THRESHOLD;
    }

    /**
     * @dev Helper function to mint content NFT
     */
    function _mintContentNFT(address to, string memory contentHash) internal returns (uint256) {
        IContentNFT.LicenseTerms memory defaultLicense = IContentNFT.LicenseTerms({
            licenseType: IContentNFT.LicenseType.NON_EXCLUSIVE,
            commercial: false,
            derivative: false,
            duration: 0,
            price: 0,
            customTerms: ""
        });
        
        string[] memory defaultTags = new string[](1);
        defaultTags[0] = "social-post";
        
        return contentNFT.mintContent(
            to, 
            contentHash, 
            IContentNFT.ContentType.TEXT,
            defaultLicense, 
            500, // 5% royalty
            true, // stakeable
            50, // default rarity
            defaultTags
        );
    }

    /**
     * @dev Get posts by engagement score (most engaged first)
     */
    function getTopPosts(uint256 limit) external view returns (uint256[] memory) {
        require(limit > 0 && limit <= _postIdCounter, "SocialPlatform: invalid limit");
        
        uint256[] memory postIds = new uint256[](limit);
        uint256[] memory scores = new uint256[](limit);
        uint256 count = 0;
        
        // Simple sorting algorithm for top posts
        for (uint256 i = 1; i <= _postIdCounter && count < limit; i++) {
            if (_posts[i].id != 0) {
                uint256 score = _posts[i].engagementScore;
                
                // Insert in sorted order
                uint256 insertIndex = count;
                for (uint256 j = 0; j < count; j++) {
                    if (score > scores[j]) {
                        insertIndex = j;
                        break;
                    }
                }
                
                // Shift elements
                for (uint256 k = count; k > insertIndex; k--) {
                    if (k < limit) {
                        postIds[k] = postIds[k - 1];
                        scores[k] = scores[k - 1];
                    }
                }
                
                // Insert new element
                if (insertIndex < limit) {
                    postIds[insertIndex] = i;
                    scores[insertIndex] = score;
                }
                
                count++;
            }
        }
        
        return postIds;
    }
}