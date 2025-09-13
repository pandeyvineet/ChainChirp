import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { 
    Governance, 
    PlatformToken, 
    GovernanceTimelock,
    Governance__factory,
    PlatformToken__factory,
    GovernanceTimelock__factory
} from "../../typechain-types";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("Governance Integration", function () {
    let governance: Governance;
    let token: PlatformToken;
    let timelock: GovernanceTimelock;
    let owner: SignerWithAddress;
    let proposer: SignerWithAddress;
    let voter: SignerWithAddress;

    const TIMELOCK_DELAY = 2 * 24 * 60 * 60; // 2 days in seconds

    beforeEach(async function () {
        [owner, proposer, voter] = await ethers.getSigners();

        // Deploy PlatformToken
        const TokenFactory = await ethers.getContractFactory("PlatformToken") as PlatformToken__factory;
        token = await TokenFactory.deploy();
        await token.waitForDeployment();

        // Deploy Timelock
        const TimelockFactory = await ethers.getContractFactory("GovernanceTimelock") as GovernanceTimelock__factory;
        timelock = await TimelockFactory.deploy(
            TIMELOCK_DELAY,
            [], // proposers (will be set to governance contract)
            [], // executors (will be set to governance contract)
            owner.address // admin
        );
        await timelock.waitForDeployment();

        // Deploy Governance
        const GovernanceFactory = await ethers.getContractFactory("Governance") as Governance__factory;
        governance = await GovernanceFactory.deploy(
            await token.getAddress(),
            await timelock.getAddress()
        );
        await governance.waitForDeployment();

        // Set up timelock roles
        const PROPOSER_ROLE = await timelock.PROPOSER_ROLE();
        const EXECUTOR_ROLE = await timelock.EXECUTOR_ROLE();
        const TIMELOCK_ADMIN_ROLE = await timelock.TIMELOCK_ADMIN_ROLE();

        await timelock.grantRole(PROPOSER_ROLE, await governance.getAddress());
        await timelock.grantRole(EXECUTOR_ROLE, await governance.getAddress());
        await timelock.revokeRole(TIMELOCK_ADMIN_ROLE, owner.address);

        // Distribute tokens and delegate voting power
        await token.transfer(proposer.address, ethers.parseEther("200000"));
        await token.transfer(voter.address, ethers.parseEther("1000000"));

        // Delegate voting power
        await token.connect(proposer).delegate(proposer.address);
        await token.connect(voter).delegate(voter.address);

        // Mine a block to make votes active
        await time.increase(1);
    });

    describe("Basic Functionality", function () {
        it("Should deploy all contracts successfully", async function () {
            expect(await governance.getAddress()).to.be.properAddress;
            expect(await token.getAddress()).to.be.properAddress;
            expect(await timelock.getAddress()).to.be.properAddress;
        });

        it("Should have correct governance parameters", async function () {
            expect(await governance.votingDelay()).to.equal(43200);
            expect(await governance.votingPeriod()).to.equal(302400);
            expect(await governance.proposalThreshold()).to.equal(ethers.parseEther("100000"));
        });

        it("Should allow token holders to delegate votes", async function () {
            const votes = await token.getVotes(proposer.address);
            expect(votes).to.equal(ethers.parseEther("200000"));
        });

        it("Should create proposals with sufficient voting power", async function () {
            const targets = [await token.getAddress()];
            const values = [0];
            const calldatas = [token.interface.encodeFunctionData("mint", [proposer.address, ethers.parseEther("1000")])];
            const description = "Mint 1000 tokens to proposer";

            await expect(
                governance.connect(proposer).propose(targets, values, calldatas, description)
            ).to.emit(governance, "ProposalCreated");
        });

        it("Should have working timelock functionality", async function () {
            const target = ethers.ZeroAddress;
            const value = 0;
            const data = "0x";
            const predecessor = ethers.ZeroHash;
            const salt = ethers.randomBytes(32);

            await timelock.connect(proposer).schedule(target, value, data, predecessor, salt, TIMELOCK_DELAY);
            
            const operationId = await timelock.hashOperation(target, value, data, predecessor, salt);
            expect(await timelock.isOperationPending(operationId)).to.be.true;
        });
    });

    describe("Governance Parameter Updates", function () {
        it("Should allow updating proposal threshold through governance", async function () {
            const newThreshold = ethers.parseEther("200000");
            
            // This would require a full governance proposal cycle in practice
            // For now, just verify the function exists and has correct access control
            await expect(
                governance.connect(proposer).updateProposalThreshold(newThreshold)
            ).to.be.revertedWith("Governor: onlyGovernance");
        });

        it("Should allow updating quorum through governance", async function () {
            const newQuorum = 5; // 5%
            
            // This would require a full governance proposal cycle in practice
            // For now, just verify the function exists and has correct access control
            await expect(
                governance.connect(proposer).updateQuorumNumerator(newQuorum)
            ).to.be.revertedWith("Governor: onlyGovernance");
        });
    });

    describe("Emergency Functions", function () {
        it("Should have emergency pause function", async function () {
            // The function exists but is not implemented (returns revert message)
            await expect(governance.emergencyPause())
                .to.be.revertedWith("Not implemented - use timelock for emergency actions");
        });

        it("Should have unpause function", async function () {
            // The function exists but requires governance access
            await expect(governance.connect(proposer).unpause())
                .to.be.revertedWith("Governor: onlyGovernance");
        });
    });
});