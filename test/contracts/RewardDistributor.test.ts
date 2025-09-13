import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import {
    RewardDistributor,
    PlatformToken,
    StakingManager,
    ContentNFT
} from "../../typechain-types";

describe("RewardDistributor", function () {
    let rewardDistributor: RewardDistributor;
    let platformToken: PlatformToken;
    let stakingManager: StakingManager;
    let contentNFT: ContentNFT;
    
    let owner: SignerWithAddress;
    let admin: SignerWithAddress;
    let minter: SignerWithAddress;
    let creator: SignerWithAddress;
    let curator: SignerWithAddress;
    let user1: SignerWithAddress;
    let user2: SignerWithAddress;
    
    const ADMIN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("ADMIN_ROLE"));
    const MINTER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("MINTER_ROLE"));
    
    beforeEach(async function () {
        [owner, admin, minter, creator, curator, user1, user2] = await ethers.getSigners();
        
        // Deploy PlatformToken
        const PlatformTokenFactory = await ethers.getContractFactory("PlatformToken");
        platformToken = await PlatformTokenFactory.deploy();
        await platformToken.waitForDeployment();
        
        // Deploy ContentNFT
        const ContentNFTFactory = await ethers.getContractFactory("ContentNFT");
        contentNFT = await ContentNFTFactory.deploy();
        await contentNFT.waitForDeployment();
        
        // Deploy StakingManager
        const StakingManagerFactory = await ethers.getContractFactory("StakingManager");
        stakingManager = await StakingManagerFactory.deploy(
            await platformToken.getAddress(),
            await contentNFT.getAddress()
        );
        await stakingManager.waitForDeployment();
        
        // Deploy RewardDistributor
        const RewardDistributorFactory = await ethers.getContractFactory("RewardDistributor");
        rewardDistributor = await RewardDistributorFactory.deploy(
            await platformToken.getAddress(),
            await stakingManager.getAddress()
        );
        await rewardDistributor.waitForDeployment();
        
        // Grant roles
        await platformToken.grantRole(ADMIN_ROLE, admin.address);
        await platformToken.grantRole(MINTER_ROLE, minter.address);
        await platformToken.grantRole(MINTER_ROLE, await rewardDistributor.getAddress());
        
        await rewardDistributor.grantRole(ADMIN_ROLE, admin.address);
        await rewardDistributor.grantRole(MINTER_ROLE, minter.address);
    });
    
    describe("Deployment", function () {
        it("Should set the correct platform token", async function () {
            expect(await rewardDistributor.platformToken()).to.equal(await platformToken.getAddress());
        });
        
        it("Should set the correct staking manager", async function () {
            expect(await rewardDistributor.stakingManager()).to.equal(await stakingManager.getAddress());
        });
        
        it("Should initialize default reward configurations", async function () {
            const engagementConfig = await rewardDistributor.getRewardConfig(0); // ENGAGEMENT
            expect(engagementConfig.baseReward).to.equal(ethers.parseEther("10"));
            expect(engagementConfig.multiplier).to.equal(150);
            expect(engagementConfig.maxReward).to.equal(ethers.parseEther("1000"));
            expect(engagementConfig.active).to.be.true;
        });
    });
    
    describe("Configuration Management", function () {
        it("Should allow admin to set reward config", async function () {
            const baseReward = ethers.parseEther("50");
            const multiplier = 200;
            const maxReward = ethers.parseEther("2000");
            
            await rewardDistributor.connect(admin).setRewardConfig(
                0, // ENGAGEMENT
                baseReward,
                multiplier,
                maxReward
            );
            
            const config = await rewardDistributor.getRewardConfig(0);
            expect(config.baseReward).to.equal(baseReward);
            expect(config.multiplier).to.equal(multiplier);
            expect(config.maxReward).to.equal(maxReward);
        });
        
        it("Should emit RewardConfigUpdated event", async function () {
            const baseReward = ethers.parseEther("50");
            const multiplier = 200;
            const maxReward = ethers.parseEther("2000");
            
            await expect(
                rewardDistributor.connect(admin).setRewardConfig(0, baseReward, multiplier, maxReward)
            ).to.emit(rewardDistributor, "RewardConfigUpdated")
             .withArgs(0, baseReward, multiplier, maxReward);
        });
        
        it("Should reject invalid reward config", async function () {
            await expect(
                rewardDistributor.connect(admin).setRewardConfig(0, 0, 150, ethers.parseEther("1000"))
            ).to.be.revertedWith("RewardDistributor: base reward must be positive");
            
            await expect(
                rewardDistributor.connect(admin).setRewardConfig(0, ethers.parseEther("10"), 50, ethers.parseEther("1000"))
            ).to.be.revertedWith("RewardDistributor: multiplier must be at least 1x");
        });
    });
    
    describe("Engagement Reward Distribution", function () {
        it("Should calculate engagement rewards correctly", async function () {
            const engagementType = 1; // SHARE
            const engagementScore = 10;
            
            const [creatorReward, curatorReward] = await rewardDistributor.calculateEngagementReward(
                engagementType,
                engagementScore,
                creator.address,
                curator.address
            );
            
            // Base share reward is 5 tokens
            // Score multiplier: (10 * 10 + 100) / 100 = 2x
            // Base reward after score: 5 * 2 = 10 tokens
            // Creator reward: 10 * 1.5 = 15 tokens
            // Curator reward: 10 * 1.1 = 11 tokens
            expect(creatorReward).to.equal(ethers.parseEther("15"));
            expect(curatorReward).to.equal(ethers.parseEther("11"));
        });
        
        it("Should distribute engagement rewards", async function () {
            const postId = 1;
            const engagementType = 0; // LIKE
            const engagementScore = 5;
            
            const creatorInitialBalance = await platformToken.balanceOf(creator.address);
            const curatorInitialBalance = await platformToken.balanceOf(curator.address);
            
            await rewardDistributor.connect(minter).distributeEngagementReward(
                postId,
                creator.address,
                curator.address,
                engagementType,
                engagementScore
            );
            
            const creatorFinalBalance = await platformToken.balanceOf(creator.address);
            const curatorFinalBalance = await platformToken.balanceOf(curator.address);
            
            expect(creatorFinalBalance).to.be.gt(creatorInitialBalance);
            expect(curatorFinalBalance).to.be.gt(curatorInitialBalance);
        });
    });
    
    describe("Staking Reward Distribution", function () {
        it("Should calculate staking rewards correctly", async function () {
            const stakedAmount = ethers.parseEther("1000");
            const stakingDuration = 365 * 24 * 60 * 60; // 1 year
            const poolId = 1;
            
            const reward = await rewardDistributor.calculateStakingReward(
                stakedAmount,
                stakingDuration,
                poolId
            );
            
            // Base reward: (1000 * 10 * 365*24*60*60) / (100 * 365*24*60*60) = 100 tokens
            // With bonus multiplier: 100 * 1.25 = 125 tokens
            // With lock period bonus (>30 days): 125 + (125 * 0.2) = 150 tokens
            expect(reward).to.equal(ethers.parseEther("150"));
        });
        
        it("Should distribute staking rewards", async function () {
            const stakedAmount = ethers.parseEther("500");
            const stakingDuration = 30 * 24 * 60 * 60; // 30 days
            const poolId = 1;
            
            const initialBalance = await platformToken.balanceOf(user1.address);
            
            await rewardDistributor.connect(minter).distributeStakingReward(
                user1.address,
                poolId,
                stakedAmount,
                stakingDuration
            );
            
            const finalBalance = await platformToken.balanceOf(user1.address);
            expect(finalBalance).to.be.gt(initialBalance);
        });
        
        it("Should handle zero staking duration", async function () {
            const stakedAmount = ethers.parseEther("1000");
            const stakingDuration = 0;
            const poolId = 1;
            
            const reward = await rewardDistributor.calculateStakingReward(
                stakedAmount,
                stakingDuration,
                poolId
            );
            
            expect(reward).to.equal(0);
        });
    });
    
    describe("Compound Interest Calculations", function () {
        it("Should calculate compound interest correctly", async function () {
            const principal = ethers.parseEther("1000");
            const rate = 10; // 10% APY
            const timeElapsed = 365 * 24 * 60 * 60; // 1 year
            const compoundFrequency = 12; // Monthly
            
            const compoundedAmount = await rewardDistributor.calculateCompoundInterest(
                principal,
                rate,
                timeElapsed,
                compoundFrequency
            );
            
            // Should be approximately 1104.7 tokens (monthly compounding)
            expect(compoundedAmount).to.be.gt(principal);
            expect(compoundedAmount).to.be.lt(ethers.parseEther("1200")); // Reasonable upper bound
        });
        
        it("Should compound staking rewards", async function () {
            const principal = ethers.parseEther("1000");
            const timeElapsed = 365 * 24 * 60 * 60; // 1 year
            const poolId = 1;
            
            const initialBalance = await platformToken.balanceOf(user1.address);
            
            await rewardDistributor.connect(minter).compoundStakingRewards(
                user1.address,
                poolId,
                principal,
                timeElapsed
            );
            
            const finalBalance = await platformToken.balanceOf(user1.address);
            expect(finalBalance).to.be.gt(initialBalance);
        });
    });
    
    describe("Access Control", function () {
        it("Should only allow minters to distribute rewards", async function () {
            await expect(
                rewardDistributor.connect(user1).distributeEngagementReward(
                    1,
                    creator.address,
                    curator.address,
                    0,
                    5
                )
            ).to.be.reverted;
        });
        
        it("Should only allow admins to set configurations", async function () {
            await expect(
                rewardDistributor.connect(user1).setRewardConfig(0, ethers.parseEther("50"), 200, ethers.parseEther("2000"))
            ).to.be.reverted;
        });
    });
    
    describe("Edge Cases", function () {
        it("Should handle zero engagement score", async function () {
            const [creatorReward, curatorReward] = await rewardDistributor.calculateEngagementReward(
                0, // LIKE
                0, // Zero engagement score
                creator.address,
                curator.address
            );
            
            // Should still give base rewards
            expect(creatorReward).to.be.gt(0);
            expect(curatorReward).to.be.gt(0);
        });
        
        it("Should handle very large numbers without overflow", async function () {
            const largeAmount = ethers.parseEther("1000000"); // 1M tokens
            const longDuration = 10 * 365 * 24 * 60 * 60; // 10 years
            
            const reward = await rewardDistributor.calculateStakingReward(
                largeAmount,
                longDuration,
                1
            );
            
            // Should be capped at max reward
            const maxReward = ethers.parseEther("10000");
            expect(reward).to.equal(maxReward);
        });
        
        it("Should handle invalid engagement types gracefully", async function () {
            const [creatorReward, curatorReward] = await rewardDistributor.calculateEngagementReward(
                999, // Invalid engagement type
                10,
                creator.address,
                curator.address
            );
            
            expect(creatorReward).to.equal(0);
            expect(curatorReward).to.equal(0);
        });
    });
});