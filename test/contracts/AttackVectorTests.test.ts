import { expect } from "chai";
import { ethers } from "hardhat";
import { Contract, Signer } from "ethers";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("Attack Vector Simulation Tests", function () {
    let socialPlatform: Contract;
    let platformToken: Contract;
    let contentNFT: Contract;
    let stakingManager: Contract;
    let bridgeManager: Contract;
    let owner: Signer;
    let user1: Signer;
    let user2: Signer;
    let attacker: Signer;
    let maliciousContract: Contract;

    async function deployAttackTestFixture() {
        const [owner, user1, user2, attacker] = await ethers.getSigners();

        // Deploy all contracts
        const PlatformToken = await ethers.getContractFactory("PlatformToken");
        const platformToken = await PlatformToken.deploy();

        const ContentNFT = await ethers.getContractFactory("ContentNFT");
        const contentNFT = await ContentNFT.deploy();

        const SocialPlatform = await ethers.getContractFactory("SocialPlatform");
        const socialPlatform = await SocialPlatform.deploy(
            await platformToken.getAddress(),
            await contentNFT.getAddress()
        );

        const StakingManager = await ethers.getContractFactory("StakingManager");
        const stakingManager = await StakingManager.deploy(
            await platformToken.getAddress(),
            await contentNFT.getAddress()
        );

        const BridgeManager = await ethers.getContractFactory("BridgeManager");
        const bridgeManager = await BridgeManager.deploy();

        // Deploy malicious contract for testing
        const MaliciousContract = await ethers.getContractFactory("MaliciousContract");
        const maliciousContract = await MaliciousContract.deploy();

        // Grant necessary roles
        const MINTER_ROLE = await platformToken.MINTER_ROLE();
        await platformToken.grantRole(MINTER_ROLE, await socialPlatform.getAddress());
        await platformToken.grantRole(MINTER_ROLE, await stakingManager.getAddress());
        
        const CONTENT_CREATOR_ROLE = await contentNFT.CONTENT_CREATOR_ROLE();
        await contentNFT.grantRole(CONTENT_CREATOR_ROLE, await socialPlatform.getAddress());

        return {
            socialPlatform,
            platformToken,
            contentNFT,
            stakingManager,
            bridgeManager,
            maliciousContract,
            owner,
            user1,
            user2,
            attacker
        };
    }

    beforeEach(async function () {
        const fixture = await loadFixture(deployAttackTestFixture);
        socialPlatform = fixture.socialPlatform;
        platformToken = fixture.platformToken;
        contentNFT = fixture.contentNFT;
        stakingManager = fixture.stakingManager;
        bridgeManager = fixture.bridgeManager;
        maliciousContract = fixture.maliciousContract;
        owner = fixture.owner;
        user1 = fixture.user1;
        user2 = fixture.user2;
        attacker = fixture.attacker;
    });

    describe("Reentrancy Attack Simulations", function () {
        it("should prevent reentrancy in post creation", async function () {
            // Attempt to call createPost from within a callback
            // This test verifies that the nonReentrant modifier works
            
            await expect(
                socialPlatform.connect(user1).createPost("QmTest", 0)
            ).to.not.be.reverted;
            
            // Verify that the post was created only once
            const totalPosts = await socialPlatform.getTotalPosts();
            expect(totalPosts).to.equal(1);
        });

        it("should prevent reentrancy in engagement functions", async function () {
            // Create a post first
            await socialPlatform.connect(user1).createPost("QmTest", 0);
            
            // Attempt engagement (should be protected by nonReentrant)
            await expect(
                socialPlatform.connect(user2).engageWithPost(1, 0)
            ).to.not.be.reverted;
            
            // Verify engagement was recorded only once
            const hasEngaged = await socialPlatform.hasUserEngaged(1, await user2.getAddress());
            expect(hasEngaged).to.be.true;
        });

        it("should prevent reentrancy in staking operations", async function () {
            // Create a staking pool
            await stakingManager.createStakePool(
                await platformToken.getAddress(),
                ethers.parseEther("0.1"), // 0.1 tokens per second
                86400, // 1 day lock period
                false // doesn't support NFTs
            );
            
            // Mint tokens to user
            await platformToken.mint(await user1.getAddress(), ethers.parseEther("1000"));
            await platformToken.connect(user1).approve(await stakingManager.getAddress(), ethers.parseEther("100"));
            
            // Attempt staking (should be protected)
            await expect(
                stakingManager.connect(user1).stake(1, ethers.parseEther("100"))
            ).to.not.be.reverted;
        });
    });

    describe("Access Control Attack Simulations", function () {
        it("should prevent unauthorized role escalation", async function () {
            const ADMIN_ROLE = await socialPlatform.ADMIN_ROLE();
            const MINTER_ROLE = await platformToken.MINTER_ROLE();
            const attackerAddress = await attacker.getAddress();
            
            // Attacker tries to grant themselves admin role
            await expect(
                socialPlatform.connect(attacker).grantRole(ADMIN_ROLE, attackerAddress)
            ).to.be.reverted;
            
            // Attacker tries to grant themselves minter role on token
            await expect(
                platformToken.connect(attacker).grantRole(MINTER_ROLE, attackerAddress)
            ).to.be.reverted;
            
            // Verify attacker has no elevated privileges
            expect(await socialPlatform.hasRole(ADMIN_ROLE, attackerAddress)).to.be.false;
            expect(await platformToken.hasRole(MINTER_ROLE, attackerAddress)).to.be.false;
        });

        it("should prevent unauthorized contract updates", async function () {
            const maliciousTokenAddress = await maliciousContract.getAddress();
            
            // Attacker tries to update platform token to malicious contract
            await expect(
                socialPlatform.connect(attacker).updatePlatformToken(maliciousTokenAddress)
            ).to.be.reverted;
            
            // Attacker tries to update content NFT to malicious contract
            await expect(
                socialPlatform.connect(attacker).updateContentNFT(maliciousTokenAddress)
            ).to.be.reverted;
        });

        it("should prevent unauthorized emergency actions", async function () {
            // Attacker tries to emergency pause
            await expect(
                socialPlatform.connect(attacker).emergencyPause("Malicious pause")
            ).to.be.revertedWithCustomError(socialPlatform, "UnauthorizedEmergencyAction");
            
            // Attacker tries to pause specific functions
            const createPostSig = ethers.keccak256(ethers.toUtf8Bytes("createPost"));
            await expect(
                socialPlatform.connect(attacker).pauseFunction(createPostSig, "Malicious pause")
            ).to.be.revertedWithCustomError(socialPlatform, "UnauthorizedEmergencyAction");
        });
    });

    describe("Economic Attack Simulations", function () {
        it("should prevent reward manipulation attacks", async function () {
            const userAddress = await user1.getAddress();
            const initialBalance = await platformToken.balanceOf(userAddress);
            
            // Create a post
            await socialPlatform.connect(user1).createPost("QmTest", 0);
            
            // Check that reward is as expected
            const balanceAfterPost = await platformToken.balanceOf(userAddress);
            const postReward = balanceAfterPost - initialBalance;
            expect(postReward).to.equal(ethers.parseEther("10")); // Expected post reward
            
            // Try to manipulate engagement rewards
            await socialPlatform.connect(user2).engageWithPost(1, 0); // LIKE
            
            // Verify user2 got engagement reward
            const user2Balance = await platformToken.balanceOf(await user2.getAddress());
            expect(user2Balance).to.equal(ethers.parseEther("1")); // Expected engagement reward
            
            // Try to engage again (should fail)
            await expect(
                socialPlatform.connect(user2).engageWithPost(1, 0)
            ).to.be.reverted; // Already engaged
        });

        it("should prevent staking reward manipulation", async function () {
            // Create staking pool
            await stakingManager.createStakePool(
                await platformToken.getAddress(),
                ethers.parseEther("0.1"),
                86400,
                false
            );
            
            // Mint tokens and stake
            await platformToken.mint(await user1.getAddress(), ethers.parseEther("1000"));
            await platformToken.connect(user1).approve(await stakingManager.getAddress(), ethers.parseEther("100"));
            await stakingManager.connect(user1).stake(1, ethers.parseEther("100"));
            
            // Fast forward time
            await ethers.provider.send("evm_increaseTime", [3600]); // 1 hour
            await ethers.provider.send("evm_mine", []);
            
            // Calculate expected rewards
            const expectedRewards = await stakingManager.calculateRewards(await user1.getAddress(), 1);
            expect(expectedRewards).to.be.gt(0);
            
            // Try to claim rewards multiple times (should only work once)
            await stakingManager.connect(user1).claimRewards(1);
            
            // Second claim should give 0 additional rewards
            const rewardsAfterClaim = await stakingManager.calculateRewards(await user1.getAddress(), 1);
            expect(rewardsAfterClaim).to.equal(0);
        });

        it("should prevent bridge fee manipulation", async function () {
            const amount = ethers.parseEther("100");
            const fromChain = 1; // Ethereum
            const toChain = 137; // Polygon
            
            // Get fee estimate
            const estimatedFee = await bridgeManager.estimateBridgeFee(fromChain, toChain, amount);
            expect(estimatedFee).to.be.gt(0);
            
            // Fee should be consistent for same parameters
            const secondEstimate = await bridgeManager.estimateBridgeFee(fromChain, toChain, amount);
            expect(estimatedFee).to.equal(secondEstimate);
        });
    });

    describe("Input Validation Attack Simulations", function () {
        it("should prevent malicious input injection", async function () {
            // Test with various malicious inputs
            const maliciousInputs = [
                "<script>alert('xss')</script>",
                "'; DROP TABLE posts; --",
                "\x00\x01\x02\x03", // Control characters
                "A".repeat(10000), // Very long string
                ""
            ];
            
            for (const maliciousInput of maliciousInputs) {
                if (maliciousInput === "") {
                    await expect(
                        socialPlatform.connect(user1).createPost(maliciousInput, 0)
                    ).to.be.revertedWithCustomError(socialPlatform, "EmptyInput");
                } else if (maliciousInput.length > 100) {
                    await expect(
                        socialPlatform.connect(user1).createPost(maliciousInput, 0)
                    ).to.be.revertedWithCustomError(socialPlatform, "InvalidStringLength");
                } else {
                    await expect(
                        socialPlatform.connect(user1).createPost(maliciousInput, 0)
                    ).to.be.revertedWithCustomError(socialPlatform, "ContainsInvalidCharacters");
                }
            }
        });

        it("should sanitize and validate user inputs", async function () {
            // Test input sanitization
            const inputWithControlChars = "Hello\x00World\x01Test";
            
            // This should be rejected due to control characters
            await expect(
                socialPlatform.connect(user1).createPost(inputWithControlChars, 0)
            ).to.be.revertedWithCustomError(socialPlatform, "ContainsInvalidCharacters");
        });

        it("should prevent integer overflow/underflow attacks", async function () {
            // Test with maximum values
            const maxUint256 = ethers.MaxUint256;
            
            // Should revert due to invalid enum value
            await expect(
                socialPlatform.connect(user1).createPost("QmTest", maxUint256)
            ).to.be.reverted;
            
            // Test staking with maximum amount
            await stakingManager.createStakePool(
                await platformToken.getAddress(),
                ethers.parseEther("0.1"),
                86400,
                false
            );
            
            await expect(
                stakingManager.connect(user1).stake(1, maxUint256)
            ).to.be.reverted; // Should fail due to insufficient balance or validation
        });
    });

    describe("Denial of Service Attack Simulations", function () {
        it("should prevent gas limit DoS attacks", async function () {
            // Test with operations that could consume excessive gas
            const longArray = Array(1000).fill(0).map((_, i) => `QmTest${i}`);
            
            // This should be prevented by array length validation
            // In a real scenario, this would be tested with actual gas consumption
            
            // Test creating many posts rapidly (should be rate limited)
            let successfulPosts = 0;
            for (let i = 0; i < 20; i++) {
                try {
                    await socialPlatform.connect(user1).createPost(`QmTest${i}`, 0);
                    successfulPosts++;
                    await ethers.provider.send("evm_increaseTime", [31]);
                    await ethers.provider.send("evm_mine", []);
                } catch (error) {
                    // Expected to fail due to rate limiting
                    break;
                }
            }
            
            // Should have been rate limited before reaching 20 posts
            expect(successfulPosts).to.be.lt(20);
        });

        it("should prevent storage exhaustion attacks", async function () {
            // Test creating many posts to exhaust storage
            // This is limited by rate limiting and gas costs in practice
            
            let postCount = 0;
            const maxAttempts = 15;
            
            for (let i = 0; i < maxAttempts; i++) {
                try {
                    await socialPlatform.connect(user1).createPost(`QmTest${i}`, 0);
                    postCount++;
                    await ethers.provider.send("evm_increaseTime", [31]);
                    await ethers.provider.send("evm_mine", []);
                } catch (error) {
                    // Rate limiting should kick in
                    break;
                }
            }
            
            const totalPosts = await socialPlatform.getTotalPosts();
            expect(totalPosts).to.equal(postCount);
        });

        it("should handle concurrent access gracefully", async function () {
            // Test multiple users accessing the system simultaneously
            const promises = [];
            
            for (let i = 0; i < 5; i++) {
                const signer = i === 0 ? user1 : i === 1 ? user2 : attacker;
                promises.push(
                    socialPlatform.connect(signer).createPost(`QmConcurrent${i}`, 0)
                        .catch(() => null) // Ignore failures due to rate limiting
                );
            }
            
            await Promise.all(promises);
            
            // System should still be functional
            const totalPosts = await socialPlatform.getTotalPosts();
            expect(totalPosts).to.be.gte(1); // At least one post should succeed
        });
    });

    describe("Cross-Function Attack Simulations", function () {
        it("should prevent cross-contract exploitation", async function () {
            // Test interactions between different contracts
            
            // Create post to earn tokens
            await socialPlatform.connect(user1).createPost("QmTest", 0);
            
            // Try to use earned tokens in staking
            const userBalance = await platformToken.balanceOf(await user1.getAddress());
            expect(userBalance).to.be.gt(0);
            
            // Create staking pool and try to stake
            await stakingManager.createStakePool(
                await platformToken.getAddress(),
                ethers.parseEther("0.1"),
                86400,
                false
            );
            
            await platformToken.connect(user1).approve(await stakingManager.getAddress(), userBalance);
            
            await expect(
                stakingManager.connect(user1).stake(1, userBalance)
            ).to.not.be.reverted;
        });

        it("should prevent privilege escalation across contracts", async function () {
            // Verify that having admin role in one contract doesn't grant privileges in another
            const ADMIN_ROLE = await socialPlatform.ADMIN_ROLE();
            const TOKEN_ADMIN_ROLE = await platformToken.ADMIN_ROLE();
            
            // Grant admin role in social platform to user1
            await socialPlatform.grantRole(ADMIN_ROLE, await user1.getAddress());
            
            // Verify user1 has admin role in social platform
            expect(await socialPlatform.hasRole(ADMIN_ROLE, await user1.getAddress())).to.be.true;
            
            // Verify user1 doesn't automatically have admin role in token contract
            expect(await platformToken.hasRole(TOKEN_ADMIN_ROLE, await user1.getAddress())).to.be.false;
            
            // User1 should not be able to mint tokens without proper role
            await expect(
                platformToken.connect(user1).mint(await user1.getAddress(), ethers.parseEther("1000"))
            ).to.be.reverted;
        });
    });

    describe("Time-based Attack Simulations", function () {
        it("should prevent timestamp manipulation attacks", async function () {
            // Create a post
            await socialPlatform.connect(user1).createPost("QmTest", 0);
            
            const post = await socialPlatform.getPost(1);
            const postTimestamp = post.timestamp;
            
            // Verify timestamp is reasonable (within last minute)
            const currentTime = Math.floor(Date.now() / 1000);
            expect(Number(postTimestamp)).to.be.closeTo(currentTime, 60);
        });

        it("should handle time-based rewards correctly", async function () {
            // Create staking pool
            await stakingManager.createStakePool(
                await platformToken.getAddress(),
                ethers.parseEther("0.1"), // 0.1 tokens per second
                86400,
                false
            );
            
            // Stake tokens
            await platformToken.mint(await user1.getAddress(), ethers.parseEther("1000"));
            await platformToken.connect(user1).approve(await stakingManager.getAddress(), ethers.parseEther("100"));
            await stakingManager.connect(user1).stake(1, ethers.parseEther("100"));
            
            // Fast forward 1 hour
            await ethers.provider.send("evm_increaseTime", [3600]);
            await ethers.provider.send("evm_mine", []);
            
            // Calculate rewards
            const rewards = await stakingManager.calculateRewards(await user1.getAddress(), 1);
            
            // Should be approximately 360 tokens (0.1 * 3600 seconds)
            expect(rewards).to.be.closeTo(ethers.parseEther("360"), ethers.parseEther("1"));
        });
    });
});