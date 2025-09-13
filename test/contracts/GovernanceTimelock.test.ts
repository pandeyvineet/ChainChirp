import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { 
    GovernanceTimelock,
    GovernanceTimelock__factory
} from "../../typechain-types";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("GovernanceTimelock", function () {
    let timelock: GovernanceTimelock;
    let admin: SignerWithAddress;
    let proposer: SignerWithAddress;
    let executor: SignerWithAddress;
    let user: SignerWithAddress;

    const MIN_DELAY = 2 * 24 * 60 * 60; // 2 days in seconds

    beforeEach(async function () {
        [admin, proposer, executor, user] = await ethers.getSigners();

        const TimelockFactory = await ethers.getContractFactory("GovernanceTimelock") as GovernanceTimelock__factory;
        timelock = await TimelockFactory.deploy(
            MIN_DELAY,
            [proposer.address],
            [executor.address],
            admin.address
        );
        await timelock.waitForDeployment();
    });

    describe("Deployment", function () {
        it("Should set the correct minimum delay", async function () {
            expect(await timelock.getMinDelay()).to.equal(MIN_DELAY);
        });

        it("Should grant proposer role", async function () {
            const PROPOSER_ROLE = await timelock.PROPOSER_ROLE();
            expect(await timelock.hasRole(PROPOSER_ROLE, proposer.address)).to.be.true;
        });

        it("Should grant executor role", async function () {
            const EXECUTOR_ROLE = await timelock.EXECUTOR_ROLE();
            expect(await timelock.hasRole(EXECUTOR_ROLE, executor.address)).to.be.true;
        });

        it("Should grant admin role", async function () {
            const TIMELOCK_ADMIN_ROLE = await timelock.TIMELOCK_ADMIN_ROLE();
            expect(await timelock.hasRole(TIMELOCK_ADMIN_ROLE, admin.address)).to.be.true;
        });
    });

    describe("Operation Scheduling", function () {
        it("Should allow proposers to schedule operations", async function () {
            const target = await timelock.getAddress();
            const value = 0;
            const data = "0x";
            const predecessor = ethers.ZeroHash;
            const salt = ethers.randomBytes(32);
            const delay = MIN_DELAY;

            await expect(
                timelock.connect(proposer).schedule(target, value, data, predecessor, salt, delay)
            ).to.emit(timelock, "CallScheduled");
        });

        it("Should reject scheduling from non-proposers", async function () {
            const target = await timelock.getAddress();
            const value = 0;
            const data = "0x";
            const predecessor = ethers.ZeroHash;
            const salt = ethers.randomBytes(32);
            const delay = MIN_DELAY;

            await expect(
                timelock.connect(user).schedule(target, value, data, predecessor, salt, delay)
            ).to.be.revertedWith("AccessControl:");
        });

        it("Should reject scheduling with insufficient delay", async function () {
            const target = await timelock.getAddress();
            const value = 0;
            const data = "0x";
            const predecessor = ethers.ZeroHash;
            const salt = ethers.randomBytes(32);
            const delay = MIN_DELAY - 1;

            await expect(
                timelock.connect(proposer).schedule(target, value, data, predecessor, salt, delay)
            ).to.be.revertedWith("TimelockController: insufficient delay");
        });
    });

    describe("Operation Execution", function () {
        let operationId: string;
        const target = ethers.ZeroAddress;
        const value = 0;
        const data = "0x";
        const predecessor = ethers.ZeroHash;
        const salt = ethers.randomBytes(32);

        beforeEach(async function () {
            await timelock.connect(proposer).schedule(target, value, data, predecessor, salt, MIN_DELAY);
            operationId = await timelock.hashOperation(target, value, data, predecessor, salt);
        });

        it("Should allow executors to execute ready operations", async function () {
            await time.increase(MIN_DELAY);

            await expect(
                timelock.connect(executor).execute(target, value, data, predecessor, salt)
            ).to.emit(timelock, "CallExecuted");
        });

        it("Should reject execution before delay", async function () {
            await expect(
                timelock.connect(executor).execute(target, value, data, predecessor, salt)
            ).to.be.revertedWith("TimelockController: operation is not ready");
        });

        it("Should reject execution from non-executors", async function () {
            await time.increase(MIN_DELAY);

            await expect(
                timelock.connect(user).execute(target, value, data, predecessor, salt)
            ).to.be.revertedWith("AccessControl:");
        });

        it("Should check if operation is ready", async function () {
            expect(await timelock.isOperationReady(operationId)).to.be.false;
            
            await time.increase(MIN_DELAY);
            
            expect(await timelock.isOperationReady(operationId)).to.be.true;
        });

        it("Should check if operation is pending", async function () {
            expect(await timelock.isOperationPending(operationId)).to.be.true;
            
            await time.increase(MIN_DELAY);
            await timelock.connect(executor).execute(target, value, data, predecessor, salt);
            
            expect(await timelock.isOperationPending(operationId)).to.be.false;
        });

        it("Should check if operation is done", async function () {
            expect(await timelock.isOperationDone(operationId)).to.be.false;
            
            await time.increase(MIN_DELAY);
            await timelock.connect(executor).execute(target, value, data, predecessor, salt);
            
            expect(await timelock.isOperationDone(operationId)).to.be.true;
        });
    });

    describe("Batch Operations", function () {
        it("Should allow scheduling batch operations", async function () {
            const targets = [ethers.ZeroAddress, ethers.ZeroAddress];
            const values = [0, 0];
            const datas = ["0x", "0x"];
            const predecessor = ethers.ZeroHash;
            const salt = ethers.randomBytes(32);
            const delay = MIN_DELAY;

            await expect(
                timelock.connect(proposer).scheduleBatch(targets, values, datas, predecessor, salt, delay)
            ).to.emit(timelock, "CallScheduled");
        });

        it("Should allow executing batch operations", async function () {
            const targets = [ethers.ZeroAddress, ethers.ZeroAddress];
            const values = [0, 0];
            const datas = ["0x", "0x"];
            const predecessor = ethers.ZeroHash;
            const salt = ethers.randomBytes(32);

            await timelock.connect(proposer).scheduleBatch(targets, values, datas, predecessor, salt, MIN_DELAY);
            await time.increase(MIN_DELAY);

            await expect(
                timelock.connect(executor).executeBatch(targets, values, datas, predecessor, salt)
            ).to.emit(timelock, "CallExecuted");
        });
    });

    describe("Operation Cancellation", function () {
        let operationId: string;
        const target = ethers.ZeroAddress;
        const value = 0;
        const data = "0x";
        const predecessor = ethers.ZeroHash;
        const salt = ethers.randomBytes(32);

        beforeEach(async function () {
            await timelock.connect(proposer).schedule(target, value, data, predecessor, salt, MIN_DELAY);
            operationId = await timelock.hashOperation(target, value, data, predecessor, salt);
        });

        it("Should allow proposers to cancel operations", async function () {
            await expect(
                timelock.connect(proposer).cancel(operationId)
            ).to.emit(timelock, "Cancelled");
        });

        it("Should reject cancellation from non-proposers", async function () {
            await expect(
                timelock.connect(user).cancel(operationId)
            ).to.be.revertedWith("AccessControl:");
        });

        it("Should prevent execution of cancelled operations", async function () {
            await timelock.connect(proposer).cancel(operationId);
            await time.increase(MIN_DELAY);

            await expect(
                timelock.connect(executor).execute(target, value, data, predecessor, salt)
            ).to.be.revertedWith("TimelockController: operation cannot be performed");
        });
    });

    describe("Role Management", function () {
        it("Should allow admin to grant roles", async function () {
            const PROPOSER_ROLE = await timelock.PROPOSER_ROLE();
            
            await timelock.connect(admin).grantRole(PROPOSER_ROLE, user.address);
            
            expect(await timelock.hasRole(PROPOSER_ROLE, user.address)).to.be.true;
        });

        it("Should allow admin to revoke roles", async function () {
            const PROPOSER_ROLE = await timelock.PROPOSER_ROLE();
            
            await timelock.connect(admin).revokeRole(PROPOSER_ROLE, proposer.address);
            
            expect(await timelock.hasRole(PROPOSER_ROLE, proposer.address)).to.be.false;
        });

        it("Should allow role holders to renounce their roles", async function () {
            const PROPOSER_ROLE = await timelock.PROPOSER_ROLE();
            
            await timelock.connect(proposer).renounceRole(PROPOSER_ROLE, proposer.address);
            
            expect(await timelock.hasRole(PROPOSER_ROLE, proposer.address)).to.be.false;
        });
    });

    describe("Delay Updates", function () {
        it("Should allow updating minimum delay through governance", async function () {
            const newDelay = MIN_DELAY * 2;
            const target = await timelock.getAddress();
            const value = 0;
            const data = timelock.interface.encodeFunctionData("updateDelay", [newDelay]);
            const predecessor = ethers.ZeroHash;
            const salt = ethers.randomBytes(32);

            // Schedule the delay update
            await timelock.connect(proposer).schedule(target, value, data, predecessor, salt, MIN_DELAY);
            await time.increase(MIN_DELAY);

            // Execute the delay update
            await expect(
                timelock.connect(executor).execute(target, value, data, predecessor, salt)
            ).to.emit(timelock, "MinDelayChange")
            .withArgs(MIN_DELAY, newDelay);

            expect(await timelock.getMinDelay()).to.equal(newDelay);
        });
    });

    describe("ETH Handling", function () {
        it("Should receive ETH", async function () {
            const amount = ethers.parseEther("1");
            
            await expect(
                admin.sendTransaction({
                    to: await timelock.getAddress(),
                    value: amount
                })
            ).to.changeEtherBalance(timelock, amount);
        });

        it("Should execute ETH transfers", async function () {
            // Send ETH to timelock
            const amount = ethers.parseEther("1");
            await admin.sendTransaction({
                to: await timelock.getAddress(),
                value: amount
            });

            // Schedule ETH transfer
            const target = user.address;
            const value = amount;
            const data = "0x";
            const predecessor = ethers.ZeroHash;
            const salt = ethers.randomBytes(32);

            await timelock.connect(proposer).schedule(target, value, data, predecessor, salt, MIN_DELAY);
            await time.increase(MIN_DELAY);

            // Execute ETH transfer
            await expect(
                timelock.connect(executor).execute(target, value, data, predecessor, salt)
            ).to.changeEtherBalance(user, amount);
        });
    });
});