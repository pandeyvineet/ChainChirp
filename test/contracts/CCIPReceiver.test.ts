import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";
import { 
    CCIPReceiver, 
    PlatformToken, 
    MockChainlinkRouter,
    BridgeManager
} from "../../typechain-types";

describe("CCIPReceiver", function () {
    let ccipReceiver: CCIPReceiver;
    let platformToken: PlatformToken;
    let mockCCIPRouter: MockChainlinkRouter;
    let bridgeManager: BridgeManager;
    
    let owner: SignerWithAddress;
    let user1: SignerWithAddress;
    let user2: SignerWithAddress;
    let router: SignerWithAddress;

    const CCIP_ADMIN_ROLE = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("CCIP_ADMIN_ROLE"));
    const sourceChainSelector = 5009297550715157269n; // Ethereum selector
    const allowlistedSender = "0x1234567890123456789012345678901234567890";

    beforeEach(async function () {
        [owner, user1, user2, router] = await ethers.getSigners();

        // Deploy mock contracts
        const MockChainlinkRouter = await ethers.getContractFactory("MockChainlinkRouter");
        mockCCIPRouter = await MockChainlinkRouter.deploy();

        // Deploy platform token
        const PlatformToken = await ethers.getContractFactory("PlatformToken");
        platformToken = await PlatformToken.deploy();

        // Deploy bridge manager (mock for testing)
        const BridgeManager = await ethers.getContractFactory("BridgeManager");
        bridgeManager = await BridgeManager.deploy(
            mockCCIPRouter.address,
            ethers.constants.AddressZero // Portal bridge not needed for this test
        );

        // Deploy CCIP receiver
        const CCIPReceiver = await ethers.getContractFactory("CCIPReceiver");
        ccipReceiver = await CCIPReceiver.deploy(
            mockCCIPRouter.address,
            bridgeManager.address
        );

        // Setup allowlists
        await ccipReceiver.allowlistSourceChain(sourceChainSelector, true);
        await ccipReceiver.allowlistSender(
            ethers.utils.defaultAbiCoder.encode(["address"], [allowlistedSender]),
            true
        );

        // Mint tokens to the receiver for testing
        await platformToken.mint(ccipReceiver.address, ethers.utils.parseEther("1000"));
    });

    describe("Deployment", function () {
        it("Should set the correct initial values", async function () {
            expect(await ccipReceiver.ccipRouter()).to.equal(mockCCIPRouter.address);
            expect(await ccipReceiver.bridgeManager()).to.equal(bridgeManager.address);
            expect(await ccipReceiver.hasRole(await ccipReceiver.DEFAULT_ADMIN_ROLE(), owner.address)).to.be.true;
            expect(await ccipReceiver.hasRole(CCIP_ADMIN_ROLE, owner.address)).to.be.true;
        });
    });

    describe("Access Control", function () {
        it("Should only allow router to call ccipReceive", async function () {
            const message = {
                messageId: ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test")),
                sourceChainSelector: sourceChainSelector,
                sender: ethers.utils.defaultAbiCoder.encode(["address"], [allowlistedSender]),
                data: ethers.utils.defaultAbiCoder.encode(
                    ["bytes32", "address"], 
                    [ethers.utils.keccak256(ethers.utils.toUtf8Bytes("operation")), user1.address]
                ),
                destTokenAmounts: [{
                    token: platformToken.address,
                    amount: ethers.utils.parseEther("10")
                }]
            };

            await expect(
                ccipReceiver.connect(user1).ccipReceive(message)
            ).to.be.revertedWith("Only CCIP router can call");
        });

        it("Should only allow allowlisted source chains", async function () {
            const unauthorizedChainSelector = 1234567890n;
            
            const message = {
                messageId: ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test")),
                sourceChainSelector: unauthorizedChainSelector,
                sender: ethers.utils.defaultAbiCoder.encode(["address"], [allowlistedSender]),
                data: ethers.utils.defaultAbiCoder.encode(
                    ["bytes32", "address"], 
                    [ethers.utils.keccak256(ethers.utils.toUtf8Bytes("operation")), user1.address]
                ),
                destTokenAmounts: [{
                    token: platformToken.address,
                    amount: ethers.utils.parseEther("10")
                }]
            };

            // Impersonate the router
            await ethers.provider.send("hardhat_impersonateAccount", [mockCCIPRouter.address]);
            const routerSigner = await ethers.getSigner(mockCCIPRouter.address);
            
            // Fund the router account
            await owner.sendTransaction({
                to: mockCCIPRouter.address,
                value: ethers.utils.parseEther("1")
            });

            await expect(
                ccipReceiver.connect(routerSigner).ccipReceive(message)
            ).to.be.revertedWith("Source chain not allowlisted");

            await ethers.provider.send("hardhat_stopImpersonatingAccount", [mockCCIPRouter.address]);
        });

        it("Should only allow allowlisted senders", async function () {
            const unauthorizedSender = "0x9876543210987654321098765432109876543210";
            
            const message = {
                messageId: ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test")),
                sourceChainSelector: sourceChainSelector,
                sender: ethers.utils.defaultAbiCoder.encode(["address"], [unauthorizedSender]),
                data: ethers.utils.defaultAbiCoder.encode(
                    ["bytes32", "address"], 
                    [ethers.utils.keccak256(ethers.utils.toUtf8Bytes("operation")), user1.address]
                ),
                destTokenAmounts: [{
                    token: platformToken.address,
                    amount: ethers.utils.parseEther("10")
                }]
            };

            // Impersonate the router
            await ethers.provider.send("hardhat_impersonateAccount", [mockCCIPRouter.address]);
            const routerSigner = await ethers.getSigner(mockCCIPRouter.address);
            
            // Fund the router account
            await owner.sendTransaction({
                to: mockCCIPRouter.address,
                value: ethers.utils.parseEther("1")
            });

            await expect(
                ccipReceiver.connect(routerSigner).ccipReceive(message)
            ).to.be.revertedWith("Sender not allowlisted");

            await ethers.provider.send("hardhat_stopImpersonatingAccount", [mockCCIPRouter.address]);
        });
    });

    describe("Message Processing", function () {
        it("Should process valid CCIP message successfully", async function () {
            const operationId = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("operation123"));
            const recipient = user1.address;
            const amount = ethers.utils.parseEther("10");

            const message = {
                messageId: ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test")),
                sourceChainSelector: sourceChainSelector,
                sender: ethers.utils.defaultAbiCoder.encode(["address"], [allowlistedSender]),
                data: ethers.utils.defaultAbiCoder.encode(
                    ["bytes32", "address"], 
                    [operationId, recipient]
                ),
                destTokenAmounts: [{
                    token: platformToken.address,
                    amount: amount
                }]
            };

            const initialBalance = await platformToken.balanceOf(recipient);

            // Impersonate the router
            await ethers.provider.send("hardhat_impersonateAccount", [mockCCIPRouter.address]);
            const routerSigner = await ethers.getSigner(mockCCIPRouter.address);
            
            // Fund the router account
            await owner.sendTransaction({
                to: mockCCIPRouter.address,
                value: ethers.utils.parseEther("1")
            });

            const tx = await ccipReceiver.connect(routerSigner).ccipReceive(message);
            const receipt = await tx.wait();

            // Check that MessageReceived event was emitted
            const event = receipt.events?.find(e => e.event === "MessageReceived");
            expect(event).to.not.be.undefined;
            expect(event?.args?.messageId).to.equal(message.messageId);
            expect(event?.args?.sourceChainSelector).to.equal(sourceChainSelector);
            expect(event?.args?.token).to.equal(platformToken.address);
            expect(event?.args?.amount).to.equal(amount);

            // Check that tokens were transferred
            const finalBalance = await platformToken.balanceOf(recipient);
            expect(finalBalance.sub(initialBalance)).to.equal(amount);

            await ethers.provider.send("hardhat_stopImpersonatingAccount", [mockCCIPRouter.address]);
        });

        it("Should handle multiple token transfers in one message", async function () {
            const operationId = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("operation123"));
            const recipient = user1.address;
            const amount1 = ethers.utils.parseEther("10");
            const amount2 = ethers.utils.parseEther("5");

            // Deploy second token for testing
            const PlatformToken2 = await ethers.getContractFactory("PlatformToken");
            const platformToken2 = await PlatformToken2.deploy();
            await platformToken2.mint(ccipReceiver.address, ethers.utils.parseEther("1000"));

            const message = {
                messageId: ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test")),
                sourceChainSelector: sourceChainSelector,
                sender: ethers.utils.defaultAbiCoder.encode(["address"], [allowlistedSender]),
                data: ethers.utils.defaultAbiCoder.encode(
                    ["bytes32", "address"], 
                    [operationId, recipient]
                ),
                destTokenAmounts: [
                    {
                        token: platformToken.address,
                        amount: amount1
                    },
                    {
                        token: platformToken2.address,
                        amount: amount2
                    }
                ]
            };

            const initialBalance1 = await platformToken.balanceOf(recipient);
            const initialBalance2 = await platformToken2.balanceOf(recipient);

            // Impersonate the router
            await ethers.provider.send("hardhat_impersonateAccount", [mockCCIPRouter.address]);
            const routerSigner = await ethers.getSigner(mockCCIPRouter.address);
            
            // Fund the router account
            await owner.sendTransaction({
                to: mockCCIPRouter.address,
                value: ethers.utils.parseEther("1")
            });

            await ccipReceiver.connect(routerSigner).ccipReceive(message);

            // Check that both tokens were transferred
            const finalBalance1 = await platformToken.balanceOf(recipient);
            const finalBalance2 = await platformToken2.balanceOf(recipient);
            
            expect(finalBalance1.sub(initialBalance1)).to.equal(amount1);
            expect(finalBalance2.sub(initialBalance2)).to.equal(amount2);

            await ethers.provider.send("hardhat_stopImpersonatingAccount", [mockCCIPRouter.address]);
        });
    });

    describe("Configuration Management", function () {
        it("Should allow admin to configure source chains", async function () {
            const newChainSelector = 9876543210n;

            expect(await ccipReceiver.isSourceChainAllowlisted(newChainSelector)).to.be.false;

            await ccipReceiver.allowlistSourceChain(newChainSelector, true);

            expect(await ccipReceiver.isSourceChainAllowlisted(newChainSelector)).to.be.true;

            // Test disabling
            await ccipReceiver.allowlistSourceChain(newChainSelector, false);
            expect(await ccipReceiver.isSourceChainAllowlisted(newChainSelector)).to.be.false;
        });

        it("Should allow admin to configure senders", async function () {
            const newSender = ethers.utils.defaultAbiCoder.encode(
                ["address"], 
                ["0x9876543210987654321098765432109876543210"]
            );

            expect(await ccipReceiver.isSenderAllowlisted(newSender)).to.be.false;

            await ccipReceiver.allowlistSender(newSender, true);

            expect(await ccipReceiver.isSenderAllowlisted(newSender)).to.be.true;

            // Test disabling
            await ccipReceiver.allowlistSender(newSender, false);
            expect(await ccipReceiver.isSenderAllowlisted(newSender)).to.be.false;
        });

        it("Should allow admin to update bridge manager", async function () {
            const newBridgeManager = user2.address;

            await ccipReceiver.setBridgeManager(newBridgeManager);

            expect(await ccipReceiver.bridgeManager()).to.equal(newBridgeManager);
        });

        it("Should fail configuration updates without proper role", async function () {
            await expect(
                ccipReceiver.connect(user1).allowlistSourceChain(1234567890n, true)
            ).to.be.revertedWith("AccessControl:");

            await expect(
                ccipReceiver.connect(user1).allowlistSender("0x1234", true)
            ).to.be.revertedWith("AccessControl:");

            await expect(
                ccipReceiver.connect(user1).setBridgeManager(user2.address)
            ).to.be.revertedWith("AccessControl:");
        });
    });

    describe("Emergency Functions", function () {
        it("Should allow emergency withdrawal of ETH", async function () {
            // Send some ETH to the contract
            await owner.sendTransaction({
                to: ccipReceiver.address,
                value: ethers.utils.parseEther("1")
            });

            const initialBalance = await owner.getBalance();
            const contractBalance = await ethers.provider.getBalance(ccipReceiver.address);

            await ccipReceiver.emergencyWithdraw(
                ethers.constants.AddressZero,
                contractBalance,
                owner.address
            );

            const finalBalance = await ethers.provider.getBalance(ccipReceiver.address);
            expect(finalBalance).to.equal(0);
        });

        it("Should allow emergency withdrawal of tokens", async function () {
            const initialBalance = await platformToken.balanceOf(owner.address);
            const contractBalance = await platformToken.balanceOf(ccipReceiver.address);

            await ccipReceiver.emergencyWithdraw(
                platformToken.address,
                contractBalance,
                owner.address
            );

            const finalBalance = await platformToken.balanceOf(ccipReceiver.address);
            expect(finalBalance).to.equal(0);

            const ownerFinalBalance = await platformToken.balanceOf(owner.address);
            expect(ownerFinalBalance.sub(initialBalance)).to.equal(contractBalance);
        });

        it("Should fail emergency withdrawal without admin role", async function () {
            await expect(
                ccipReceiver.connect(user1).emergencyWithdraw(
                    platformToken.address,
                    ethers.utils.parseEther("100"),
                    user1.address
                )
            ).to.be.revertedWith("AccessControl:");
        });
    });

    describe("Event Emissions", function () {
        it("Should emit SourceChainConfigured event", async function () {
            const chainSelector = 1234567890n;

            await expect(ccipReceiver.allowlistSourceChain(chainSelector, true))
                .to.emit(ccipReceiver, "SourceChainConfigured")
                .withArgs(chainSelector, true);
        });

        it("Should emit SenderConfigured event", async function () {
            const sender = ethers.utils.defaultAbiCoder.encode(
                ["address"], 
                ["0x9876543210987654321098765432109876543210"]
            );

            await expect(ccipReceiver.allowlistSender(sender, true))
                .to.emit(ccipReceiver, "SenderConfigured")
                .withArgs(sender, true);
        });
    });
});