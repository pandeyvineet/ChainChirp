import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

describe("StakingManager", function () {
    let stakingManager: any;
    let platformToken: any;
    let owner: SignerWithAddress;
    let operator: SignerWithAddress;
    let user1: SignerWithAddress;
    let user2: SignerWithAddress;

    beforeEach(async function () {
        [owner, operator, user1, user2] = await ethers.getSigners();

        // Deploy PlatformToken
        const PlatformTokenFactory = await ethers.getContractFactory("PlatformToken");
        platformToken = await PlatformTokenFactory.deploy();
        await platformToken.waitForDeployment();

        // Deploy StakingManager
        const StakingManagerFactory = await ethers.getContractFactory("StakingManager");
        stakingManager = await StakingManagerFactory.deploy();
        await stakingManager.waitForDeployment();

        // Grant operator role
        const OPERATOR_ROLE = await stakingManager.OPERATOR_ROLE();
        await stakingManager.grantRole(OPERATOR_ROLE, operator.address);

        // Mint tokens to users for testing
        await platformToken.mint(user1.address, ethers.parseEther("10000"));
        await platformToken.mint(user2.address, ethers.parseEther("10000"));
        
        // Approve staking manager to spend tokens
        await platformToken.connect(user1).approve(await stakingManager.getAddress(), ethers.parseEther("10000"));
        await platformToken.connect(user2).approve(await stakingManager.getAddress(), ethers.parseEther("10000"));
    });

    describe("Deployment", function () {
        it("Should initialize with zero pools", async function () {
            expect(await stakingManager.getTotalPools()).to.equal(0);
        });

        it("Should set deployer as admin", async function () {
            const ADMIN_ROLE = await stakingManager.ADMIN_ROLE();
            expect(await stakingManager.hasRole(ADMIN_ROLE, owner.address)).to.be.true;
        });
    });

    describe("Pool Creation", function () {
        it("Should create a staking pool", async function () {
            const rewardRate = 1000; // 10% APY (in basis points)
            const lockPeriod = 30 * 24 * 60 * 60; // 30 days

            await stakingManager.connect(operator).createERC20Pool(
                await platformToken.getAddress(),
                0, // RewardType.TIME_BASED
                rewardRate,
                lockPeriod,
                1000 // BASE_MULTIPLIER
            );

            expect(await stakingManager.getTotalPools()).to.equal(1);

            const pool = await stakingManager.getStakePool(1);
            expect(pool.poolId).to.equal(1);
            expect(pool.stakingToken).to.equal(await platformToken.getAddress());
            expect(pool.rewardRate).to.equal(rewardRate);
            expect(pool.lockPeriod).to.equal(lockPeriod);
            expect(pool.totalStaked).to.equal(0);
            expect(pool.active).to.be.true;
        });

        it("Should prevent non-operator from creating pools", async function () {
            await expect(
                stakingManager.connect(user1).createERC20Pool(
                    await platformToken.getAddress(),
                    0, // RewardType.TIME_BASED
                    1000,
                    30 * 24 * 60 * 60,
                    1000 // BASE_MULTIPLIER
                )
            ).to.be.revertedWith("BaseContract: caller is not an operator");
        });

        it("Should prevent creating pool with invalid parameters", async function () {
            // Invalid token address
            await expect(
                stakingManager.connect(operator).createERC20Pool(
                    ethers.ZeroAddress,
                    0, // RewardType.TIME_BASED
                    1000,
                    30 * 24 * 60 * 60,
                    1000 // BASE_MULTIPLIER
                )
            ).to.be.revertedWith("StakingManager: invalid staking token");

            // Zero reward rate
            await expect(
                stakingManager.connect(operator).createERC20Pool(
                    await platformToken.getAddress(),
                    0, // RewardType.TIME_BASED
                    0,
                    30 * 24 * 60 * 60,
                    1000 // BASE_MULTIPLIER
                )
            ).to.be.revertedWith("StakingManager: reward rate must be greater than zero");

            // Invalid lock period (too short)
            await expect(
                stakingManager.connect(operator).createERC20Pool(
                    await platformToken.getAddress(),
                    0, // RewardType.TIME_BASED
                    1000,
                    60, // 1 minute
                    1000 // BASE_MULTIPLIER
                )
            ).to.be.revertedWith("StakingManager: invalid lock period");

            // Invalid lock period (too long)
            await expect(
                stakingManager.connect(operator).createERC20Pool(
                    await platformToken.getAddress(),
                    0, // RewardType.TIME_BASED
                    1000,
                    366 * 24 * 60 * 60, // More than 365 days
                    1000 // BASE_MULTIPLIER
                )
            ).to.be.revertedWith("StakingManager: invalid lock period");
        });

        it("Should emit StakePoolCreated event", async function () {
            const rewardRate = 1000;
            const lockPeriod = 30 * 24 * 60 * 60;

            await expect(
                stakingManager.connect(operator).createERC20Pool(
                    await platformToken.getAddress(),
                    0, // RewardType.TIME_BASED
                    rewardRate,
                    lockPeriod,
                    1000 // BASE_MULTIPLIER
                )
            ).to.emit(stakingManager, "StakePoolCreated")
             .withArgs(1, await platformToken.getAddress(), 0, rewardRate, lockPeriod); // Updated with PoolType.ERC20
        });
    });

    describe("Staking", function () {
        beforeEach(async function () {
            // Create a staking pool
            await stakingManager.connect(operator).createERC20Pool(
                await platformToken.getAddress(),
                0, // RewardType.TIME_BASED
                1000, // 10% APY
                30 * 24 * 60 * 60, // 30 days
                1000 // BASE_MULTIPLIER
            );
        });

        it("Should allow user to stake tokens", async function () {
            const stakeAmount = ethers.parseEther("1000");
            const initialBalance = await platformToken.balanceOf(user1.address);

            await stakingManager.connect(user1).stake(1, stakeAmount);

            // Check user's token balance decreased
            expect(await platformToken.balanceOf(user1.address)).to.equal(initialBalance - stakeAmount);

            // Check user stake was recorded
            const userStake = await stakingManager.getUserStake(user1.address, 1);
            expect(userStake.amount).to.equal(stakeAmount);
            expect(userStake.poolId).to.equal(1);

            // Check pool total staked increased
            const pool = await stakingManager.getStakePool(1);
            expect(pool.totalStaked).to.equal(stakeAmount);

            // Check user pool IDs
            const userPoolIds = await stakingManager.getUserPoolIds(user1.address);
            expect(userPoolIds).to.have.length(1);
            expect(userPoolIds[0]).to.equal(1);
        });

        it("Should prevent staking in non-existent pool", async function () {
            await expect(
                stakingManager.connect(user1).stake(999, ethers.parseEther("1000"))
            ).to.be.revertedWith("StakingManager: pool does not exist");
        });

        it("Should prevent staking zero amount", async function () {
            await expect(
                stakingManager.connect(user1).stake(1, 0)
            ).to.be.revertedWith("StakingManager: amount must be greater than zero");
        });

        it("Should emit Staked event", async function () {
            const stakeAmount = ethers.parseEther("1000");

            await expect(stakingManager.connect(user1).stake(1, stakeAmount))
                .to.emit(stakingManager, "Staked")
                .withArgs(user1.address, 1, stakeAmount);
        });

        it("Should handle multiple stakes in same pool", async function () {
            const firstStake = ethers.parseEther("500");
            const secondStake = ethers.parseEther("300");

            await stakingManager.connect(user1).stake(1, firstStake);
            await stakingManager.connect(user1).stake(1, secondStake);

            const userStake = await stakingManager.getUserStake(user1.address, 1);
            expect(userStake.amount).to.equal(firstStake + secondStake);
        });
    });

    describe("Unstaking", function () {
        beforeEach(async function () {
            // Create pool and stake tokens
            await stakingManager.connect(operator).createERC20Pool(
                await platformToken.getAddress(),
                0, // RewardType.TIME_BASED
                1000,
                1 * 24 * 60 * 60, // 1 day for faster testing
                1000 // BASE_MULTIPLIER
            );
            await stakingManager.connect(user1).stake(1, ethers.parseEther("1000"));
        });

        it("Should prevent unstaking before lock period", async function () {
            await expect(
                stakingManager.connect(user1).unstake(1, ethers.parseEther("500"))
            ).to.be.revertedWith("StakingManager: tokens are still locked");
        });

        it("Should allow unstaking after lock period", async function () {
            // Fast forward time
            await ethers.provider.send("evm_increaseTime", [2 * 24 * 60 * 60]); // 2 days
            await ethers.provider.send("evm_mine", []);

            const unstakeAmount = ethers.parseEther("500");
            const initialBalance = await platformToken.balanceOf(user1.address);

            await stakingManager.connect(user1).unstake(1, unstakeAmount);

            // Check tokens were returned
            expect(await platformToken.balanceOf(user1.address)).to.equal(initialBalance + unstakeAmount);

            // Check user stake was updated
            const userStake = await stakingManager.getUserStake(user1.address, 1);
            expect(userStake.amount).to.equal(ethers.parseEther("500"));
        });

        it("Should prevent unstaking more than staked", async function () {
            await ethers.provider.send("evm_increaseTime", [2 * 24 * 60 * 60]);
            await ethers.provider.send("evm_mine", []);

            await expect(
                stakingManager.connect(user1).unstake(1, ethers.parseEther("2000"))
            ).to.be.revertedWith("StakingManager: insufficient staked amount");
        });

        it("Should emit Unstaked event", async function () {
            await ethers.provider.send("evm_increaseTime", [2 * 24 * 60 * 60]);
            await ethers.provider.send("evm_mine", []);

            const unstakeAmount = ethers.parseEther("500");

            await expect(stakingManager.connect(user1).unstake(1, unstakeAmount))
                .to.emit(stakingManager, "Unstaked")
                .withArgs(user1.address, 1, unstakeAmount);
        });
    });

    describe("Reward Calculation", function () {
        beforeEach(async function () {
            await stakingManager.connect(operator).createERC20Pool(
                await platformToken.getAddress(),
                0, // RewardType.TIME_BASED
                1000, // 10% APY
                1 * 24 * 60 * 60, // 1 day
                1000 // BASE_MULTIPLIER
            );
            await stakingManager.connect(user1).stake(1, ethers.parseEther("1000"));
        });

        it("Should calculate rewards correctly", async function () {
            // Fast forward 30 days
            await ethers.provider.send("evm_increaseTime", [30 * 24 * 60 * 60]);
            await ethers.provider.send("evm_mine", []);

            const rewards = await stakingManager.calculateRewards(user1.address, 1);
            
            // Expected: 1000 tokens * 10% APY * (30/365) days ≈ 8.22 tokens
            const expectedRewards = ethers.parseEther("1000") * BigInt(1000) * BigInt(30 * 24 * 60 * 60) / 
                                   (BigInt(365 * 24 * 60 * 60) * BigInt(1000000000000000000)); // REWARD_PRECISION
            
            expect(rewards).to.be.closeTo(expectedRewards, ethers.parseEther("0.1"));
        });

        it("Should return zero rewards for non-staker", async function () {
            const rewards = await stakingManager.calculateRewards(user2.address, 1);
            expect(rewards).to.equal(0);
        });
    });

    describe("Reward Claiming", function () {
        beforeEach(async function () {
            await stakingManager.connect(operator).createERC20Pool(
                await platformToken.getAddress(),
                0, // RewardType.TIME_BASED
                1000,
                1 * 24 * 60 * 60,
                1000 // BASE_MULTIPLIER
            );
            await stakingManager.connect(user1).stake(1, ethers.parseEther("1000"));
            
            // Mint reward tokens to staking contract
            await platformToken.mint(await stakingManager.getAddress(), ethers.parseEther("10000"));
        });

        it("Should allow claiming rewards", async function () {
            // Fast forward time to accumulate rewards
            await ethers.provider.send("evm_increaseTime", [30 * 24 * 60 * 60]);
            await ethers.provider.send("evm_mine", []);

            const initialBalance = await platformToken.balanceOf(user1.address);
            const expectedRewards = await stakingManager.calculateRewards(user1.address, 1);

            await stakingManager.connect(user1).claimRewards(1);

            const finalBalance = await platformToken.balanceOf(user1.address);
            expect(finalBalance - initialBalance).to.be.closeTo(expectedRewards, ethers.parseEther("0.1"));
        });

        it("Should prevent claiming with no stake", async function () {
            await expect(
                stakingManager.connect(user2).claimRewards(1)
            ).to.be.revertedWith("StakingManager: no stake in this pool");
        });

        it("Should emit RewardsClaimed event", async function () {
            await ethers.provider.send("evm_increaseTime", [30 * 24 * 60 * 60]);
            await ethers.provider.send("evm_mine", []);

            const expectedRewards = await stakingManager.calculateRewards(user1.address, 1);

            await expect(stakingManager.connect(user1).claimRewards(1))
                .to.emit(stakingManager, "RewardsClaimed")
                .withArgs(user1.address, 1, expectedRewards);
        });
    });

    describe("Admin Functions", function () {
        beforeEach(async function () {
            await stakingManager.connect(operator).createERC20Pool(
                await platformToken.getAddress(),
                0, // RewardType.TIME_BASED
                1000,
                30 * 24 * 60 * 60,
                1000 // BASE_MULTIPLIER
            );
        });

        it("Should allow admin to toggle pool status", async function () {
            await stakingManager.togglePoolStatus(1);
            
            const pool = await stakingManager.getStakePool(1);
            expect(pool.active).to.be.false;

            await stakingManager.togglePoolStatus(1);
            const poolAfter = await stakingManager.getStakePool(1);
            expect(poolAfter.active).to.be.true;
        });

        it("Should prevent non-admin from toggling pool status", async function () {
            await expect(
                stakingManager.connect(user1).togglePoolStatus(1)
            ).to.be.revertedWith("BaseContract: caller is not an admin");
        });

        it("Should allow admin emergency withdraw", async function () {
            await platformToken.mint(await stakingManager.getAddress(), ethers.parseEther("1000"));
            
            const initialBalance = await platformToken.balanceOf(user1.address);
            await stakingManager.emergencyWithdraw(
                await platformToken.getAddress(),
                user1.address,
                ethers.parseEther("500")
            );
            
            const finalBalance = await platformToken.balanceOf(user1.address);
            expect(finalBalance - initialBalance).to.equal(ethers.parseEther("500"));
        });
    });

    describe("NFT Pool Creation", function () {
        let contentNFT: any;

        beforeEach(async function () {
            // Deploy ContentNFT for testing
            const ContentNFTFactory = await ethers.getContractFactory("ContentNFT");
            contentNFT = await ContentNFTFactory.deploy();
            await contentNFT.waitForDeployment();

            // Grant minter role to owner for testing
            const MINTER_ROLE = await contentNFT.MINTER_ROLE();
            await contentNFT.grantRole(MINTER_ROLE, owner.address);
        });

        it("Should create an NFT staking pool", async function () {
            const rewardRate = 2000; // 20% APY
            const lockPeriod = 30 * 24 * 60 * 60; // 30 days
            const baseMultiplier = 1000; // 1x
            const maxMultiplier = 3000; // 3x

            await stakingManager.connect(operator).createNFTPool(
                await contentNFT.getAddress(),
                1, // RewardType.PERFORMANCE_BASED
                rewardRate,
                lockPeriod,
                baseMultiplier,
                maxMultiplier
            );

            expect(await stakingManager.getTotalPools()).to.equal(1);

            const pool = await stakingManager.getStakePool(1);
            expect(pool.poolId).to.equal(1);
            expect(pool.stakingToken).to.equal(await contentNFT.getAddress());
            expect(pool.poolType).to.equal(1); // PoolType.NFT
            expect(pool.rewardType).to.equal(1); // RewardType.PERFORMANCE_BASED
            expect(pool.baseMultiplier).to.equal(baseMultiplier);
            expect(pool.maxMultiplier).to.equal(maxMultiplier);
            expect(pool.active).to.be.true;
        });

        it("Should set default privileges for NFT pools", async function () {
            await stakingManager.connect(operator).createNFTPool(
                await contentNFT.getAddress(),
                0, // RewardType.TIME_BASED
                1000,
                30 * 24 * 60 * 60,
                1000,
                2000
            );

            const privileges = await stakingManager.getPoolPrivileges(1);
            expect(privileges).to.have.length(3);
            expect(privileges).to.include("governance_voting");
            expect(privileges).to.include("early_access");
            expect(privileges).to.include("premium_features");
        });

        it("Should prevent creating NFT pool with invalid parameters", async function () {
            // Invalid max multiplier (too low)
            await expect(
                stakingManager.connect(operator).createNFTPool(
                    await contentNFT.getAddress(),
                    0,
                    1000,
                    30 * 24 * 60 * 60,
                    2000, // base
                    1500  // max < base
                )
            ).to.be.revertedWith("StakingManager: invalid max multiplier");

            // Invalid max multiplier (too high)
            await expect(
                stakingManager.connect(operator).createNFTPool(
                    await contentNFT.getAddress(),
                    0,
                    1000,
                    30 * 24 * 60 * 60,
                    1000,
                    6000 // > MAX_RARITY_MULTIPLIER
                )
            ).to.be.revertedWith("StakingManager: invalid max multiplier");
        });
    });

    describe("NFT Staking", function () {
        let contentNFT: any;
        let tokenId1: number, tokenId2: number;

        beforeEach(async function () {
            // Deploy ContentNFT
            const ContentNFTFactory = await ethers.getContractFactory("ContentNFT");
            contentNFT = await ContentNFTFactory.deploy();
            await contentNFT.waitForDeployment();

            // Grant minter role
            const MINTER_ROLE = await contentNFT.MINTER_ROLE();
            await contentNFT.grantRole(MINTER_ROLE, owner.address);

            // Create NFT pool
            await stakingManager.connect(operator).createNFTPool(
                await contentNFT.getAddress(),
                0, // RewardType.TIME_BASED
                1000,
                1 * 24 * 60 * 60, // 1 day
                1000, // base multiplier
                3000  // max multiplier
            );

            // Mint test NFTs
            const licenseTerms = {
                licenseType: 0, // EXCLUSIVE
                commercial: true,
                derivative: false,
                duration: 0, // perpetual
                price: 0,
                customTerms: ""
            };

            tokenId1 = 1;
            await contentNFT.mintContent(
                user1.address,
                "QmTest1",
                0, // TEXT
                licenseTerms,
                500, // 5% royalty
                true, // stakeable
                200, // rarity
                ["test", "content"]
            );

            tokenId2 = 2;
            await contentNFT.mintContent(
                user1.address,
                "QmTest2",
                1, // IMAGE
                licenseTerms,
                500,
                true,
                800, // higher rarity
                ["test", "image"]
            );

            // Approve staking manager to transfer NFTs
            await contentNFT.connect(user1).setApprovalForAll(await stakingManager.getAddress(), true);
        });

        it("Should allow user to stake NFTs", async function () {
            const tokenIds = [tokenId1, tokenId2];

            await expect(stakingManager.connect(user1).stakeNFT(1, tokenIds))
                .to.emit(stakingManager, "NFTStaked")
                .withArgs(user1.address, 1, tokenIds, anyValue);

            // Check user stake was recorded
            const userStake = await stakingManager.getUserStake(user1.address, 1);
            expect(userStake.nftTokenIds).to.have.length(2);
            expect(userStake.nftTokenIds[0]).to.equal(tokenId1);
            expect(userStake.nftTokenIds[1]).to.equal(tokenId2);
            expect(userStake.totalMultiplier).to.be.greaterThan(1000); // Should have multiplier bonus

            // Check pool total staked increased
            const pool = await stakingManager.getStakePool(1);
            expect(pool.totalStaked).to.equal(2);

            // Check NFT ownership transferred
            expect(await contentNFT.ownerOf(tokenId1)).to.equal(await stakingManager.getAddress());
            expect(await contentNFT.ownerOf(tokenId2)).to.equal(await stakingManager.getAddress());
        });

        it("Should calculate NFT multipliers correctly", async function () {
            const multiplier1 = await stakingManager.calculateNFTMultiplier(tokenId1, await contentNFT.getAddress());
            const multiplier2 = await stakingManager.calculateNFTMultiplier(tokenId2, await contentNFT.getAddress());

            // Higher rarity should have higher multiplier
            expect(multiplier2).to.be.greaterThan(multiplier1);
            
            // Both should be greater than base multiplier due to rarity and content type bonuses
            expect(multiplier1).to.be.greaterThan(1000);
            expect(multiplier2).to.be.greaterThan(1000);
        });

        it("Should prevent staking non-stakeable NFTs", async function () {
            // Mint non-stakeable NFT
            const licenseTerms = {
                licenseType: 0,
                commercial: true,
                derivative: false,
                duration: 0,
                price: 0,
                customTerms: ""
            };

            await contentNFT.mintContent(
                user1.address,
                "QmTest3",
                0, // TEXT
                licenseTerms,
                500,
                false, // NOT stakeable
                100,
                ["test"]
            );

            await expect(
                stakingManager.connect(user1).stakeNFT(1, [3])
            ).to.be.revertedWith("StakingManager: NFT is not stakeable");
        });

        it("Should prevent staking NFTs not owned by user", async function () {
            // Try to stake NFT owned by user1 from user2 account
            await expect(
                stakingManager.connect(user2).stakeNFT(1, [tokenId1])
            ).to.be.revertedWith("StakingManager: not token owner");
        });

        it("Should prevent staking already staked NFTs", async function () {
            // First stake the NFT
            await stakingManager.connect(user1).stakeNFT(1, [tokenId1]);

            // Mint a new NFT for user1
            const licenseTerms = {
                licenseType: 0,
                commercial: true,
                derivative: false,
                duration: 0,
                price: 0,
                customTerms: ""
            };

            await contentNFT.mintContent(
                user1.address,
                "QmTest3",
                0, // TEXT
                licenseTerms,
                500,
                true,
                100,
                ["test"]
            );

            // Manually set the NFT as staked to test the check
            // This simulates the scenario where the mapping shows it's already staked
            // We'll test by trying to stake tokenId1 again, but it should fail because it's already staked
            // Since tokenId1 is already transferred to the contract, we need to test differently
            
            // Let's test by trying to stake the same NFT from a different pool
            await stakingManager.connect(operator).createNFTPool(
                await contentNFT.getAddress(),
                0,
                1000,
                1 * 24 * 60 * 60,
                1000,
                3000
            );

            // Try to stake tokenId1 in the new pool (it's already staked in pool 1)
            await expect(
                stakingManager.connect(user1).stakeNFT(2, [tokenId1])
            ).to.be.revertedWith("StakingManager: not token owner");
        });
    });

    describe("NFT Unstaking", function () {
        let contentNFT: any;
        let tokenId1: number, tokenId2: number;

        beforeEach(async function () {
            // Setup similar to NFT Staking tests
            const ContentNFTFactory = await ethers.getContractFactory("ContentNFT");
            contentNFT = await ContentNFTFactory.deploy();
            await contentNFT.waitForDeployment();

            const MINTER_ROLE = await contentNFT.MINTER_ROLE();
            await contentNFT.grantRole(MINTER_ROLE, owner.address);

            await stakingManager.connect(operator).createNFTPool(
                await contentNFT.getAddress(),
                0,
                1000,
                1 * 24 * 60 * 60,
                1000,
                3000
            );

            const licenseTerms = {
                licenseType: 0,
                commercial: true,
                derivative: false,
                duration: 0,
                price: 0,
                customTerms: ""
            };

            tokenId1 = 1;
            await contentNFT.mintContent(user1.address, "QmTest1", 0, licenseTerms, 500, true, 100, ["test"]);
            tokenId2 = 2;
            await contentNFT.mintContent(user1.address, "QmTest2", 1, licenseTerms, 500, true, 800, ["test"]);

            await contentNFT.connect(user1).setApprovalForAll(await stakingManager.getAddress(), true);
            await stakingManager.connect(user1).stakeNFT(1, [tokenId1, tokenId2]);
        });

        it("Should prevent unstaking before lock period", async function () {
            await expect(
                stakingManager.connect(user1).unstakeNFT(1, [tokenId1])
            ).to.be.revertedWith("StakingManager: tokens are still locked");
        });

        it("Should allow unstaking after lock period", async function () {
            // Fast forward time
            await ethers.provider.send("evm_increaseTime", [2 * 24 * 60 * 60]); // 2 days
            await ethers.provider.send("evm_mine", []);

            await expect(stakingManager.connect(user1).unstakeNFT(1, [tokenId1]))
                .to.emit(stakingManager, "NFTUnstaked")
                .withArgs(user1.address, 1, [tokenId1]);

            // Check NFT ownership returned
            expect(await contentNFT.ownerOf(tokenId1)).to.equal(user1.address);

            // Check user stake updated
            const userStake = await stakingManager.getUserStake(user1.address, 1);
            expect(userStake.nftTokenIds).to.have.length(1);
            expect(userStake.nftTokenIds[0]).to.equal(tokenId2);
        });

        it("Should prevent unstaking NFTs not staked by user", async function () {
            await ethers.provider.send("evm_increaseTime", [2 * 24 * 60 * 60]);
            await ethers.provider.send("evm_mine", []);

            await expect(
                stakingManager.connect(user2).unstakeNFT(1, [tokenId1])
            ).to.be.revertedWith("StakingManager: not your staked NFT");
        });
    });

    describe("Enhanced Reward System", function () {
        beforeEach(async function () {
            // Create different types of pools for testing
            await stakingManager.connect(operator).createERC20Pool(
                await platformToken.getAddress(),
                0, // TIME_BASED
                1000,
                1 * 24 * 60 * 60,
                1000
            );

            await stakingManager.connect(operator).createERC20Pool(
                await platformToken.getAddress(),
                1, // PERFORMANCE_BASED
                1000,
                1 * 24 * 60 * 60,
                1000
            );

            await stakingManager.connect(operator).createERC20Pool(
                await platformToken.getAddress(),
                2, // HYBRID
                1000,
                1 * 24 * 60 * 60,
                1000
            );
        });

        it("Should calculate time-based rewards correctly", async function () {
            await stakingManager.connect(user1).stake(1, ethers.parseEther("1000"));

            // Fast forward 30 days
            await ethers.provider.send("evm_increaseTime", [30 * 24 * 60 * 60]);
            await ethers.provider.send("evm_mine", []);

            const rewards = await stakingManager.calculateRewards(user1.address, 1);
            expect(rewards).to.be.greaterThan(0);
        });

        it("Should handle performance-based rewards", async function () {
            await stakingManager.connect(user1).stake(2, ethers.parseEther("1000"));

            // Update performance score
            await stakingManager.connect(operator).updatePerformanceScore(user1.address, 2, 100);

            // Fast forward time
            await ethers.provider.send("evm_increaseTime", [30 * 24 * 60 * 60]);
            await ethers.provider.send("evm_mine", []);

            const rewards = await stakingManager.calculateRewards(user1.address, 2);
            expect(rewards).to.be.greaterThan(0);
        });

        it("Should emit PerformanceScoreUpdated event", async function () {
            await expect(
                stakingManager.connect(operator).updatePerformanceScore(user1.address, 1, 150)
            ).to.emit(stakingManager, "PerformanceScoreUpdated")
             .withArgs(user1.address, 1, 150);
        });
    });

    describe("Edge Cases and Security", function () {
        let contentNFT: any;

        beforeEach(async function () {
            const ContentNFTFactory = await ethers.getContractFactory("ContentNFT");
            contentNFT = await ContentNFTFactory.deploy();
            await contentNFT.waitForDeployment();

            const MINTER_ROLE = await contentNFT.MINTER_ROLE();
            await contentNFT.grantRole(MINTER_ROLE, owner.address);
        });

        it("Should handle empty NFT array in stakeNFT", async function () {
            await stakingManager.connect(operator).createNFTPool(
                await contentNFT.getAddress(),
                0,
                1000,
                1 * 24 * 60 * 60,
                1000,
                3000
            );

            await expect(
                stakingManager.connect(user1).stakeNFT(1, [])
            ).to.be.revertedWith("StakingManager: no tokens to stake");
        });

        it("Should handle empty NFT array in unstakeNFT", async function () {
            await stakingManager.connect(operator).createNFTPool(
                await contentNFT.getAddress(),
                0,
                1000,
                1 * 24 * 60 * 60,
                1000,
                3000
            );

            await expect(
                stakingManager.connect(user1).unstakeNFT(1, [])
            ).to.be.revertedWith("StakingManager: no tokens to unstake");
        });

        it("Should prevent staking ERC20 tokens in NFT pool", async function () {
            await stakingManager.connect(operator).createNFTPool(
                await contentNFT.getAddress(),
                0,
                1000,
                1 * 24 * 60 * 60,
                1000,
                3000
            );

            await expect(
                stakingManager.connect(user1).stake(1, ethers.parseEther("100"))
            ).to.be.revertedWith("StakingManager: not an ERC20 pool");
        });

        it("Should prevent staking NFTs in ERC20 pool", async function () {
            await stakingManager.connect(operator).createERC20Pool(
                await platformToken.getAddress(),
                0,
                1000,
                1 * 24 * 60 * 60,
                1000
            );

            const licenseTerms = {
                licenseType: 0,
                commercial: true,
                derivative: false,
                duration: 0,
                price: 0,
                customTerms: ""
            };

            await contentNFT.mintContent(user1.address, "QmTest", 0, licenseTerms, 500, true, 100, ["test"]);

            await expect(
                stakingManager.connect(user1).stakeNFT(1, [1])
            ).to.be.revertedWith("StakingManager: not an NFT pool");
        });

        it("Should handle rewards calculation for non-existent pool", async function () {
            const rewards = await stakingManager.calculateRewards(user1.address, 999);
            expect(rewards).to.equal(0);
        });

        it("Should handle NFT multiplier calculation for non-existent token", async function () {
            const multiplier = await stakingManager.calculateNFTMultiplier(999, await contentNFT.getAddress());
            expect(multiplier).to.equal(1000); // Should return base multiplier
        });

        it("Should allow admin to add pool privileges", async function () {
            await stakingManager.connect(operator).createNFTPool(
                await contentNFT.getAddress(),
                0,
                1000,
                1 * 24 * 60 * 60,
                1000,
                3000
            );

            await stakingManager.addPoolPrivilege(1, "special_access");
            
            const privileges = await stakingManager.getPoolPrivileges(1);
            expect(privileges).to.include("special_access");
        });

        it("Should prevent non-admin from adding pool privileges", async function () {
            await stakingManager.connect(operator).createNFTPool(
                await contentNFT.getAddress(),
                0,
                1000,
                1 * 24 * 60 * 60,
                1000,
                3000
            );

            await expect(
                stakingManager.connect(user1).addPoolPrivilege(1, "special_access")
            ).to.be.revertedWith("BaseContract: caller is not an admin");
        });
    });

    describe("Interface Compliance", function () {
        it("Should implement IStakingManager interface", async function () {
            // Test all interface functions exist and work
            await expect(
                stakingManager.connect(operator).createERC20Pool(
                    await platformToken.getAddress(),
                    0, // RewardType.TIME_BASED
                    1000,
                    30 * 24 * 60 * 60,
                    1000 // BASE_MULTIPLIER
                )
            ).to.not.be.reverted;

            await expect(stakingManager.connect(user1).stake(1, ethers.parseEther("100"))).to.not.be.reverted;
            
            const rewards = await stakingManager.calculateRewards(user1.address, 1);
            expect(rewards).to.be.a("bigint");

            const userStake = await stakingManager.getUserStake(user1.address, 1);
            expect(userStake.amount).to.equal(ethers.parseEther("100"));
        });
    });
});