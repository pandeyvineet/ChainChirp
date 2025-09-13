import { expect } from "chai";
import { ethers } from "hardhat";
import { BaseContract, PlatformToken } from "../../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("BaseContract", function () {
    let baseContract: PlatformToken; // Using PlatformToken as it extends BaseContract
    let owner: SignerWithAddress;
    let admin: SignerWithAddress;
    let operator: SignerWithAddress;
    let minter: SignerWithAddress;
    let pauser: SignerWithAddress;
    let user: SignerWithAddress;

    beforeEach(async function () {
        [owner, admin, operator, minter, pauser, user] = await ethers.getSigners();

        const PlatformTokenFactory = await ethers.getContractFactory("PlatformToken");
        baseContract = await PlatformTokenFactory.deploy();
        await baseContract.waitForDeployment();
    });

    describe("Access Control", function () {
        it("Should set deployer as default admin", async function () {
            const DEFAULT_ADMIN_ROLE = await baseContract.DEFAULT_ADMIN_ROLE();
            const ADMIN_ROLE = await baseContract.ADMIN_ROLE();
            
            expect(await baseContract.hasRole(DEFAULT_ADMIN_ROLE, owner.address)).to.be.true;
            expect(await baseContract.hasRole(ADMIN_ROLE, owner.address)).to.be.true;
        });

        it("Should allow admin to grant roles", async function () {
            const OPERATOR_ROLE = await baseContract.OPERATOR_ROLE();
            
            await baseContract.grantRole(OPERATOR_ROLE, operator.address);
            expect(await baseContract.hasRole(OPERATOR_ROLE, operator.address)).to.be.true;
        });

        it("Should allow admin to revoke roles", async function () {
            const MINTER_ROLE = await baseContract.MINTER_ROLE();
            
            // Grant role first
            await baseContract.grantRole(MINTER_ROLE, minter.address);
            expect(await baseContract.hasRole(MINTER_ROLE, minter.address)).to.be.true;
            
            // Revoke role
            await baseContract.revokeRole(MINTER_ROLE, minter.address);
            expect(await baseContract.hasRole(MINTER_ROLE, minter.address)).to.be.false;
        });

        it("Should prevent non-admin from granting roles", async function () {
            const OPERATOR_ROLE = await baseContract.OPERATOR_ROLE();
            
            await expect(
                baseContract.connect(user).grantRole(OPERATOR_ROLE, operator.address)
            ).to.be.revertedWith("BaseContract: caller is not an admin");
        });

        it("Should prevent non-admin from revoking roles", async function () {
            const MINTER_ROLE = await baseContract.MINTER_ROLE();
            
            await expect(
                baseContract.connect(user).revokeRole(MINTER_ROLE, owner.address)
            ).to.be.revertedWith("BaseContract: caller is not an admin");
        });
    });

    describe("Pausable Functionality", function () {
        it("Should allow pauser to pause contract", async function () {
            await baseContract.pause();
            expect(await baseContract.paused()).to.be.true;
        });

        it("Should allow pauser to unpause contract", async function () {
            await baseContract.pause();
            await baseContract.unpause();
            expect(await baseContract.paused()).to.be.false;
        });

        it("Should prevent non-pauser from pausing", async function () {
            await expect(
                baseContract.connect(user).pause()
            ).to.be.revertedWith("BaseContract: caller is not a pauser");
        });

        it("Should prevent non-pauser from unpausing", async function () {
            await baseContract.pause();
            await expect(
                baseContract.connect(user).unpause()
            ).to.be.revertedWith("BaseContract: caller is not a pauser");
        });
    });

    describe("Role-based Access Modifiers", function () {
        it("Should enforce onlyMinter modifier", async function () {
            // This test uses PlatformToken's mint function which has onlyMinter modifier
            await expect(
                baseContract.connect(user).mint(user.address, ethers.parseEther("100"))
            ).to.be.revertedWith("BaseContract: caller is not a minter");
        });

        it("Should allow minter to call minter-only functions", async function () {
            // Owner has minter role by default
            await expect(
                baseContract.mint(user.address, ethers.parseEther("100"))
            ).to.not.be.reverted;
        });
    });

    describe("Events", function () {
        it("Should emit RoleGranted event", async function () {
            const OPERATOR_ROLE = await baseContract.OPERATOR_ROLE();
            
            await expect(baseContract.grantRole(OPERATOR_ROLE, operator.address))
                .to.emit(baseContract, "RoleGranted")
                .withArgs(OPERATOR_ROLE, operator.address, owner.address);
        });

        it("Should emit RoleRevoked event", async function () {
            const MINTER_ROLE = await baseContract.MINTER_ROLE();
            
            // Grant role first
            await baseContract.grantRole(MINTER_ROLE, minter.address);
            
            await expect(baseContract.revokeRole(MINTER_ROLE, minter.address))
                .to.emit(baseContract, "RoleRevoked")
                .withArgs(MINTER_ROLE, minter.address, owner.address);
        });
    });
});