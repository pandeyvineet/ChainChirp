import { expect } from "chai";
import { ethers } from "hardhat";

describe("RewardDistributor Minimal", function () {
    it("Should deploy successfully", async function () {
        const [owner] = await ethers.getSigners();
        
        // Deploy PlatformToken
        const PlatformTokenFactory = await ethers.getContractFactory("PlatformToken");
        const platformToken = await PlatformTokenFactory.deploy();
        await platformToken.waitForDeployment();
        
        // Deploy ContentNFT
        const ContentNFTFactory = await ethers.getContractFactory("ContentNFT");
        const contentNFT = await ContentNFTFactory.deploy();
        await contentNFT.waitForDeployment();
        
        // Deploy StakingManager
        const StakingManagerFactory = await ethers.getContractFactory("StakingManager");
        const stakingManager = await StakingManagerFactory.deploy();
        await stakingManager.waitForDeployment();
        
        // Deploy RewardDistributor
        const RewardDistributorFactory = await ethers.getContractFactory("RewardDistributor");
        const rewardDistributor = await RewardDistributorFactory.deploy(
            await platformToken.getAddress(),
            await stakingManager.getAddress()
        );
        await rewardDistributor.waitForDeployment();
        
        expect(await rewardDistributor.platformToken()).to.equal(await platformToken.getAddress());
    });
});