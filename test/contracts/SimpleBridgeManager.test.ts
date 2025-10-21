import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";

describe("Simple Bridge Manager Test", function () {
    let owner: SignerWithAddress;
    let user1: SignerWithAddress;

    beforeEach(async function () {
        [owner, user1] = await ethers.getSigners();
    });

    it("Should deploy mock contracts successfully", async function () {
        // Deploy mock CCIP router
        const MockChainlinkRouter = await ethers.getContractFactory("MockChainlinkRouter");
        const mockCCIPRouter = await MockChainlinkRouter.deploy();
        await mockCCIPRouter.waitForDeployment();

        expect(mockCCIPRouter.address).to.not.equal(ethers.ZeroAddress);
        expect(await mockCCIPRouter.MOCK_FEE()).to.equal(ethers.parseEther("0.001"));

        // Deploy mock Portal bridge
        const MockPortalBridge = await ethers.getContractFactory("MockPortalBridge");
        const mockPortalBridge = await MockPortalBridge.deploy();
        await mockPortalBridge.waitForDeployment();

        expect(mockPortalBridge.address).to.not.equal(ethers.ZeroAddress);
        expect(await mockPortalBridge.MOCK_MESSAGE_FEE()).to.equal(ethers.parseEther("0.002"));
    });

    it("Should test basic bridge interfaces", async function () {
        const MockChainlinkRouter = await ethers.getContractFactory("MockChainlinkRouter");
        const mockCCIPRouter = await MockChainlinkRouter.deploy();

        // Test chain support
        expect(await mockCCIPRouter.isChainSupported(5009297550715157269n)).to.be.true; // Ethereum
        expect(await mockCCIPRouter.isChainSupported(999n)).to.be.false; // Unsupported

        // Test fee estimation
        const fee = await mockCCIPRouter.getFee(5009297550715157269n, {
            receiver: ethers.AbiCoder.defaultAbiCoder().encode(["address"], [user1.address]),
            data: "0x",
            tokenAmounts: [],
            feeToken: ethers.ZeroAddress,
            extraArgs: "0x"
        });

        expect(fee).to.equal(ethers.parseEther("0.001"));
    });
});