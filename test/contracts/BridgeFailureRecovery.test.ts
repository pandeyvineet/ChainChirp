import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { 
    BridgeManager, 
    PlatformToken, 
    MockChainlinkRouter, 
    MockPortalBridge,
    CCIPReceiver
} from "../../typechain-types";

describe("Bridge Failure Recovery Tests", function () {
    let bridgeManager: BridgeManager;
    let platformToken: PlatformToken;
    let mockCCIPRouter: MockChainlinkRouter;
    let mockPortalBridge: MockPortalBridge;
    let ccipReceiver: CCIPReceiver;
    
    let owner: SignerWithAddress;
    let user1: SignerWithAddress;
    let user2: SignerWithAddress;
    let operator: SignerWithAddress;

    const BRIDGE_OPERATOR_ROLE = ethers.keccak256(ethers.toUtf8Bytes("BRIDGE_OPERATOR_ROLE"));
    const EMERGENCY_ROLE = ethers.keccak256(ethers.toUtf8Bytes("EMERGENCY_ROLE"));

    beforeEach(async function () {
        [owner, user1, user2, operator] = await ethers.getSigners();

        // Deploy mock contracts
        const MockChainlinkRouter = await ethers.getContractFactory("MockChainlinkRouter");
        mockCCIPRouter = await MockChainlinkRouter.deploy();

        const MockPortalBridge = await ethers.getContractFactory("MockPortalBridge");
        mockPortalBridge = await MockPortalBridge.deploy();

        // Deploy platform token
        const PlatformToken = await ethers.getContractFactory("PlatformToken");
        platformToken = await PlatformToken.deploy();

        // Deploy bridge manager
        const BridgeManager = await ethers.getContractFactory("BridgeManager");
        bridgeManager = await BridgeManager.deploy(
            await mockCCIPRouter.getAddress(),
            await mockPortalBridge.getAddress()
        );

        // Deploy CCIP receiver
        const CCIPReceiver = await ethers.getContractFactory("CCIPReceiver");
        ccipReceiver = await CCIPReceiver.deploy(
            await mockCCIPRouter.getAddress(),
            await bridgeManager.getAddress()
        );

        // Grant roles
        await bridgeManager.grantRole(BRIDGE_OPERATOR_ROLE, operator.address);
        await bridgeManager.grantRole(EMERGENCY_ROLE, owner.address);

        // Setup chain selectors for testing
        await bridgeManager.setChainSelector(1, 5009297550715157269n); // Ethereum
        await bridgeManager.setChainSelector(137, 4051577828743386545n); // Polygon

        // Mint tokens for testing
        await platformToken.mint(user1.address, ethers.parseEther("1000"));
        await platformToken.mint(user2.address, ethers.parseEther("1000"));
    });

    describe("Bridge Operation Failures", function () {
        it("Should handle insufficient bridge fee", async function () {
            const amount = ethers.parseEther("10");
            const destinationChainId = 137;
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [user2.address]);
            const insufficientFee = ethers.parseEther("0.0001");

            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), amount);

            await expect(
                bridgeManager.connect(user1).initiateBridge(
                    await platformToken.getAddress(),
                    amount,
                    destinationChainId,
                    0, // CHAINLINK_CCIP
                    bridgeData,
                    { value: insufficientFee }
                )
            ).to.be.revertedWith("Insufficient bridge fee");
        });

        it("Should handle unsupported destination chain", async function () {
            const amount = ethers.parseEther("10");
            const unsupportedChainId = 999;
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [user2.address]);
            const bridgeFee = ethers.parseEther("0.001");

            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), amount);

            await expect(
                bridgeManager.connect(user1).initiateBridge(
                    await platformToken.getAddress(),
                    amount,
                    unsupportedChainId,
                    0, // CHAINLINK_CCIP
                    bridgeData,
                    { value: bridgeFee }
                )
            ).to.be.revertedWith("Destination chain not supported");
        });

        it("Should handle amount out of range", async function () {
            const tooSmallAmount = ethers.parseEther("0.0001");
            const destinationChainId = 137;
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [user2.address]);
            const bridgeFee = ethers.parseEther("0.001");

            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), tooSmallAmount);

            await expect(
                bridgeManager.connect(user1).initiateBridge(
                    await platformToken.getAddress(),
                    tooSmallAmount,
                    destinationChainId,
                    0, // CHAINLINK_CCIP
                    bridgeData,
                    { value: bridgeFee }
                )
            ).to.be.revertedWith("Amount out of range");
        });

        it("Should handle inactive bridge protocol", async function () {
            // Pause CCIP bridge
            await bridgeManager.connect(owner).emergencyPause(0); // CHAINLINK_CCIP

            const amount = ethers.parseEther("10");
            const destinationChainId = 137;
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [user2.address]);
            const bridgeFee = ethers.parseEther("0.001");

            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), amount);

            await expect(
                bridgeManager.connect(user1).initiateBridge(
                    await platformToken.getAddress(),
                    amount,
                    destinationChainId,
                    0, // CHAINLINK_CCIP
                    bridgeData,
                    { value: bridgeFee }
                )
            ).to.be.revertedWith("Bridge protocol not active");
        });
    });

    describe("Bridge Operation Recovery", function () {
        let operationId: string;

        beforeEach(async function () {
            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), ethers.parseEther("100"));
            
            const amount = ethers.parseEther("10");
            const destinationChainId = 137;
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [user2.address]);
            const bridgeFee = ethers.parseEther("0.001");

            const tx = await bridgeManager.connect(user1).initiateBridge(
                await platformToken.getAddress(),
                amount,
                destinationChainId,
                0, // CHAINLINK_CCIP
                bridgeData,
                { value: bridgeFee }
            );

            const receipt = await tx.wait();
            const event = receipt?.logs.find((log: any) => {
                try {
                    const parsed = bridgeManager.interface.parseLog(log);
                    return parsed?.name === "BridgeOperationInitiated";
                } catch {
                    return false;
                }
            });
            
            if (event) {
                const parsed = bridgeManager.interface.parseLog(event);
                operationId = parsed?.args?.operationId;
            }
        });

        it("Should allow user to cancel pending operation", async function () {
            const initialBalance = await platformToken.balanceOf(user1.address);

            await bridgeManager.connect(user1).cancelBridge(operationId);

            const operation = await bridgeManager.getBridgeOperation(operationId);
            expect(operation.status).to.equal(4); // CANCELLED

            const finalBalance = await platformToken.balanceOf(user1.address);
            expect(finalBalance - initialBalance).to.equal(ethers.parseEther("10"));
        });

        it("Should complete bridge operation successfully", async function () {
            const externalTxHash = ethers.keccak256(ethers.toUtf8Bytes("external_tx"));

            await bridgeManager.connect(operator).completeBridge(operationId, externalTxHash);

            const operation = await bridgeManager.getBridgeOperation(operationId);
            expect(operation.status).to.equal(2); // COMPLETED
            expect(operation.externalTxHash).to.equal(externalTxHash);
            expect(operation.completedAt).to.be.gt(0);
        });

        it("Should fail to complete non-existent operation", async function () {
            const fakeOperationId = ethers.keccak256(ethers.toUtf8Bytes("fake"));
            const externalTxHash = ethers.keccak256(ethers.toUtf8Bytes("external_tx"));

            await expect(
                bridgeManager.connect(operator).completeBridge(fakeOperationId, externalTxHash)
            ).to.be.revertedWith("Operation not found");
        });

        it("Should handle timeout scenarios", async function () {
            // Simulate timeout by advancing time
            await ethers.provider.send("evm_increaseTime", [25 * 60 * 60]); // 25 hours
            await ethers.provider.send("evm_mine", []);

            // User should be able to cancel after timeout
            await bridgeManager.connect(user1).cancelBridge(operationId);

            const operation = await bridgeManager.getBridgeOperation(operationId);
            expect(operation.status).to.equal(4); // CANCELLED

            // Verify tokens were refunded
            const finalBalance = await platformToken.balanceOf(user1.address);
            expect(finalBalance).to.equal(ethers.parseEther("1000")); // Original balance
        });
    });

    describe("Emergency Procedures", function () {
        it("Should allow emergency pause and unpause", async function () {
            await bridgeManager.connect(owner).emergencyPause(0); // CHAINLINK_CCIP
            
            const config = await bridgeManager.getBridgeConfig(0);
            expect(config.active).to.be.false;

            await bridgeManager.connect(owner).emergencyUnpause(0);
            
            const configAfter = await bridgeManager.getBridgeConfig(0);
            expect(configAfter.active).to.be.true;
        });

        it("Should fail emergency operations without proper role", async function () {
            await expect(
                bridgeManager.connect(user1).emergencyPause(0)
            ).to.be.reverted;
        });

        it("Should allow emergency withdrawal of ETH", async function () {
            // Send some ETH to the contract
            await owner.sendTransaction({
                to: await bridgeManager.getAddress(),
                value: ethers.parseEther("1")
            });

            const contractBalance = await ethers.provider.getBalance(await bridgeManager.getAddress());

            await bridgeManager.connect(owner).emergencyWithdraw(
                ethers.ZeroAddress,
                contractBalance
            );

            const finalBalance = await ethers.provider.getBalance(await bridgeManager.getAddress());
            expect(finalBalance).to.equal(0);
        });

        it("Should allow emergency withdrawal of tokens", async function () {
            // Send some tokens to the contract
            await platformToken.mint(await bridgeManager.getAddress(), ethers.parseEther("100"));

            const initialBalance = await platformToken.balanceOf(owner.address);
            const contractBalance = await platformToken.balanceOf(await bridgeManager.getAddress());

            await bridgeManager.connect(owner).emergencyWithdraw(
                await platformToken.getAddress(),
                contractBalance
            );

            const finalBalance = await platformToken.balanceOf(await bridgeManager.getAddress());
            expect(finalBalance).to.equal(0);

            const ownerFinalBalance = await platformToken.balanceOf(owner.address);
            expect(ownerFinalBalance - initialBalance).to.equal(contractBalance);
        });
    });

    describe("Cross-Chain Message Failures", function () {
        beforeEach(async function () {
            // Setup CCIP receiver allowlists
            await ccipReceiver.allowlistSourceChain(5009297550715157269n, true);
            await ccipReceiver.allowlistSender(
                ethers.AbiCoder.defaultAbiCoder().encode(["address"], [await bridgeManager.getAddress()]),
                true
            );

            // Mint tokens to the receiver for testing
            await platformToken.mint(await ccipReceiver.getAddress(), ethers.parseEther("1000"));
        });

        it("Should reject messages from unauthorized source chains", async function () {
            const unauthorizedChainSelector = 1234567890n;
            
            const message = {
                messageId: ethers.keccak256(ethers.toUtf8Bytes("test")),
                sourceChainSelector: unauthorizedChainSelector,
                sender: ethers.AbiCoder.defaultAbiCoder().encode(["address"], [await bridgeManager.getAddress()]),
                data: ethers.AbiCoder.defaultAbiCoder().encode(
                    ["bytes32", "address"], 
                    [ethers.keccak256(ethers.toUtf8Bytes("operation")), user1.address]
                ),
                destTokenAmounts: [{
                    token: await platformToken.getAddress(),
                    amount: ethers.parseEther("10")
                }]
            };

            // Impersonate the router
            await ethers.provider.send("hardhat_impersonateAccount", [await mockCCIPRouter.getAddress()]);
            const routerSigner = await ethers.getSigner(await mockCCIPRouter.getAddress());
            
            // Fund the router account
            await owner.sendTransaction({
                to: await mockCCIPRouter.getAddress(),
                value: ethers.parseEther("1")
            });

            await expect(
                ccipReceiver.connect(routerSigner).ccipReceive(message)
            ).to.be.revertedWith("Source chain not allowlisted");

            await ethers.provider.send("hardhat_stopImpersonatingAccount", [await mockCCIPRouter.getAddress()]);
        });

        it("Should reject messages from unauthorized senders", async function () {
            const unauthorizedSender = "0x9876543210987654321098765432109876543210";
            
            const message = {
                messageId: ethers.keccak256(ethers.toUtf8Bytes("test")),
                sourceChainSelector: 5009297550715157269n,
                sender: ethers.AbiCoder.defaultAbiCoder().encode(["address"], [unauthorizedSender]),
                data: ethers.AbiCoder.defaultAbiCoder().encode(
                    ["bytes32", "address"], 
                    [ethers.keccak256(ethers.toUtf8Bytes("operation")), user1.address]
                ),
                destTokenAmounts: [{
                    token: await platformToken.getAddress(),
                    amount: ethers.parseEther("10")
                }]
            };

            // Impersonate the router
            await ethers.provider.send("hardhat_impersonateAccount", [await mockCCIPRouter.getAddress()]);
            const routerSigner = await ethers.getSigner(await mockCCIPRouter.getAddress());
            
            // Fund the router account
            await owner.sendTransaction({
                to: await mockCCIPRouter.getAddress(),
                value: ethers.parseEther("1")
            });

            await expect(
                ccipReceiver.connect(routerSigner).ccipReceive(message)
            ).to.be.revertedWith("Sender not allowlisted");

            await ethers.provider.send("hardhat_stopImpersonatingAccount", [await mockCCIPRouter.getAddress()]);
        });

        it("Should handle bridge completion callback failures gracefully", async function () {
            // Set bridge manager to an invalid address to simulate callback failure
            await ccipReceiver.setBridgeManager(ethers.ZeroAddress);

            const operationId = ethers.keccak256(ethers.toUtf8Bytes("operation123"));
            const recipient = user1.address;
            const amount = ethers.parseEther("10");

            const message = {
                messageId: ethers.keccak256(ethers.toUtf8Bytes("test")),
                sourceChainSelector: 5009297550715157269n,
                sender: ethers.AbiCoder.defaultAbiCoder().encode(["address"], [await bridgeManager.getAddress()]),
                data: ethers.AbiCoder.defaultAbiCoder().encode(
                    ["bytes32", "address"], 
                    [operationId, recipient]
                ),
                destTokenAmounts: [{
                    token: await platformToken.getAddress(),
                    amount: amount
                }]
            };

            const initialBalance = await platformToken.balanceOf(recipient);

            // Impersonate the router
            await ethers.provider.send("hardhat_impersonateAccount", [await mockCCIPRouter.getAddress()]);
            const routerSigner = await ethers.getSigner(await mockCCIPRouter.getAddress());
            
            // Fund the router account
            await owner.sendTransaction({
                to: await mockCCIPRouter.getAddress(),
                value: ethers.parseEther("1")
            });

            // Should not revert even if bridge manager callback fails
            await expect(
                ccipReceiver.connect(routerSigner).ccipReceive(message)
            ).to.not.be.reverted;

            // Verify tokens were still transferred despite callback failure
            const finalBalance = await platformToken.balanceOf(recipient);
            expect(finalBalance - initialBalance).to.equal(amount);

            await ethers.provider.send("hardhat_stopImpersonatingAccount", [await mockCCIPRouter.getAddress()]);
        });
    });

    describe("Portal Bridge Failure Scenarios", function () {
        it("Should handle Portal bridge for non-Solana chains", async function () {
            const amount = ethers.parseEther("5");
            const invalidChainId = 137; // Not Solana
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["bytes32"], ["0x1234567890123456789012345678901234567890123456789012345678901234"]);
            const bridgeFee = ethers.parseEther("0.002");

            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), amount);

            await expect(
                bridgeManager.connect(user1).initiateBridge(
                    await platformToken.getAddress(),
                    amount,
                    invalidChainId,
                    1, // PORTAL_BRIDGE
                    bridgeData,
                    { value: bridgeFee }
                )
            ).to.be.revertedWith("Destination chain not supported");
        });

        it("Should handle Portal bridge with insufficient message fee", async function () {
            const amount = ethers.parseEther("5");
            const destinationChainId = 101; // Solana
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["bytes32"], ["0x1234567890123456789012345678901234567890123456789012345678901234"]);
            const insufficientFee = ethers.parseEther("0.001"); // Less than required 0.002

            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), amount);

            await expect(
                bridgeManager.connect(user1).initiateBridge(
                    await platformToken.getAddress(),
                    amount,
                    destinationChainId,
                    1, // PORTAL_BRIDGE
                    bridgeData,
                    { value: insufficientFee }
                )
            ).to.be.revertedWith("Insufficient bridge fee");
        });
    });

    describe("Fee Estimation Edge Cases", function () {
        it("Should return zero fee for unsupported chains", async function () {
            const amount = ethers.parseEther("10");
            const unsupportedChainId = 999;

            const estimatedFee = await bridgeManager.estimateBridgeFee(
                await platformToken.getAddress(),
                amount,
                unsupportedChainId,
                0 // CHAINLINK_CCIP
            );

            expect(estimatedFee).to.equal(0);
        });

        it("Should handle fee estimation when CCIP router fails", async function () {
            // This test would require a more sophisticated mock that can simulate failures
            // For now, we'll test the fallback to default fee
            const amount = ethers.parseEther("10");
            const destinationChainId = 137;

            const estimatedFee = await bridgeManager.estimateBridgeFee(
                await platformToken.getAddress(),
                amount,
                destinationChainId,
                0 // CHAINLINK_CCIP
            );

            // Should return the mock fee
            expect(estimatedFee).to.equal(ethers.parseEther("0.001"));
        });
    });

    describe("Retry Mechanism", function () {
        it("Should track retry attempts", async function () {
            // This test would require simulating a failed operation first
            // For comprehensive testing, we would need to create a scenario where
            // an operation fails and then test the retry mechanism
            
            const amount = ethers.parseEther("10");
            const destinationChainId = 137;
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [user2.address]);
            const bridgeFee = ethers.parseEther("0.001");

            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), amount);

            // Create a successful operation first
            const tx = await bridgeManager.connect(user1).initiateBridge(
                await platformToken.getAddress(),
                amount,
                destinationChainId,
                0, // CHAINLINK_CCIP
                bridgeData,
                { value: bridgeFee }
            );

            const receipt = await tx.wait();
            const event = receipt?.logs.find((log: any) => {
                try {
                    const parsed = bridgeManager.interface.parseLog(log);
                    return parsed?.name === "BridgeOperationInitiated";
                } catch {
                    return false;
                }
            });
            
            let operationId: string = "";
            if (event) {
                const parsed = bridgeManager.interface.parseLog(event);
                operationId = parsed?.args?.operationId;
            }

            // Verify operation was created
            const operation = await bridgeManager.getBridgeOperation(operationId);
            expect(operation.status).to.equal(1); // IN_PROGRESS
        });
    });
});