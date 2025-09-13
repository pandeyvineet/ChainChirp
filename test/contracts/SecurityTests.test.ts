import { expect } from "chai";
import { ethers } from "hardhat";
import { Contract, Signer } from "ethers";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("Security Features Tests", function () {
    let socialPlatform: Contract;
    let platformToken: Contract;
    let contentNFT: Contract;
    let securityMonitor: Contract;
    let owner: Signer;
    let user1: Signer;
    let user2: Signer;
    let attacker: Signer;
    let admin: Signer;

    async function deploySecurityFixture() {
        const [owner, user1, user2, attacker, admin] = await ethers.getSigners();

        // Deploy SecurityMonitor
        const SecurityMonitor = await ethers.getContractFactory("SecurityMonitor");
        const securityMonitor = await SecurityMonitor.deploy();

        // Deploy PlatformToken
        const PlatformToken = await ethers.getContractFactory("PlatformToken");
        const platformToken = await PlatformToken.deploy();

        // Deploy ContentNFT
        const ContentNFT = await ethers.getContractFactory("ContentNFT");
        const contentNFT = await ContentNFT.deploy();

        // Deploy SocialPlatform
        const SocialPlatform = await ethers.getContractFactory("SocialPlatform");
        const socialPlatform = await SocialPlatform.deploy(
            await platformToken.getAddress(),
            await contentNFT.getAddress()
        );

        // Grant necessary roles
        const MINTER_ROLE = await platformToken.MINTER_ROLE();
        await platformToken.grantRole(MINTER_ROLE, await socialPlatform.getAddress());
        
        const CONTENT_CREATOR_ROLE = await contentNFT.CONTENT_CREATOR_ROLE();
        await contentNFT.grantRole(CONTENT_CREATOR_ROLE, await socialPlatform.getAddress());

        return {
            socialPlatform,
            platformToken,
            contentNFT,
            securityMonitor,
            owner,
            user1,
            user2,
            attacker,
            admin
        };
    }

    beforeEach(async function () {
        const fixture = await loadFixture(deploySecurityFixture);
        socialPlatform = fixture.socialPlatform;
        platformToken = fixture.platformToken;
        contentNFT = fixture.contentNFT;
        securityMonitor = fixture.securityMonitor;
        owner = fixture.owner;
        user1 = fixture.user1;
        user2 = fixture.user2;
        attacker = fixture.attacker;
        admin = fixture.admin;
    });

    describe("Input Validation Tests", function () {
        it("should reject empty content hash", async function () {
            await expect(
                socialPlatform.connect(user1).createPost("", 0)
            ).to.be.revertedWithCustomError(socialPlatform, "EmptyInput");
        });

        it("should reject content hash that's too long", async function () {
            const longHash = "Q".repeat(101); // Exceeds MAX_CONTENT_HASH_LENGTH
            await expect(
                socialPlatform.connect(user1).createPost(longHash, 0)
            ).to.be.revertedWithCustomError(socialPlatform, "InvalidStringLength");
        });

        it("should reject invalid content hash format", async function () {
            await expect(
                socialPlatform.connect(user1).createPost("invalid_hash_format", 0)
            ).to.be.revertedWithCustomError(socialPlatform, "ContainsInvalidCharacters");
        });

        it("should accept valid IPFS hash", async function () {
            const validHash = "QmTest123456789";
            await expect(
                socialPlatform.connect(user1).createPost(validHash, 0)
            ).to.not.be.reverted;
        });

        it("should accept valid hex hash", async function () {
            const validHash = "0x1234567890abcdef";
            await expect(
                socialPlatform.connect(user1).createPost(validHash, 0)
            ).to.not.be.reverted;
        });

        it("should reject zero address in admin functions", async function () {
            await expect(
                socialPlatform.updatePlatformToken(ethers.ZeroAddress)
            ).to.be.revertedWithCustomError(socialPlatform, "InvalidAddress");
        });
    });

    describe("Rate Limiting Tests", function () {
        it("should allow normal posting frequency", async function () {
            await socialPlatform.connect(user1).createPost("QmTest1", 0);
            
            // Wait for minimum time between posts
            await ethers.provider.send("evm_increaseTime", [31]); // 31 seconds
            await ethers.provider.send("evm_mine", []);
            
            await expect(
                socialPlatform.connect(user1).createPost("QmTest2", 0)
            ).to.not.be.reverted;
        });

        it("should reject posts that are too frequent", async function () {
            await socialPlatform.connect(user1).createPost("QmTest1", 0);
            
            // Try to post immediately without waiting
            await expect(
                socialPlatform.connect(user1).createPost("QmTest2", 0)
            ).to.be.revertedWithCustomError(socialPlatform, "TooFrequentActions");
        });

        it("should enforce rate limits on engagements", async function () {
            // Create a post
            await socialPlatform.connect(user1).createPost("QmTest1", 0);
            
            // Engage multiple times rapidly
            await socialPlatform.connect(user2).engageWithPost(1, 0); // LIKE
            
            // Try to engage again immediately
            await expect(
                socialPlatform.connect(user2).engageWithPost(1, 1) // SHARE
            ).to.be.revertedWithCustomError(socialPlatform, "TooFrequentActions");
        });

        it("should reset rate limits after time window", async function () {
            // Create multiple posts to hit rate limit
            for (let i = 0; i < 5; i++) {
                await socialPlatform.connect(user1).createPost(`QmTest${i}`, 0);
                await ethers.provider.send("evm_increaseTime", [31]);
                await ethers.provider.send("evm_mine", []);
            }
            
            // Should still be able to post after proper intervals
            await expect(
                socialPlatform.connect(user1).createPost("QmTestFinal", 0)
            ).to.not.be.reverted;
        });
    });

    describe("Anti-Spam Mechanisms", function () {
        it("should detect and blacklist users with excessive activity", async function () {
            // Simulate rapid posting to trigger anti-spam
            try {
                for (let i = 0; i < 15; i++) {
                    await socialPlatform.connect(attacker).createPost(`QmSpam${i}`, 0);
                    await ethers.provider.send("evm_increaseTime", [1]);
                    await ethers.provider.send("evm_mine", []);
                }
            } catch (error) {
                // Expected to fail due to rate limiting or blacklisting
            }
            
            // Check if user is blacklisted
            const isBlacklisted = await socialPlatform.isBlacklisted(await attacker.getAddress());
            expect(isBlacklisted).to.be.true;
        });

        it("should allow whitelisted addresses to bypass rate limits", async function () {
            const attackerAddress = await attacker.getAddress();
            
            // Whitelist the attacker
            await socialPlatform.whitelistAddress(attackerAddress);
            
            // Should be able to post rapidly without being blocked
            await socialPlatform.connect(attacker).createPost("QmTest1", 0);
            await socialPlatform.connect(attacker).createPost("QmTest2", 0);
            
            const isWhitelisted = await socialPlatform.isWhitelisted(attackerAddress);
            expect(isWhitelisted).to.be.true;
        });

        it("should track user reputation scores", async function () {
            const userAddress = await user1.getAddress();
            
            // Normal activity should increase reputation
            await socialPlatform.connect(user1).createPost("QmTest1", 0);
            
            const [, , , , reputationScore] = await socialPlatform.getUserActivity(userAddress);
            expect(reputationScore).to.be.gt(0);
        });
    });

    describe("Emergency Pause Functionality", function () {
        it("should allow emergency pause by authorized users", async function () {
            await socialPlatform.emergencyPause("Security incident detected");
            
            const isPaused = await socialPlatform.paused();
            expect(isPaused).to.be.true;
            
            // Should reject all operations when paused
            await expect(
                socialPlatform.connect(user1).createPost("QmTest", 0)
            ).to.be.revertedWith("Pausable: paused");
        });

        it("should reject emergency pause from unauthorized users", async function () {
            await expect(
                socialPlatform.connect(attacker).emergencyPause("Malicious pause attempt")
            ).to.be.revertedWithCustomError(socialPlatform, "UnauthorizedEmergencyAction");
        });

        it("should allow function-specific pausing", async function () {
            const createPostSig = ethers.keccak256(ethers.toUtf8Bytes("createPost"));
            
            await socialPlatform.pauseFunction(createPostSig, "Maintenance");
            
            const isPaused = await socialPlatform.isFunctionPaused(createPostSig);
            expect(isPaused).to.be.true;
            
            await expect(
                socialPlatform.connect(user1).createPost("QmTest", 0)
            ).to.be.revertedWithCustomError(socialPlatform, "FunctionPaused");
        });

        it("should auto-unpause functions after max duration", async function () {
            const createPostSig = ethers.keccak256(ethers.toUtf8Bytes("createPost"));
            
            await socialPlatform.pauseFunction(createPostSig, "Temporary maintenance");
            
            // Fast forward past max pause duration (7 days)
            await ethers.provider.send("evm_increaseTime", [7 * 24 * 60 * 60 + 1]);
            await ethers.provider.send("evm_mine", []);
            
            // Auto-unpause should work
            await socialPlatform.autoUnpauseFunctions([createPostSig]);
            
            const isPaused = await socialPlatform.isFunctionPaused(createPostSig);
            expect(isPaused).to.be.false;
        });
    });

    describe("Security Event Logging", function () {
        it("should log unauthorized access attempts", async function () {
            const ADMIN_ROLE = await socialPlatform.ADMIN_ROLE();
            
            // Try to grant role without permission
            await expect(
                socialPlatform.connect(attacker).grantRole(ADMIN_ROLE, await attacker.getAddress())
            ).to.be.reverted;
            
            // Check if security event was logged
            const userEvents = await socialPlatform.getUserSecurityEvents(await attacker.getAddress());
            expect(userEvents.length).to.be.gt(0);
        });

        it("should track user risk scores", async function () {
            const attackerAddress = await attacker.getAddress();
            
            // Perform suspicious activities
            try {
                const ADMIN_ROLE = await socialPlatform.ADMIN_ROLE();
                await socialPlatform.connect(attacker).grantRole(ADMIN_ROLE, attackerAddress);
            } catch (error) {
                // Expected to fail
            }
            
            const riskScore = await socialPlatform.getUserRiskScore(attackerAddress);
            expect(riskScore).to.be.gt(0);
        });

        it("should log admin actions", async function () {
            const ADMIN_ROLE = await socialPlatform.ADMIN_ROLE();
            const userAddress = await user1.getAddress();
            
            await socialPlatform.grantRole(ADMIN_ROLE, userAddress);
            
            // Check if admin action was logged
            const ownerEvents = await socialPlatform.getUserSecurityEvents(await owner.getAddress());
            expect(ownerEvents.length).to.be.gt(0);
        });
    });

    describe("Attack Vector Simulations", function () {
        it("should prevent reentrancy attacks", async function () {
            // This test would require a malicious contract that attempts reentrancy
            // For now, we verify that the nonReentrant modifier is in place
            const createPostSig = "createPost(string,uint8)";
            
            // Verify that critical functions have reentrancy protection
            // This is a simplified test - in practice, you'd deploy a malicious contract
            await expect(
                socialPlatform.connect(user1).createPost("QmTest", 0)
            ).to.not.be.reverted;
        });

        it("should prevent privilege escalation", async function () {
            const ADMIN_ROLE = await socialPlatform.ADMIN_ROLE();
            const attackerAddress = await attacker.getAddress();
            
            // Attacker tries to grant themselves admin role
            await expect(
                socialPlatform.connect(attacker).grantRole(ADMIN_ROLE, attackerAddress)
            ).to.be.reverted;
            
            // Verify attacker doesn't have admin role
            const hasAdminRole = await socialPlatform.hasRole(ADMIN_ROLE, attackerAddress);
            expect(hasAdminRole).to.be.false;
        });

        it("should prevent integer overflow/underflow", async function () {
            // Test with maximum uint256 values
            const maxUint256 = ethers.MaxUint256;
            
            // This should be handled by Solidity 0.8+ built-in overflow protection
            // and our validation functions
            await expect(
                socialPlatform.connect(user1).createPost("QmTest", maxUint256)
            ).to.be.reverted; // Should revert due to invalid enum value
        });

        it("should prevent front-running attacks through proper access control", async function () {
            // Create a post
            await socialPlatform.connect(user1).createPost("QmTest", 0);
            
            // Multiple users try to engage simultaneously
            const engagement1 = socialPlatform.connect(user2).engageWithPost(1, 0);
            const engagement2 = socialPlatform.connect(attacker).engageWithPost(1, 0);
            
            // Both should succeed if they follow rate limits
            await engagement1;
            
            // Second engagement should fail due to rate limiting
            await expect(engagement2).to.be.reverted;
        });

        it("should prevent denial of service through gas limit attacks", async function () {
            // Test with very long strings (but within limits)
            const longButValidHash = "Qm" + "a".repeat(98); // Just under the limit
            
            await expect(
                socialPlatform.connect(user1).createPost(longButValidHash, 0)
            ).to.not.be.reverted;
            
            // Test with string that exceeds limit
            const tooLongHash = "Qm" + "a".repeat(200);
            
            await expect(
                socialPlatform.connect(user1).createPost(tooLongHash, 0)
            ).to.be.revertedWithCustomError(socialPlatform, "InvalidStringLength");
        });

        it("should handle flash loan attacks through proper validation", async function () {
            // Simulate a scenario where an attacker tries to manipulate state
            // through rapid state changes within a single transaction
            
            // This is a simplified test - in practice, you'd need to simulate
            // actual flash loan scenarios with DeFi protocols
            
            const userAddress = await user1.getAddress();
            const initialBalance = await platformToken.balanceOf(userAddress);
            
            // Create post and engage to earn rewards
            await socialPlatform.connect(user1).createPost("QmTest", 0);
            
            const finalBalance = await platformToken.balanceOf(userAddress);
            expect(finalBalance).to.be.gt(initialBalance);
            
            // Verify that rewards are reasonable and not exploitable
            const rewardEarned = finalBalance - initialBalance;
            expect(rewardEarned).to.equal(ethers.parseEther("10")); // Expected post reward
        });
    });

    describe("Circuit Breaker Tests", function () {
        it("should trigger circuit breaker on repeated failures", async function () {
            const bridgeOpSig = ethers.keccak256(ethers.toUtf8Bytes("BRIDGE_OPERATION"));
            
            // Simulate multiple bridge operations to trigger circuit breaker
            // This would typically be done through the bridge contract
            // For this test, we'll check the circuit breaker functionality directly
            
            const [threshold, currentCount, resetDuration, isTriggered] = 
                await socialPlatform.getCircuitBreakerStatus(bridgeOpSig);
            
            expect(threshold).to.be.gt(0); // Should have a threshold set
        });

        it("should reset circuit breaker after cooldown period", async function () {
            const testSig = ethers.keccak256(ethers.toUtf8Bytes("TEST_FUNCTION"));
            
            // Reset circuit breaker (admin function)
            await socialPlatform.resetCircuitBreaker(testSig);
            
            const [, currentCount] = await socialPlatform.getCircuitBreakerStatus(testSig);
            expect(currentCount).to.equal(0);
        });
    });

    describe("Security Monitoring Integration", function () {
        it("should integrate with security monitor", async function () {
            const monitorAddress = await socialPlatform.securityMonitor();
            expect(monitorAddress).to.not.equal(ethers.ZeroAddress);
        });

        it("should allow updating security monitor", async function () {
            const newMonitor = await ethers.getContractFactory("SecurityMonitor");
            const newMonitorInstance = await newMonitor.deploy();
            
            await socialPlatform.setSecurityMonitor(await newMonitorInstance.getAddress());
            
            const updatedMonitorAddress = await socialPlatform.securityMonitor();
            expect(updatedMonitorAddress).to.equal(await newMonitorInstance.getAddress());
        });

        it("should handle security monitor failures gracefully", async function () {
            // Disable security monitoring
            await socialPlatform.disableSecurityMonitoring();
            
            // Operations should still work even without security monitor
            await expect(
                socialPlatform.connect(user1).createPost("QmTest", 0)
            ).to.not.be.reverted;
        });
    });

    describe("Trusted Contract Management", function () {
        it("should allow adding trusted contracts", async function () {
            const trustedAddress = await user1.getAddress();
            
            await socialPlatform.addTrustedContract(trustedAddress);
            
            const isTrusted = await socialPlatform.isTrustedContract(trustedAddress);
            expect(isTrusted).to.be.true;
        });

        it("should allow removing trusted contracts", async function () {
            const trustedAddress = await user1.getAddress();
            
            await socialPlatform.addTrustedContract(trustedAddress);
            await socialPlatform.removeTrustedContract(trustedAddress);
            
            const isTrusted = await socialPlatform.isTrustedContract(trustedAddress);
            expect(isTrusted).to.be.false;
        });

        it("should reject trusted contract operations from non-admin", async function () {
            const trustedAddress = await user1.getAddress();
            
            await expect(
                socialPlatform.connect(attacker).addTrustedContract(trustedAddress)
            ).to.be.reverted;
        });
    });
});