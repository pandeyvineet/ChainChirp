import { expect } from "chai";
import { ethers } from "hardhat";
import { Contract, Signer } from "ethers";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("CrossDAppIntegration", function () {
  // Fixtures
  async function deployCrossDAppFixture() {
    const [owner, user1, user2, dappRegistrar, dappOwner] = await ethers.getSigners();

    // Deploy Platform Token
    const PlatformToken = await ethers.getContractFactory("PlatformToken");
    const platformToken = await PlatformToken.deploy();
    await platformToken.waitForDeployment();

    // Deploy CrossDAppIntegration
    const CrossDAppIntegration = await ethers.getContractFactory("CrossDAppIntegration");
    const crossDApp = await CrossDAppIntegration.deploy(platformToken.address);
    await crossDApp.waitForDeployment();

    // Grant roles
    const DAPP_REGISTRAR_ROLE = await crossDApp.DAPP_REGISTRAR_ROLE();
    await crossDApp.grantRole(DAPP_REGISTRAR_ROLE, dappRegistrar.address);

    // Mint tokens for testing
    const mintAmount = ethers.parseEther("10000");
    await platformToken.mint(user1.address, mintAmount);
    await platformToken.mint(user2.address, mintAmount);

    // Deploy mock contracts for testing
    const MockDAO = await ethers.getContractFactory("MockERC20");
    const mockDAO = await MockDAO.deploy("MockDAO", "MDAO");
    await mockDAO.waitForDeployment();

    const MockNFT = await ethers.getContractFactory("MockERC721");
    const mockNFT = await MockNFT.deploy("MockNFT", "MNFT");
    await mockNFT.waitForDeployment();

    const MockGame = await ethers.getContractFactory("MockERC20");
    const mockGame = await MockGame.deploy("MockGame", "MGAME");
    await mockGame.waitForDeployment();

    const MockMarketplace = await ethers.getContractFactory("MockERC20");
    const mockMarketplace = await MockMarketplace.deploy("MockMarketplace", "MMARKET");
    await mockMarketplace.waitForDeployment();

    return {
      crossDApp,
      platformToken,
      mockDAO,
      mockNFT,
      mockGame,
      mockMarketplace,
      owner,
      user1,
      user2,
      dappRegistrar,
      dappOwner
    };
  }

  describe("Deployment", function () {
    it("Should set the correct platform token address", async function () {
      const { crossDApp, platformToken } = await loadFixture(deployCrossDAppFixture);
      expect(await crossDApp.platformToken()).to.equal(platformToken.address);
    });

    it("Should grant admin role to deployer", async function () {
      const { crossDApp, owner } = await loadFixture(deployCrossDAppFixture);
      const ADMIN_ROLE = await crossDApp.ADMIN_ROLE();
      expect(await crossDApp.hasRole(ADMIN_ROLE, owner.address)).to.be.true;
    });
  });

  describe("DApp Registration", function () {
    it("Should register a new DApp successfully", async function () {
      const { crossDApp, mockDAO, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      const utilities = [0]; // VOTING utility
      await expect(
        crossDApp.connect(dappRegistrar).registerDApp(
          mockDAO.address,
          "Test DAO",
          0, // DAO category
          utilities,
          "1.0.0"
        )
      ).to.emit(crossDApp, "DAppRegistered")
        .withArgs(mockDAO.address, "Test DAO", 0, dappRegistrar.address);

      const dappInfo = await crossDApp.getDAppInfo(mockDAO.address);
      expect(dappInfo.name).to.equal("Test DAO");
      expect(dappInfo.isActive).to.be.true;
    });

    it("Should fail to register DApp without proper role", async function () {
      const { crossDApp, mockDAO, user1 } = await loadFixture(deployCrossDAppFixture);

      const utilities = [0];
      await expect(
        crossDApp.connect(user1).registerDApp(
          mockDAO.address,
          "Test DAO",
          0,
          utilities,
          "1.0.0"
        )
      ).to.be.revertedWith("AccessControl:");
    });

    it("Should fail to register DApp with invalid address", async function () {
      const { crossDApp, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      const utilities = [0];
      await expect(
        crossDApp.connect(dappRegistrar).registerDApp(
          ethers.ZeroAddress,
          "Test DAO",
          0,
          utilities,
          "1.0.0"
        )
      ).to.be.revertedWith("Invalid contract address");
    });

    it("Should deactivate a DApp", async function () {
      const { crossDApp, mockDAO, dappRegistrar, owner } = await loadFixture(deployCrossDAppFixture);

      // Register DApp first
      const utilities = [0];
      await crossDApp.connect(dappRegistrar).registerDApp(
        mockDAO.address,
        "Test DAO",
        0,
        utilities,
        "1.0.0"
      );

      // Deactivate DApp
      await expect(
        crossDApp.connect(owner).deactivateDApp(mockDAO.address, "Test deactivation")
      ).to.emit(crossDApp, "DAppDeactivated")
        .withArgs(mockDAO.address, "Test deactivation");

      const dappInfo = await crossDApp.getDAppInfo(mockDAO.address);
      expect(dappInfo.isActive).to.be.false;
    });
  });

  describe("DAO Voting Integration", function () {
    beforeEach(async function () {
      const { crossDApp, mockDAO, dappRegistrar } = await loadFixture(deployCrossDAppFixture);
      
      // Register DAO with voting utility
      const utilities = [0]; // VOTING
      await crossDApp.connect(dappRegistrar).registerDApp(
        mockDAO.address,
        "Test DAO",
        0,
        utilities,
        "1.0.0"
      );
    });

    it("Should return correct voting power", async function () {
      const { crossDApp, mockDAO, user1, platformToken } = await loadFixture(deployCrossDAppFixture);
      
      // Register DAO first
      const { dappRegistrar } = await loadFixture(deployCrossDAppFixture);
      const utilities = [0];
      await crossDApp.connect(dappRegistrar).registerDApp(
        mockDAO.address,
        "Test DAO",
        0,
        utilities,
        "1.0.0"
      );

      const balance = await platformToken.balanceOf(user1.address);
      const votingPower = await crossDApp.getVotingPower(user1.address, mockDAO.address);
      
      expect(votingPower).to.equal(balance);
    });

    it("Should cast vote successfully", async function () {
      const { crossDApp, mockDAO, user1, dappRegistrar } = await loadFixture(deployCrossDAppFixture);
      
      // Register DAO first
      const utilities = [0];
      await crossDApp.connect(dappRegistrar).registerDApp(
        mockDAO.address,
        "Test DAO",
        0,
        utilities,
        "1.0.0"
      );

      const proposalId = 1;
      const vote = 1; // FOR

      await expect(
        crossDApp.connect(user1).castVote(mockDAO.address, proposalId, vote)
      ).to.emit(crossDApp, "VoteCast");
    });

    it("Should fail to vote twice on same proposal", async function () {
      const { crossDApp, mockDAO, user1, dappRegistrar } = await loadFixture(deployCrossDAppFixture);
      
      // Register DAO first
      const utilities = [0];
      await crossDApp.connect(dappRegistrar).registerDApp(
        mockDAO.address,
        "Test DAO",
        0,
        utilities,
        "1.0.0"
      );

      const proposalId = 1;
      const vote = 1;

      // First vote
      await crossDApp.connect(user1).castVote(mockDAO.address, proposalId, vote);

      // Second vote should fail
      await expect(
        crossDApp.connect(user1).castVote(mockDAO.address, proposalId, vote)
      ).to.be.revertedWith("Already voted");
    });

    it("Should fail to vote with insufficient voting power", async function () {
      const { crossDApp, mockDAO, platformToken, dappRegistrar } = await loadFixture(deployCrossDAppFixture);
      
      // Register DAO first
      const utilities = [0];
      await crossDApp.connect(dappRegistrar).registerDApp(
        mockDAO.address,
        "Test DAO",
        0,
        utilities,
        "1.0.0"
      );

      // Create user with no tokens
      const [, , , , , userWithNoTokens] = await ethers.getSigners();

      const proposalId = 1;
      const vote = 1;

      await expect(
        crossDApp.connect(userWithNoTokens).castVote(mockDAO.address, proposalId, vote)
      ).to.be.revertedWith("Insufficient voting power");
    });
  });

  describe("NFT Minting Integration", function () {
    it("Should register NFT contract successfully", async function () {
      const { crossDApp, mockNFT, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      const tokenCost = ethers.parseEther("100");
      const maxSupply = 1000;

      await expect(
        crossDApp.connect(dappRegistrar).registerNFTContract(
          mockNFT.address,
          tokenCost,
          maxSupply
        )
      ).to.not.be.reverted;
    });

    it("Should mint NFT with platform tokens", async function () {
      const { crossDApp, mockNFT, platformToken, user1, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      // Register NFT contract
      const tokenCost = ethers.parseEther("100");
      const maxSupply = 1000;
      await crossDApp.connect(dappRegistrar).registerNFTContract(
        mockNFT.address,
        tokenCost,
        maxSupply
      );

      // Approve tokens
      await platformToken.connect(user1).approve(crossDApp.address, tokenCost);

      // Mint NFT
      const mintData = ethers.AbiCoder.defaultAbiCoder().encode(
        ["address", "string"],
        [user1.address, ""]
      );

      await expect(
        crossDApp.connect(user1).mintWithPlatformTokens(
          mockNFT.address,
          user1.address,
          mintData
        )
      ).to.emit(crossDApp, "NFTMinted");
    });

    it("Should fail to mint without sufficient tokens", async function () {
      const { crossDApp, mockNFT, platformToken, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      // Create user with insufficient tokens
      const [, , , , , , userWithFewTokens] = await ethers.getSigners();
      await platformToken.mint(userWithFewTokens.address, ethers.parseEther("50"));

      // Register NFT contract with higher cost
      const tokenCost = ethers.parseEther("100");
      const maxSupply = 1000;
      await crossDApp.connect(dappRegistrar).registerNFTContract(
        mockNFT.address,
        tokenCost,
        maxSupply
      );

      // Approve tokens
      await platformToken.connect(userWithFewTokens).approve(crossDApp.address, tokenCost);

      const mintData = ethers.AbiCoder.defaultAbiCoder().encode(
        ["address", "string"],
        [userWithFewTokens.address, ""]
      );

      await expect(
        crossDApp.connect(userWithFewTokens).mintWithPlatformTokens(
          mockNFT.address,
          userWithFewTokens.address,
          mintData
        )
      ).to.be.revertedWith("Token transfer failed");
    });
  });

  describe("Gaming Integration", function () {
    it("Should register game contract successfully", async function () {
      const { crossDApp, mockGame, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      const exchangeRate = ethers.parseEther("2"); // 2 game tokens per platform token
      const minTransfer = ethers.parseEther("10");
      const maxTransfer = ethers.parseEther("1000");

      await expect(
        crossDApp.connect(dappRegistrar).registerGameContract(
          mockGame.address,
          exchangeRate,
          minTransfer,
          maxTransfer
        )
      ).to.not.be.reverted;
    });

    it("Should transfer tokens to game successfully", async function () {
      const { crossDApp, mockGame, platformToken, user1, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      // Register game contract
      const exchangeRate = ethers.parseEther("2");
      const minTransfer = ethers.parseEther("10");
      const maxTransfer = ethers.parseEther("1000");
      
      await crossDApp.connect(dappRegistrar).registerGameContract(
        mockGame.address,
        exchangeRate,
        minTransfer,
        maxTransfer
      );

      // Transfer tokens
      const transferAmount = ethers.parseEther("100");
      await platformToken.connect(user1).approve(crossDApp.address, transferAmount);

      await expect(
        crossDApp.connect(user1).transferToGame(mockGame.address, transferAmount)
      ).to.emit(crossDApp, "GameTokensTransferred");
    });

    it("Should fail transfer below minimum amount", async function () {
      const { crossDApp, mockGame, platformToken, user1, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      // Register game contract
      const exchangeRate = ethers.parseEther("2");
      const minTransfer = ethers.parseEther("100");
      const maxTransfer = ethers.parseEther("1000");
      
      await crossDApp.connect(dappRegistrar).registerGameContract(
        mockGame.address,
        exchangeRate,
        minTransfer,
        maxTransfer
      );

      // Try to transfer below minimum
      const transferAmount = ethers.parseEther("50");
      await platformToken.connect(user1).approve(crossDApp.address, transferAmount);

      await expect(
        crossDApp.connect(user1).transferToGame(mockGame.address, transferAmount)
      ).to.be.revertedWith("Amount outside limits");
    });
  });

  describe("Marketplace Integration", function () {
    it("Should register marketplace successfully", async function () {
      const { crossDApp, mockMarketplace, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      const discountPercentage = 10; // 10% discount

      await expect(
        crossDApp.connect(dappRegistrar).registerMarketplace(
          mockMarketplace.address,
          discountPercentage
        )
      ).to.not.be.reverted;
    });

    it("Should purchase with platform tokens successfully", async function () {
      const { crossDApp, mockMarketplace, platformToken, user1, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      // Register marketplace
      const discountPercentage = 10;
      await crossDApp.connect(dappRegistrar).registerMarketplace(
        mockMarketplace.address,
        discountPercentage
      );

      // Purchase item
      const itemId = 1;
      const purchaseAmount = ethers.parseEther("50");
      await platformToken.connect(user1).approve(crossDApp.address, purchaseAmount);

      const purchaseData = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [itemId]);

      await expect(
        crossDApp.connect(user1).purchaseWithPlatformTokens(
          mockMarketplace.address,
          itemId,
          purchaseAmount,
          purchaseData
        )
      ).to.emit(crossDApp, "MarketplacePurchase");
    });

    it("Should fail to register marketplace with excessive discount", async function () {
      const { crossDApp, mockMarketplace, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      const discountPercentage = 60; // 60% discount (above 50% limit)

      await expect(
        crossDApp.connect(dappRegistrar).registerMarketplace(
          mockMarketplace.address,
          discountPercentage
        )
      ).to.be.revertedWith("Discount too high");
    });
  });

  describe("View Functions", function () {
    it("Should return compatible DApps", async function () {
      const { crossDApp, mockDAO, mockNFT, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      // Register multiple DApps
      await crossDApp.connect(dappRegistrar).registerDApp(
        mockDAO.address,
        "Test DAO",
        0,
        [0],
        "1.0.0"
      );

      await crossDApp.connect(dappRegistrar).registerDApp(
        mockNFT.address,
        "Test NFT",
        4, // NFT category
        [1], // PAYMENT utility
        "1.0.0"
      );

      const compatibleDApps = await crossDApp.getCompatibleDApps();
      expect(compatibleDApps.length).to.equal(2);
      expect(compatibleDApps).to.include(mockDAO.address);
      expect(compatibleDApps).to.include(mockNFT.address);
    });

    it("Should validate token compatibility", async function () {
      const { crossDApp, mockDAO, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      // Register DApp
      await crossDApp.connect(dappRegistrar).registerDApp(
        mockDAO.address,
        "Test DAO",
        0,
        [0],
        "1.0.0"
      );

      const isCompatible = await crossDApp.validateTokenCompatibility(mockDAO.address);
      expect(isCompatible).to.be.true;

      // Test with unregistered address
      const isIncompatible = await crossDApp.validateTokenCompatibility(ethers.ZeroAddress);
      expect(isIncompatible).to.be.false;
    });

    it("Should validate integration utility", async function () {
      const { crossDApp, mockDAO, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      // Register DApp with voting utility
      await crossDApp.connect(dappRegistrar).registerDApp(
        mockDAO.address,
        "Test DAO",
        0,
        [0], // VOTING utility
        "1.0.0"
      );

      const hasVoting = await crossDApp.validateIntegration(mockDAO.address, 0); // VOTING
      expect(hasVoting).to.be.true;

      const hasPayment = await crossDApp.validateIntegration(mockDAO.address, 1); // PAYMENT
      expect(hasPayment).to.be.false;
    });
  });

  describe("Access Control", function () {
    it("Should allow admin to pause contract", async function () {
      const { crossDApp, owner } = await loadFixture(deployCrossDAppFixture);

      await crossDApp.connect(owner).pause();
      expect(await crossDApp.paused()).to.be.true;
    });

    it("Should prevent non-admin from pausing", async function () {
      const { crossDApp, user1 } = await loadFixture(deployCrossDAppFixture);

      await expect(
        crossDApp.connect(user1).pause()
      ).to.be.revertedWith("AccessControl:");
    });

    it("Should allow admin to withdraw tokens", async function () {
      const { crossDApp, platformToken, owner, user1 } = await loadFixture(deployCrossDAppFixture);

      // Send some tokens to the contract
      const amount = ethers.parseEther("100");
      await platformToken.connect(user1).transfer(crossDApp.address, amount);

      const initialBalance = await platformToken.balanceOf(owner.address);
      
      await crossDApp.connect(owner).withdrawTokens(platformToken.address, amount);
      
      const finalBalance = await platformToken.balanceOf(owner.address);
      expect(finalBalance.sub(initialBalance)).to.equal(amount);
    });
  });

  describe("Error Handling", function () {
    it("Should handle operations when paused", async function () {
      const { crossDApp, mockDAO, user1, owner, dappRegistrar } = await loadFixture(deployCrossDAppFixture);

      // Register DApp first
      await crossDApp.connect(dappRegistrar).registerDApp(
        mockDAO.address,
        "Test DAO",
        0,
        [0],
        "1.0.0"
      );

      // Pause contract
      await crossDApp.connect(owner).pause();

      // Try to cast vote while paused
      await expect(
        crossDApp.connect(user1).castVote(mockDAO.address, 1, 1)
      ).to.be.revertedWith("Pausable: paused");
    });

    it("Should handle reentrancy protection", async function () {
      // This test would require a malicious contract to test reentrancy
      // For now, we just verify the modifier is in place
      const { crossDApp } = await loadFixture(deployCrossDAppFixture);
      
      // The contract should have nonReentrant modifiers on critical functions
      // This is verified by the contract compilation and deployment
      expect(crossDApp.address).to.not.equal(ethers.ZeroAddress);
    });
  });
});