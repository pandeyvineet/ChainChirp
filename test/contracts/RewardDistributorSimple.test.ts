import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { RewardDistributor, PlatformToken, StakingManager, ContentNFT } from "../../typechain-types";

describe("RewardDistributor Simple Tests", function () {
    let rewardDistributor: RewardDistributor;
    let platformToken: PlatformToken;
    let stakingManager: StakingManager;
    let contentNFT: ContentNFT;
    let owner: SignerWithAddress;
    let admin: SignerWithAddress;
    let minter: SignerWithAddress;
    let creator: SignerWithAddress;
    let curator: SignerWithAddress;

    const ADMIN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("ADMIN_ROLE"));
    const MINTER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("MINTER_ROLE"));

    beforeEach(async function () {
        [owner, admin, minter, creator, curator] = await ethers.getSigners();

        // Deploy contracts
        const PlatformTokenFactory = await ethers.getContractFactory("PlatformToken");
        platformToken = await PlatformTokenFactory.deploy();
        await platformToken.waitForDeployment();

        const ContentNFTFactory = await ethers.getContractFactory("ContentNFT");
        contentNFT = await ContentNFTFactory.deploy();
        await contentNFT.waitForDeployment();

        const StakingManagerFactory = await ethers.getContractFactory("StakingManager");
        stakingManager = await StakingManagerFactory.deploy();
        await stakingManager.waitForDeployment();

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
        it("Should deploy successfully", async function () {
            expect(await rewardDistributor.platformToken()).to.equal(await platformToken.getAddress());
            expect(await rewardDistributor.stakingManager()).to.equal(await stakingManager.getAddress());
        });

        it("Should initialize default configurations", async function () {
            const engagementConfig = await rewardDistributor.getRewardConfig(0); // ENGAGEMENT
            expect(engagementConfig.baseReward).to.equal(ethers.parseEther("10"));
            expect(engagementConfig.multiplier).to.equal(150);
            expect(engagementConfig.active).to.be.true;
        });
    });

    describe("Configuration", function () {
        it("Should allow admin to update reward config", async function () {
            const baseReward = ethers.parseEther("50");
            const multiplier = 200;
            const maxReward = ethers.parseEther("2000");

            await rewardDistributor.connect(admin).setRewardConfig(0, baseReward, multiplier, maxReward);

            const config = await rewardDistributor.getRewardConfig(0);
            expect(config.baseReward).to.equal(baseReward);
            expect(config.multiplier).to.equal(multiplier);
            expect(config.maxReward).to.equal(maxReward);
        });

        it("Should reject invalid configurations", async function () {
            await expect(
                rewardDistributor.connect(admin).setRewardConfig(0, 0, 150, ethers.parseEther("1000"))
            ).to.be.revertedWith("RewardDistributor: base reward must be positive");
        });
    });

    describe("Engagement Rewards", function () {
        it("Should calculate engagement rewards correctly", async function () {
            const [creatorReward, curatorReward] = await rewardDistributor.calculateEngagementReward(
                1, // SHARE
                10, // engagement score
                creator.address,
                curator.address
            );

            expect(creatorReward).to.be.gt(0);
            expect(curatorReward).to.be.gt(0);
            expect(creatorReward).to.equal(ethers.parseEther("15")); // 5 * 2 * 1.5
            expect(curatorReward).to.equal(ethers.parseEther("11")); // 5 * 2 * 1.1
        });

        it("Should distribute engagement rewards", async function () {
            const creatorInitialBalance = await platformToken.balanceOf(creator.address);
            const curatorInitialBalance = await platformToken.balanceOf(curator.address);

            await rewardDistributor.connect(minter).distributeEngagementReward(
                1, // postId
                creator.address,
                curator.address,
                0, // LIKE
                5 // engagement score
            );

            const creatorFinalBalance = await platformToken.balanceOf(creator.address);
            const curatorFinalBalance = await platformToken.balanceOf(curator.address);

            expect(creatorFinalBalance).to.be.gt(creatorInitialBalance);
            expect(curatorFinalBalance).to.be.gt(curatorInitialBalance);
        });
    });

    describe("Staking Rewards", function () {
        it("Should calculate staking rewards correctly", async function () {
            const stakedAmount = ethers.parseEther("1000");
            const stakingDuration = 365 * 24 * 60 * 60; // 1 year
            const poolId = 1;

            const reward = await rewardDistributor.calculateStakingReward(
                stakedAmount,
                stakingDuration,
                poolId
            );

            expect(reward).to.equal(ethers.parseEther("150")); // Expected calculation result
        });

        it("Should distribute staking rewards", async function () {
            const initialBalance = await platformToken.balanceOf(creator.address);

            await rewardDistributor.connect(minter).distributeStakingReward(
                creator.address,
                1, // poolId
                ethers.parseEther("500"),
                30 * 24 * 60 * 60 // 30 days
            );

            const finalBalance = await platformToken.balanceOf(creator.address);
            expect(finalBalance).to.be.gt(initialBalance);
        });
    });

    describe("Compound Interest", function () {
        it("Should calculate compound interest", async function () {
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

            expect(compoundedAmount).to.be.gt(principal);
            expect(compoundedAmount).to.be.lt(ethers.parseEther("1200")); // Reasonable upper bound
        });

        it("Should compound staking rewards", async function () {
            const initialBalance = await platformToken.balanceOf(creator.address);

            await rewardDistributor.connect(minter).compoundStakingRewards(
                creator.address,
                1, // poolId
                ethers.parseEther("1000"),
                365 * 24 * 60 * 60 // 1 year
            );

            const finalBalance = await platformToken.balanceOf(creator.address);
            expect(finalBalance).to.be.gt(initialBalance);
        });
    });

    describe("Access Control", function () {
        it("Should only allow minters to distribute rewards", async function () {
            await expect(
                rewardDistributor.connect(creator).distributeEngagementReward(
                    1, creator.address, curator.address, 0, 5
                )
            ).to.be.reverted;
        });

        it("Should only allow admins to set configurations", async function () {
            await expect(
                rewardDistributor.connect(creator).setRewardConfig(0, ethers.parseEther("50"), 200, ethers.parseEther("2000"))
            ).to.be.reverted;
        });
    });
});