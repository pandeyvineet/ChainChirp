import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { 
    BridgeManager, 
    CCIPReceiver,
    PlatformToken, 
    MockChainlinkRouter, 
    MockPortalBridge
} from "../../typechain-types";

describe("Bridge Integration Tests", function () {
    let bridgeManager: BridgeManager;
    let ccipReceiver: CCIPReceiver;
    let platformToken: PlatformToken;
    let mockCCIPRouter: MockChainlinkRouter;
    let mockPortalBridge: MockPortalBridge;
    
    let owner: SignerWithAddress;
    let user1: SignerWithAddress;
    let user2: SignerWithAddress;
    let operator: SignerWithAddress;

    const BRIDGE_OPERATOR_ROLE = ethers.keccak256(ethers.toUtf8Bytes("BRIDGE_OPERATOR_ROLE"));
    const sourceChainSelector = 5009297550715157269n; // Ethereum
    const destinationChainSelector = 4051577828743386545n; // Polygon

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

        // Setup roles and permissions
        await bridgeManager.grantRole(BRIDGE_OPERATOR_ROLE, operator.address);
        await bridgeManager.grantRole(BRIDGE_OPERATOR_ROLE, await ccipReceiver.getAddress());

        // Setup chain selectors
        await bridgeManager.setChainSelector(1, sourceChainSelector);
        await bridgeManager.setChainSelector(137, destinationChainSelector);

        // Setup CCIP receiver allowlists
        await ccipReceiver.allowlistSourceChain(sourceChainSelector, true);
        await ccipReceiver.allowlistSender(
            ethers.AbiCoder.defaultAbiCoder().encode(["address"], [await bridgeManager.getAddress()]),
            true
        );

        // Mint tokens for testing
        await platformToken.mint(user1.address, ethers.parseEther("1000"));
        await platformToken.mint(await ccipReceiver.getAddress(), ethers.parseEther("1000"));
    });

    describe("End-to-End CCIP Bridge Flow", function () {
        it("Should complete full CCIP bridge operation", async function () {
            const amount = ethers.parseEther("10");
            const destinationChainId = 137; // Polygon
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [user2.address]);
            const bridgeFee = ethers.parseEther("0.001");

            // Step 1: User approves tokens
            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), amount);

            // Step 2: Initiate bridge operation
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

            // Verify operation is in progress
            let operation = await bridgeManager.getBridgeOperation(operationId);
            expect(operation.status).to.equal(1); // IN_PROGRESS

            // Step 3: Simulate CCIP message reception (would happen on destination chain)
            const messageId = ethers.keccak256(ethers.toUtf8Bytes("ccip_message"));
            const ccipMessage = {
                messageId: messageId,
                sourceChainSelector: sourceChainSelector,
                sender: ethers.AbiCoder.defaultAbiCoder().encode(["address"], [await bridgeManager.getAddress()]),
                data: ethers.AbiCoder.defaultAbiCoder().encode(
                    ["bytes32", "address"], 
                    [operationId, user2.address]
                ),
                destTokenAmounts: [{
                    token: await platformToken.getAddress(),
                    amount: amount
                }]
            };

            const initialBalance = await platformToken.balanceOf(user2.address);

            // Impersonate router to call ccipReceive
            await ethers.provider.send("hardhat_impersonateAccount", [await mockCCIPRouter.getAddress()]);
            const routerSigner = await ethers.getSigner(await mockCCIPRouter.getAddress());
            await owner.sendTransaction({
                to: await mockCCIPRouter.getAddress(),
                value: ethers.parseEther("1")
            });

            await ccipReceiver.connect(routerSigner).ccipReceive(ccipMessage);

            await ethers.provider.send("hardhat_stopImpersonatingAccount", [await mockCCIPRouter.getAddress()]);

            // Step 4: Verify completion
            operation = await bridgeManager.getBridgeOperation(operationId);
            expect(operation.status).to.equal(2); // COMPLETED
            expect(operation.externalTxHash).to.equal(messageId);

            // Verify tokens were transferred to recipient
            const finalBalance = await platformToken.balanceOf(user2.address);
            expect(finalBalance - initialBalance).to.equal(amount);
        });

        it("Should handle bridge operation failure and retry", async function () {
            const amount = ethers.parseEther("10");
            const destinationChainId = 999; // Unsupported chain
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [user2.address]);
            const bridgeFee = ethers.parseEther("0.001");

            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), amount);

            // This should fail due to unsupported chain
            await expect(
                bridgeManager.connect(user1).initiateBridge(
                    await platformToken.getAddress(),
                    amount,
                    destinationChainId,
                    0, // CHAINLINK_CCIP
                    bridgeData,
                    { value: bridgeFee }
                )
            ).to.be.revertedWith("Destination chain not supported");
        });
    });

    describe("End-to-End Portal Bridge Flow", function () {
        it("Should complete full Portal bridge operation", async function () {
            const amount = ethers.parseEther("5");
            const destinationChainId = 101; // Solana
            const solanaAddress = "0x1234567890123456789012345678901234567890123456789012345678901234";
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["bytes32"], [solanaAddress]);
            const bridgeFee = ethers.parseEther("0.002");

            // Step 1: User approves tokens
            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), amount);

            // Step 2: Initiate bridge operation
            const tx = await bridgeManager.connect(user1).initiateBridge(
                await platformToken.getAddress(),
                amount,
                destinationChainId,
                1, // PORTAL_BRIDGE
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

            // Verify operation is in progress
            let operation = await bridgeManager.getBridgeOperation(operationId);
            expect(operation.status).to.equal(1); // IN_PROGRESS

            // Step 3: Simulate completion by operator (would be done by bridge relayer)
            const externalTxHash = ethers.keccak256(ethers.toUtf8Bytes("portal_tx"));
            await bridgeManager.connect(operator).completeBridge(operationId, externalTxHash);

            // Step 4: Verify completion
            operation = await bridgeManager.getBridgeOperation(operationId);
            expect(operation.status).to.equal(2); // COMPLETED
            expect(operation.externalTxHash).to.equal(externalTxHash);
        });
    });

    describe("Cross-Chain State Synchronization", function () {
        it("Should track bridge operations across multiple chains", async function () {
            const amount1 = ethers.parseEther("10");
            const amount2 = ethers.parseEther("5");
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [user2.address]);
            const bridgeFee = ethers.parseEther("0.001");

            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), ethers.parseEther("100"));

            // Initiate multiple bridge operations
            const tx1 = await bridgeManager.connect(user1).initiateBridge(
                await platformToken.getAddress(),
                amount1,
                137, // Polygon
                0, // CHAINLINK_CCIP
                bridgeData,
                { value: bridgeFee }
            );

            const tx2 = await bridgeManager.connect(user1).initiateBridge(
                await platformToken.getAddress(),
                amount2,
                101, // Solana
                1, // PORTAL_BRIDGE
                ethers.AbiCoder.defaultAbiCoder().encode(["bytes32"], ["0x1234567890123456789012345678901234567890123456789012345678901234"]),
                { value: ethers.parseEther("0.002") }
            );

            // Get operation IDs
            const receipt1 = await tx1.wait();
            const receipt2 = await tx2.wait();
            
            const event1 = receipt1?.logs.find((log: any) => {
                try {
                    const parsed = bridgeManager.interface.parseLog(log);
                    return parsed?.name === "BridgeOperationInitiated";
                } catch {
                    return false;
                }
            });
            
            const event2 = receipt2?.logs.find((log: any) => {
                try {
                    const parsed = bridgeManager.interface.parseLog(log);
                    return parsed?.name === "BridgeOperationInitiated";
                } catch {
                    return false;
                }
            });
            
            let operationId1: string = "";
            let operationId2: string = "";
            
            if (event1) {
                const parsed = bridgeManager.interface.parseLog(event1);
                operationId1 = parsed?.args?.operationId;
            }
            
            if (event2) {
                const parsed = bridgeManager.interface.parseLog(event2);
                operationId2 = parsed?.args?.operationId;
            }

            // Verify user operations tracking
            const userOperations = await bridgeManager.getUserBridgeOperations(user1.address);
            expect(userOperations.length).to.equal(2);
            expect(userOperations).to.include(operationId1);
            expect(userOperations).to.include(operationId2);

            // Verify individual operations
            const operation1 = await bridgeManager.getBridgeOperation(operationId1);
            const operation2 = await bridgeManager.getBridgeOperation(operationId2);

            expect(operation1.destinationChainId).to.equal(137);
            expect(operation1.protocol).to.equal(0); // CHAINLINK_CCIP
            expect(operation1.amount).to.equal(amount1);

            expect(operation2.destinationChainId).to.equal(101);
            expect(operation2.protocol).to.equal(1); // PORTAL_BRIDGE
            expect(operation2.amount).to.equal(amount2);
        });
    });

    describe("Failure Recovery Mechanisms", function () {
        it("Should handle timeout scenarios", async function () {
            const amount = ethers.parseEther("10");
            const destinationChainId = 137;
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [user2.address]);
            const bridgeFee = ethers.parseEther("0.001");

            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), amount);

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

        it("Should handle emergency pause scenarios", async function () {
            // Pause CCIP bridge
            await bridgeManager.connect(owner).emergencyPause(0); // CHAINLINK_CCIP

            const amount = ethers.parseEther("10");
            const destinationChainId = 137;
            const bridgeData = ethers.AbiCoder.defaultAbiCoder().encode(["address"], [user2.address]);
            const bridgeFee = ethers.parseEther("0.001");

            await platformToken.connect(user1).approve(await bridgeManager.getAddress(), amount);

            // Should fail when paused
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

            // Unpause and try again
            await bridgeManager.connect(owner).emergencyUnpause(0);

            // Should succeed after unpause
            await expect(
                bridgeManager.connect(user1).initiateBridge(
                    await platformToken.getAddress(),
                    amount,
                    destinationChainId,
                    0, // CHAINLINK_CCIP
                    bridgeData,
                    { value: bridgeFee }
                )
            ).to.not.be.reverted;
        });
    });

    describe("Fee Estimation and Optimization", function () {
        it("Should provide accurate fee estimates", async function () {
            const amount = ethers.parseEther("10");
            const destinationChainId = 137;

            const estimatedFee = await bridgeManager.estimateBridgeFee(
                await platformToken.getAddress(),
                amount,
                destinationChainId,
                0 // CHAINLINK_CCIP
            );

            expect(estimatedFee).to.equal(ethers.parseEther("0.001")); // Mock fee
        });

        it("Should handle fee estimation for different protocols", async function () {
            const amount = ethers.parseEther("10");

            // CCIP fee estimation
            const ccipFee = await bridgeManager.estimateBridgeFee(
                await platformToken.getAddress(),
                amount,
                137, // Polygon
                0 // CHAINLINK_CCIP
            );

            // Portal fee estimation
            const portalFee = await bridgeManager.estimateBridgeFee(
                await platformToken.getAddress(),
                amount,
                101, // Solana
                1 // PORTAL_BRIDGE
            );

            expect(ccipFee).to.equal(ethers.parseEther("0.001"));
            expect(portalFee).to.equal(ethers.parseEther("0.002"));
        });
    });
});