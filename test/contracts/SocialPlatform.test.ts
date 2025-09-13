import { expect } from "chai";
import { ethers } from "hardhat";
import { SocialPlatform, PlatformToken, ContentNFT } from "../../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("SocialPlatform", function () {
    let socialPlatform: SocialPlatform;
    let platformToken: PlatformToken;
    let contentNFT: ContentNFT;
    let owner: SignerWithAddress;
    let creator: SignerWithAddress;
    let user1: SignerWithAddress;
    let user2: SignerWithAddress;
    let user3: SignerWithAddress;

    const POST_REWARD = ethers.parseEther("10");
    const ENGAGEMENT_REWARD = ethers.parseEther("1");
    const VIRAL_THRESHOLD = 10;

    beforeEach(async function () {
        [owner, creator, user1, user2, user3] = await ethers.getSigners();

        // Deploy PlatformToken
        const PlatformTokenFactory = await ethers.getContractFactory("PlatformToken");
        platformToken = await PlatformTokenFactory.deploy();
        await platformToken.waitForDeployment();

        // Deploy ContentNFT
        const ContentNFTFactory = await ethers.getContractFactory("ContentNFT");
        contentNFT = await ContentNFTFactory.deploy();
        await contentNFT.waitForDeployment();

        // Deploy SocialPlatform
        const SocialPlatformFactory = await ethers.getContractFactory("SocialPlatform");
        socialPlatform = await SocialPlatformFactory.deploy(
            await platformToken.getAddress(),
            await contentNFT.getAddress()
        );
        await socialPlatform.waitForDeployment();

        // Grant minter role to SocialPlatform for both token and NFT contracts
        const MINTER_ROLE = await platformToken.MINTER_ROLE();
        await platformToken.grantRole(MINTER_ROLE, await socialPlatform.getAddress());
        await contentNFT.grantRole(MINTER_ROLE, await socialPlatform.getAddress());
    });

    describe("Deployment", function () {
        it("Should deploy with correct initial state", async function () {
            expect(await socialPlatform.platformToken()).to.equal(await platformToken.getAddress());
            expect(await socialPlatform.contentNFT()).to.equal(await contentNFT.getAddress());
            expect(await socialPlatform.getTotalPosts()).to.equal(0);
            expect(await socialPlatform.POST_REWARD()).to.equal(POST_REWARD);
            expect(await socialPlatform.ENGAGEMENT_REWARD()).to.equal(ENGAGEMENT_REWARD);
            expect(await socialPlatform.VIRAL_THRESHOLD()).to.equal(VIRAL_THRESHOLD);
        });

        it("Should revert with invalid addresses", async function () {
            const SocialPlatformFactory = await ethers.getContractFactory("SocialPlatform");
            
            await expect(
                SocialPlatformFactory.deploy(ethers.ZeroAddress, await contentNFT.getAddress())
            ).to.be.revertedWith("SocialPlatform: invalid platform token address");

            await expect(
                SocialPlatformFactory.deploy(await platformToken.getAddress(), ethers.ZeroAddress)
            ).to.be.revertedWith("SocialPlatform: invalid content NFT address");
        });
    });

    describe("Post Creation", function () {
        it("Should create a post successfully", async function () {
            const contentHash = "QmTest123";
            const postType = 0; // TEXT

            const tx = await socialPlatform.connect(creator).createPost(contentHash, postType);
            const receipt = await tx.wait();

            // Check post was created
            expect(await socialPlatform.getTotalPosts()).to.equal(1);
            
            // Check post data
            const post = await socialPlatform.getPost(1);
            expect(post.id).to.equal(1);
            expect(post.author).to.equal(creator.address);
            expect(post.contentHash).to.equal(contentHash);
            expect(post.postType).to.equal(postType);
            expect(post.engagementScore).to.equal(0);
            expect(post.tokenId).to.equal(1);

            // Check NFT was minted
            expect(await contentNFT.balanceOf(creator.address)).to.equal(1);
            expect(await contentNFT.ownerOf(1)).to.equal(creator.address);

            // Check creator received reward
            expect(await platformToken.balanceOf(creator.address)).to.equal(POST_REWARD);

            // Check events were emitted
            expect(receipt?.logs).to.have.length.greaterThan(0);
        });

        it("Should create multiple posts", async function () {
            await socialPlatform.connect(creator).createPost("QmTest1", 0);
            await socialPlatform.connect(creator).createPost("QmTest2", 1);
            await socialPlatform.connect(user1).createPost("QmTest3", 2);

            expect(await socialPlatform.getTotalPosts()).to.equal(3);
            expect(await contentNFT.balanceOf(creator.address)).to.equal(2);
            expect(await contentNFT.balanceOf(user1.address)).to.equal(1);

            const userPosts = await socialPlatform.getUserPosts(creator.address);
            expect(userPosts).to.have.length(2);
            expect(userPosts[0]).to.equal(1);
            expect(userPosts[1]).to.equal(2);
        });

        it("Should revert with empty content hash", async function () {
            await expect(
                socialPlatform.connect(creator).createPost("", 0)
            ).to.be.revertedWith("SocialPlatform: content hash cannot be empty");
        });

        it("Should emit PostCreated and RewardDistributed events", async function () {
            await expect(socialPlatform.connect(creator).createPost("QmTest123", 0))
                .to.emit(socialPlatform, "PostCreated")
                .withArgs(1, creator.address, "QmTest123", 0)
                .and.to.emit(socialPlatform, "RewardDistributed")
                .withArgs(creator.address, POST_REWARD, "Post creation");
        });
    });

    describe("Post Engagement", function () {
        beforeEach(async function () {
            // Create a post to engage with
            await socialPlatform.connect(creator).createPost("QmTest123", 0);
        });

        it("Should allow users to like a post", async function () {
            const postId = 1;
            const engagementType = 0; // LIKE

            await socialPlatform.connect(user1).engageWithPost(postId, engagementType);

            // Check engagement was recorded
            const post = await socialPlatform.getPost(postId);
            expect(post.engagementScore).to.equal(1);

            // Check engagement counts
            const [likes, shares, comments] = await socialPlatform.getPostEngagementCounts(postId);
            expect(likes).to.equal(1);
            expect(shares).to.equal(0);
            expect(comments).to.equal(0);

            // Check total engagements
            expect(await socialPlatform.getPostTotalEngagements(postId)).to.equal(1);

            // Check user engagement status
            expect(await socialPlatform.hasUserEngaged(postId, user1.address)).to.be.true;

            // Check rewards were distributed
            expect(await platformToken.balanceOf(user1.address)).to.equal(ENGAGEMENT_REWARD);
            expect(await platformToken.balanceOf(creator.address)).to.equal(POST_REWARD + ENGAGEMENT_REWARD);
        });

        it("Should allow users to share a post with higher rewards", async function () {
            const postId = 1;
            const engagementType = 1; // SHARE
            const shareReward = ENGAGEMENT_REWARD * 2n;

            await socialPlatform.connect(user1).engageWithPost(postId, engagementType);

            // Check engagement counts
            const [likes, shares, comments] = await socialPlatform.getPostEngagementCounts(postId);
            expect(likes).to.equal(0);
            expect(shares).to.equal(1);
            expect(comments).to.equal(0);

            // Check higher rewards for shares
            expect(await platformToken.balanceOf(user1.address)).to.equal(shareReward);
            expect(await platformToken.balanceOf(creator.address)).to.equal(POST_REWARD + shareReward);
        });

        it("Should allow users to comment with highest rewards", async function () {
            const postId = 1;
            const engagementType = 2; // COMMENT
            const commentReward = ENGAGEMENT_REWARD * 3n;

            await socialPlatform.connect(user1).engageWithPost(postId, engagementType);

            // Check engagement counts
            const [likes, shares, comments] = await socialPlatform.getPostEngagementCounts(postId);
            expect(likes).to.equal(0);
            expect(shares).to.equal(0);
            expect(comments).to.equal(1);

            // Check highest rewards for comments
            expect(await platformToken.balanceOf(user1.address)).to.equal(commentReward);
            expect(await platformToken.balanceOf(creator.address)).to.equal(POST_REWARD + commentReward);
        });

        it("Should prevent double engagement from same user", async function () {
            const postId = 1;
            
            await socialPlatform.connect(user1).engageWithPost(postId, 0);
            
            await expect(
                socialPlatform.connect(user1).engageWithPost(postId, 1)
            ).to.be.revertedWith("SocialPlatform: already engaged with this post");
        });

        it("Should prevent self-engagement", async function () {
            const postId = 1;
            
            await expect(
                socialPlatform.connect(creator).engageWithPost(postId, 0)
            ).to.be.revertedWith("SocialPlatform: cannot engage with own post");
        });

        it("Should revert for non-existent post", async function () {
            await expect(
                socialPlatform.connect(user1).engageWithPost(999, 0)
            ).to.be.revertedWith("SocialPlatform: post does not exist");
        });

        it("Should emit PostEngagement and RewardDistributed events", async function () {
            const postId = 1;
            const engagementType = 0; // LIKE

            await expect(socialPlatform.connect(user1).engageWithPost(postId, engagementType))
                .to.emit(socialPlatform, "PostEngagement")
                .withArgs(postId, user1.address, engagementType)
                .and.to.emit(socialPlatform, "RewardDistributed")
                .withArgs(user1.address, ENGAGEMENT_REWARD, "Post engagement")
                .and.to.emit(socialPlatform, "RewardDistributed")
                .withArgs(creator.address, ENGAGEMENT_REWARD, "Content engagement reward");
        });
    });

    describe("Viral Content and Bonus Rewards", function () {
        let additionalSigners: SignerWithAddress[];

        beforeEach(async function () {
            await socialPlatform.connect(creator).createPost("QmViralTest", 0);
            
            // Get additional signers for viral testing
            const allSigners = await ethers.getSigners();
            additionalSigners = allSigners.slice(5, 15); // Get 10 additional signers
        });

        it("Should detect viral content", async function () {
            const postId = 1;
            
            // Initially not viral
            expect(await socialPlatform.isPostViral(postId)).to.be.false;
            
            // Add engagements to reach viral threshold (need 10 unique users)
            const signers = [user1, user2, user3, owner, ...additionalSigners.slice(0, 6)];
            for (let i = 0; i < VIRAL_THRESHOLD; i++) {
                await socialPlatform.connect(signers[i]).engageWithPost(postId, 0);
            }
            
            // Should be viral now
            expect(await socialPlatform.isPostViral(postId)).to.be.true;
        });

        it("Should give viral bonus rewards to creator", async function () {
            const postId = 1;
            
            // Add 9 engagements to get close to viral threshold
            const signers = [user1, user2, user3, owner, ...additionalSigners.slice(0, 5)];
            for (let i = 0; i < 9; i++) {
                await socialPlatform.connect(signers[i]).engageWithPost(postId, 0);
            }
            
            const creatorBalanceBefore = await platformToken.balanceOf(creator.address);
            
            // This 10th engagement should trigger viral bonus
            await socialPlatform.connect(additionalSigners[5]).engageWithPost(postId, 0);
            
            const creatorBalanceAfter = await platformToken.balanceOf(creator.address);
            const viralBonus = ENGAGEMENT_REWARD * 2n; // 2x multiplier
            
            expect(creatorBalanceAfter - creatorBalanceBefore).to.equal(viralBonus);
        });

        it("Should give normal rewards before viral threshold", async function () {
            const postId = 1;
            
            const creatorBalanceBefore = await platformToken.balanceOf(creator.address);
            
            // Single engagement before viral threshold
            await socialPlatform.connect(user1).engageWithPost(postId, 0);
            
            const creatorBalanceAfter = await platformToken.balanceOf(creator.address);
            
            expect(creatorBalanceAfter - creatorBalanceBefore).to.equal(ENGAGEMENT_REWARD);
        });
    });

    describe("Top Posts and Analytics", function () {
        beforeEach(async function () {
            // Create multiple posts with different engagement levels
            await socialPlatform.connect(creator).createPost("QmPost1", 0);
            await socialPlatform.connect(creator).createPost("QmPost2", 0);
            await socialPlatform.connect(creator).createPost("QmPost3", 0);
            
            // Add different levels of engagement
            // Post 1: 3 engagements
            await socialPlatform.connect(user1).engageWithPost(1, 0);
            await socialPlatform.connect(user2).engageWithPost(1, 0);
            await socialPlatform.connect(user3).engageWithPost(1, 0);
            
            // Post 2: 1 engagement
            await socialPlatform.connect(user1).engageWithPost(2, 0);
            
            // Post 3: 2 engagements
            await socialPlatform.connect(user1).engageWithPost(3, 0);
            await socialPlatform.connect(user2).engageWithPost(3, 0);
        });

        it("Should return top posts in correct order", async function () {
            const topPosts = await socialPlatform.getTopPosts(3);
            
            expect(topPosts).to.have.length(3);
            expect(topPosts[0]).to.equal(1); // Most engaged
            expect(topPosts[1]).to.equal(3); // Second most engaged
            expect(topPosts[2]).to.equal(2); // Least engaged
        });

        it("Should limit top posts correctly", async function () {
            const topPosts = await socialPlatform.getTopPosts(2);
            expect(topPosts).to.have.length(2);
        });

        it("Should revert with invalid limit", async function () {
            await expect(socialPlatform.getTopPosts(0)).to.be.revertedWith("SocialPlatform: invalid limit");
            await expect(socialPlatform.getTopPosts(10)).to.be.revertedWith("SocialPlatform: invalid limit");
        });
    });

    describe("Admin Functions", function () {
        it("Should allow admin to update platform token", async function () {
            const newTokenFactory = await ethers.getContractFactory("PlatformToken");
            const newToken = await newTokenFactory.deploy();
            await newToken.waitForDeployment();

            await socialPlatform.connect(owner).updatePlatformToken(await newToken.getAddress());
            expect(await socialPlatform.platformToken()).to.equal(await newToken.getAddress());
        });

        it("Should allow admin to update content NFT", async function () {
            const newNFTFactory = await ethers.getContractFactory("ContentNFT");
            const newNFT = await newNFTFactory.deploy();
            await newNFT.waitForDeployment();

            await socialPlatform.connect(owner).updateContentNFT(await newNFT.getAddress());
            expect(await socialPlatform.contentNFT()).to.equal(await newNFT.getAddress());
        });

        it("Should revert admin functions with invalid addresses", async function () {
            await expect(
                socialPlatform.connect(owner).updatePlatformToken(ethers.ZeroAddress)
            ).to.be.revertedWith("SocialPlatform: invalid platform token address");

            await expect(
                socialPlatform.connect(owner).updateContentNFT(ethers.ZeroAddress)
            ).to.be.revertedWith("SocialPlatform: invalid content NFT address");
        });

        it("Should revert admin functions when called by non-admin", async function () {
            const newTokenFactory = await ethers.getContractFactory("PlatformToken");
            const newToken = await newTokenFactory.deploy();
            await newToken.waitForDeployment();

            await expect(
                socialPlatform.connect(user1).updatePlatformToken(await newToken.getAddress())
            ).to.be.reverted;
        });
    });

    describe("View Functions", function () {
        beforeEach(async function () {
            await socialPlatform.connect(creator).createPost("QmTest123", 0);
            await socialPlatform.connect(user1).engageWithPost(1, 0);
        });

        it("Should return correct post data", async function () {
            const post = await socialPlatform.getPost(1);
            expect(post.id).to.equal(1);
            expect(post.author).to.equal(creator.address);
            expect(post.contentHash).to.equal("QmTest123");
            expect(post.engagementScore).to.equal(1);
        });

        it("Should return user posts", async function () {
            await socialPlatform.connect(creator).createPost("QmTest456", 1);
            
            const userPosts = await socialPlatform.getUserPosts(creator.address);
            expect(userPosts).to.have.length(2);
            expect(userPosts[0]).to.equal(1);
            expect(userPosts[1]).to.equal(2);
        });

        it("Should return engagement counts", async function () {
            const [likes, shares, comments] = await socialPlatform.getPostEngagementCounts(1);
            expect(likes).to.equal(1);
            expect(shares).to.equal(0);
            expect(comments).to.equal(0);
        });

        it("Should return total engagements", async function () {
            expect(await socialPlatform.getPostTotalEngagements(1)).to.equal(1);
        });

        it("Should check user engagement status", async function () {
            expect(await socialPlatform.hasUserEngaged(1, user1.address)).to.be.true;
            expect(await socialPlatform.hasUserEngaged(1, user2.address)).to.be.false;
        });

        it("Should revert view functions for non-existent posts", async function () {
            await expect(socialPlatform.getPost(999)).to.be.revertedWith("SocialPlatform: post does not exist");
            await expect(socialPlatform.getPostEngagementCounts(999)).to.be.revertedWith("SocialPlatform: post does not exist");
            await expect(socialPlatform.getPostTotalEngagements(999)).to.be.revertedWith("SocialPlatform: post does not exist");
            await expect(socialPlatform.isPostViral(999)).to.be.revertedWith("SocialPlatform: post does not exist");
        });
    });

    describe("Integration with ContentNFT", function () {
        it("Should mint NFT with correct metadata when creating post", async function () {
            await socialPlatform.connect(creator).createPost("QmTest123", 0);
            
            const metadata = await contentNFT.getContentMetadata(1);
            expect(metadata.contentHash).to.equal("QmTest123");
            expect(metadata.creator).to.equal(creator.address);
            expect(metadata.stakeable).to.be.true;
            expect(metadata.royaltyPercentage).to.equal(500); // 5%
        });

        it("Should handle different post types correctly", async function () {
            await socialPlatform.connect(creator).createPost("QmImage", 1); // IMAGE
            await socialPlatform.connect(creator).createPost("QmVideo", 2); // VIDEO
            await socialPlatform.connect(creator).createPost("QmAudio", 3); // AUDIO
            
            const post1 = await socialPlatform.getPost(1);
            const post2 = await socialPlatform.getPost(2);
            const post3 = await socialPlatform.getPost(3);
            
            expect(post1.postType).to.equal(1);
            expect(post2.postType).to.equal(2);
            expect(post3.postType).to.equal(3);
        });
    });
});