import { expect } from "chai";
import { ethers } from "hardhat";
import { PlatformToken } from "../../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("PlatformToken", function () {
    let platformToken: PlatformToken;
    let owner: SignerWithAddress;
    let user1: SignerWithAddress;
    let user2: SignerWithAddress;

    beforeEach(async function () {
        [owner, user1, user2] = await ethers.getSigners();

        const PlatformTokenFactory = await ethers.getContractFactory("PlatformToken");
        platformToken = await PlatformTokenFactory.deploy();
        await platformToken.waitForDeployment();
    });

    describe("Deployment", function () {
        it("Should set the correct name and symbol", async function () {
            expect(await platformToken.name()).to.equal("Social Platform Token");
            expect(await platformToken.symbol()).to.equal("SPT");
        });

        it("Should mint initial supply to deployer", async function () {
            const initialSupply = ethers.parseEther("100000000"); // 100 million
            expect(await platformToken.balanceOf(owner.address)).to.equal(initialSupply);
            expect(await platformToken.totalSupply()).to.equal(initialSupply);
        });

        it("Should set correct decimals", async function () {
            expect(await platformToken.decimals()).to.equal(18);
        });
    });

    describe("Minting", function () {
        it("Should allow minter to mint tokens", async function () {
            const mintAmount = ethers.parseEther("1000");
            const initialBalance = await platformToken.balanceOf(user1.address);
            
            await platformToken.mint(user1.address, mintAmount);
            
            expect(await platformToken.balanceOf(user1.address)).to.equal(initialBalance + mintAmount);
        });

        it("Should prevent minting to zero address", async function () {
            const mintAmount = ethers.parseEther("1000");
            
            await expect(
                platformToken.mint(ethers.ZeroAddress, mintAmount)
            ).to.be.revertedWith("PlatformToken: cannot mint to zero address");
        });

        it("Should prevent minting zero amount", async function () {
            await expect(
                platformToken.mint(user1.address, 0)
            ).to.be.revertedWith("PlatformToken: amount must be greater than zero");
        });

        it("Should prevent minting beyond max supply", async function () {
            const maxSupply = ethers.parseEther("1000000000"); // 1 billion
            const currentSupply = await platformToken.totalSupply();
            const excessAmount = maxSupply - currentSupply + ethers.parseEther("1");
            
            await expect(
                platformToken.mint(user1.address, excessAmount)
            ).to.be.revertedWith("PlatformToken: would exceed max supply");
        });

        it("Should prevent non-minter from minting", async function () {
            const mintAmount = ethers.parseEther("1000");
            
            await expect(
                platformToken.connect(user1).mint(user2.address, mintAmount)
            ).to.be.revertedWith("BaseContract: caller is not a minter");
        });

        it("Should emit TokensMinted event", async function () {
            const mintAmount = ethers.parseEther("1000");
            
            await expect(platformToken.mint(user1.address, mintAmount))
                .to.emit(platformToken, "TokensMinted")
                .withArgs(user1.address, mintAmount);
        });
    });

    describe("Burning", function () {
        beforeEach(async function () {
            // Give user1 some tokens to burn
            await platformToken.mint(user1.address, ethers.parseEther("1000"));
        });

        it("Should allow user to burn their tokens", async function () {
            const burnAmount = ethers.parseEther("500");
            const initialBalance = await platformToken.balanceOf(user1.address);
            
            await platformToken.connect(user1).burn(burnAmount);
            
            expect(await platformToken.balanceOf(user1.address)).to.equal(initialBalance - burnAmount);
        });

        it("Should prevent burning zero amount", async function () {
            await expect(
                platformToken.connect(user1).burn(0)
            ).to.be.revertedWith("PlatformToken: amount must be greater than zero");
        });

        it("Should prevent burning more than balance", async function () {
            const balance = await platformToken.balanceOf(user1.address);
            const excessAmount = balance + ethers.parseEther("1");
            
            await expect(
                platformToken.connect(user1).burn(excessAmount)
            ).to.be.revertedWith("PlatformToken: insufficient balance");
        });

        it("Should emit TokensBurned event", async function () {
            const burnAmount = ethers.parseEther("500");
            
            await expect(platformToken.connect(user1).burn(burnAmount))
                .to.emit(platformToken, "TokensBurned")
                .withArgs(user1.address, burnAmount);
        });
    });

    describe("Transfers", function () {
        beforeEach(async function () {
            // Give user1 some tokens
            await platformToken.mint(user1.address, ethers.parseEther("1000"));
        });

        it("Should allow token transfers", async function () {
            const transferAmount = ethers.parseEther("100");
            const initialBalance1 = await platformToken.balanceOf(user1.address);
            const initialBalance2 = await platformToken.balanceOf(user2.address);
            
            await platformToken.connect(user1).transfer(user2.address, transferAmount);
            
            expect(await platformToken.balanceOf(user1.address)).to.equal(initialBalance1 - transferAmount);
            expect(await platformToken.balanceOf(user2.address)).to.equal(initialBalance2 + transferAmount);
        });

        it("Should prevent transfers when paused", async function () {
            await platformToken.pause();
            
            await expect(
                platformToken.connect(user1).transfer(user2.address, ethers.parseEther("100"))
            ).to.be.revertedWith("Pausable: paused");
        });
    });

    describe("Emergency Functions", function () {
        it("Should allow admin to emergency withdraw ETH", async function () {
            // Send some ETH to the contract
            await owner.sendTransaction({
                to: await platformToken.getAddress(),
                value: ethers.parseEther("1")
            });
            
            const initialBalance = await ethers.provider.getBalance(user1.address);
            await platformToken.emergencyWithdraw(ethers.ZeroAddress, user1.address, ethers.parseEther("1"));
            const finalBalance = await ethers.provider.getBalance(user1.address);
            
            expect(finalBalance - initialBalance).to.equal(ethers.parseEther("1"));
        });

        it("Should prevent non-admin from emergency withdraw", async function () {
            await expect(
                platformToken.connect(user1).emergencyWithdraw(ethers.ZeroAddress, user1.address, ethers.parseEther("1"))
            ).to.be.revertedWith("BaseContract: caller is not an admin");
        });
    });

    describe("Interface Compliance", function () {
        it("Should implement IPlatformToken interface", async function () {
            // Test all interface functions exist and work
            expect(await platformToken.balanceOf(owner.address)).to.be.a("bigint");
            expect(await platformToken.totalSupply()).to.be.a("bigint");
            
            // Test mint function
            await expect(platformToken.mint(user1.address, ethers.parseEther("100"))).to.not.be.reverted;
            
            // Test burn function
            await expect(platformToken.connect(user1).burn(ethers.parseEther("50"))).to.not.be.reverted;
            
            // Test transfer function
            await expect(platformToken.connect(user1).transfer(user2.address, ethers.parseEther("25"))).to.not.be.reverted;
        });
    });
});