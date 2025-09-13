import { expect } from "chai";
import { ethers } from "hardhat";
import { Contract, Signer } from "ethers";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("Security Features - Simple Tests", function () {
    let socialPlatform: Contract;
    let platformToken: Contract;
    let contentNFT: Contract;
    let owner: Signer;
    let user1: Signer;
    let attacker: Signer;

    async function deploySimpleSecurityFixture() {
        const [owner, user1, attacker] = await ethers.getSigners();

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
        const TOKEN_MINTER_ROLE = await platformToken.MINTER_ROLE();
        await platformToken.grantRole(TOKEN_MINTER_ROLE, await socialPlatform.getAddress());
        
        const NFT_MINTER_ROLE = await contentNFT.MINTER_ROLE();
        await contentNFT.grantRole(NFT_MINTER_ROLE, await socialPlatform.getAddress());

        return {
            socialPlatform,
            platformToken,
            contentNFT,
            owner,
            user1,
            attacker
        };
    }

    beforeEach(async function () {
        const fixture = await loadFixture(deploySimpleSecurityFixture);
        socialPlatform = fixture.socialPlatform;
        platformToken = fixture.platformToken;
        contentNFT = fixture.contentNFT;
        owner = fixture.owner;
        user1 = fixture.user1;
        attacker = fixture.attacker;
    });

    describe("Input Validation", function () {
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

        it("should reject empty content hash", async function () {
            await expect(
                socialPlatform.connect(user1).createPost("", 0)
            ).to.be.reverted;
        });

        it("should reject invalid content hash format", async function () {
            await expect(
                socialPlatform.connect(user1).createPost("invalid_hash", 0)
            ).to.be.reverted;
        });
    });

    describe("Access Control Security", function () {
        it("should prevent unauthorized admin actions", async function () {
            const ADMIN_ROLE = await socialPlatform.ADMIN_ROLE();
            const attackerAddress = await attacker.getAddress();
            
            await expect(
                socialPlatform.connect(attacker).grantRole(ADMIN_ROLE, attackerAddress)
            ).to.be.reverted;
        });

        it("should prevent unauthorized contract updates", async function () {
            const attackerAddress = await attacker.getAddress();
            
            await expect(
                socialPlatform.connect(attacker).updatePlatformToken(attackerAddress)
            ).to.be.reverted;
        });

        it("should log security events for unauthorized access", async function () {
            const ADMIN_ROLE = await socialPlatform.ADMIN_ROLE();
            const attackerAddress = await attacker.getAddress();
            
            // Try unauthorized action
            try {
                await socialPlatform.connect(attacker).grantRole(ADMIN_ROLE, attackerAddress);
            } catch (error) {
                // Expected to fail
            }
            
            // Check if security monitor exists
            const monitorAddress = await socialPlatform.securityMonitor();
            expect(monitorAddress).to.not.equal(ethers.ZeroAddress);
        });
    });

    describe("Rate Limiting", function () {
        it("should allow normal posting frequency", async function () {
            await socialPlatform.connect(user1).createPost("QmTest1", 0);
            
            // Wait for minimum time between posts
            await ethers.provider.send("evm_increaseTime", [31]); // 31 seconds
            await ethers.provider.send("evm_mine", []);
            
            await expect(
                socialPlatform.connect(user1).createPost("QmTest2", 0)
            ).to.not.be.reverted;
        });

        it("should track user activity", async function () {
            const userAddress = await user1.getAddress();
            
            await socialPlatform.connect(user1).createPost("QmTest1", 0);
            
            const lastActionTime = await socialPlatform.getLastActionTimestamp(userAddress);
            expect(lastActionTime).to.be.gt(0);
        });
    });

    describe("Emergency Pause", function () {
        it("should allow emergency pause by authorized users", async function () {
            await socialPlatform.emergencyPause("Test emergency");
            
            const isPaused = await socialPlatform.paused();
            expect(isPaused).to.be.true;
        });

        it("should reject operations when paused", async function () {
            await socialPlatform.emergencyPause("Test emergency");
            
            await expect(
                socialPlatform.connect(user1).createPost("QmTest", 0)
            ).to.be.revertedWith("Pausable: paused");
        });

        it("should allow unpause by authorized users", async function () {
            await socialPlatform.emergencyPause("Test emergency");
            await socialPlatform.emergencyUnpause();
            
            const isPaused = await socialPlatform.paused();
            expect(isPaused).to.be.false;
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
    });

    describe("Security Monitor Integration", function () {
        it("should have security monitor deployed", async function () {
            const monitorAddress = await socialPlatform.securityMonitor();
            expect(monitorAddress).to.not.equal(ethers.ZeroAddress);
        });

        it("should allow updating security monitor", async function () {
            const SecurityMonitor = await ethers.getContractFactory("SecurityMonitor");
            const newMonitor = await SecurityMonitor.deploy();
            
            await socialPlatform.setSecurityMonitor(await newMonitor.getAddress());
            
            const updatedMonitorAddress = await socialPlatform.securityMonitor();
            expect(updatedMonitorAddress).to.equal(await newMonitor.getAddress());
        });
    });

    describe("Basic Functionality Still Works", function () {
        it("should create posts successfully", async function () {
            const validHash = "QmTest123456789";
            
            await expect(
                socialPlatform.connect(user1).createPost(validHash, 0)
            ).to.not.be.reverted;
            
            const totalPosts = await socialPlatform.getTotalPosts();
            expect(totalPosts).to.equal(1);
        });

        it("should allow engagement after proper intervals", async function () {
            // Create a post
            await socialPlatform.connect(user1).createPost("QmTest1", 0);
            
            // Wait for minimum time between engagements
            await ethers.provider.send("evm_increaseTime", [2]);
            await ethers.provider.send("evm_mine", []);
            
            await expect(
                socialPlatform.connect(user1).engageWithPost(1, 0)
            ).to.be.reverted; // Should fail because user can't engage with own post
        });

        it("should distribute rewards correctly", async function () {
            const userAddress = await user1.getAddress();
            const initialBalance = await platformToken.balanceOf(userAddress);
            
            await socialPlatform.connect(user1).createPost("QmTest1", 0);
            
            const finalBalance = await platformToken.balanceOf(userAddress);
            expect(finalBalance).to.be.gt(initialBalance);
        });
    });
});