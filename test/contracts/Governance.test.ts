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

describe("Governance", function () {
    let governance: Governance;
    let token: PlatformToken;
    let timelock: GovernanceTimelock;
    let owner: SignerWithAddress;
    let proposer: SignerWithAddress;
    let voter1: SignerWithAddress;
    let voter2: SignerWithAddress;
    let voter3: SignerWithAddress;
    let executor: SignerWithAddress;

    const VOTING_DELAY = 43200; // 1 day in blocks
    const VOTING_PERIOD = 302400; // 7 days in blocks
    const PROPOSAL_THRESHOLD = ethers.parseEther("100000"); // 100,000 tokens
    const QUORUM_PERCENTAGE = 4; // 4%
    const TIMELOCK_DELAY = 2 * 24 * 60 * 60; // 2 days in seconds

    beforeEach(async function () {
        [owner, proposer, voter1, voter2, voter3, executor] = await ethers.getSigners();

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
        await token.transfer(voter1.address, ethers.parseEther("1000000"));
        await token.transfer(voter2.address, ethers.parseEther("500000"));
        await token.transfer(voter3.address, ethers.parseEther("300000"));

        // Delegate voting power
        await token.connect(proposer).delegate(proposer.address);
        await token.connect(voter1).delegate(voter1.address);
        await token.connect(voter2).delegate(voter2.address);
        await token.connect(voter3).delegate(voter3.address);

        // Mine a block to make votes active
        await time.increase(1);
    });

    describe("Deployment", function () {
        it("Should set the correct token", async function () {
            expect(await governance.token()).to.equal(await token.getAddress());
        });

        it("Should set the correct timelock", async function () {
            expect(await governance.timelock()).to.equal(await timelock.getAddress());
        });

        it("Should have correct voting parameters", async function () {
            expect(await governance.votingDelay()).to.equal(VOTING_DELAY);
            expect(await governance.votingPeriod()).to.equal(VOTING_PERIOD);
            expect(await governance.proposalThreshold()).to.equal(PROPOSAL_THRESHOLD);
        });

        it("Should have correct quorum", async function () {
            const totalSupply = await token.totalSupply();
            const expectedQuorum = (totalSupply * BigInt(QUORUM_PERCENTAGE)) / BigInt(100);
            const actualQuorum = await governance.quorum(await time.latestBlock());
            expect(actualQuorum).to.equal(expectedQuorum);
        });
    });

    describe("Proposal Creation", function () {
        it("Should allow users with enough tokens to create proposals", async function () {
            const targets = [await token.getAddress()];
            const values = [0];
            const calldatas = [token.interface.encodeFunctionData("mint", [proposer.address, ethers.parseEther("1000")])];
            const description = "Mint 1000 tokens to proposer";

            await expect(
                governance.connect(proposer).propose(targets, values, calldatas, description)
            ).to.emit(governance, "ProposalCreated");
        });

        it("Should reject proposals from users without enough tokens", async function () {
            const targets = [await token.getAddress()];
            const values = [0];
            const calldatas = [token.interface.encodeFunctionData("mint", [voter3.address, ethers.parseEther("1000")])];
            const description = "Mint 1000 tokens";

            await expect(
                governance.connect(voter3).propose(targets, values, calldatas, description)
            ).to.be.revertedWith("Governance: proposer votes below proposal threshold");
        });

        it("Should reject proposals when contract is paused", async function () {
            await governance.emergencyPause();

            const targets = [await token.getAddress()];
            const values = [0];
            const calldatas = [token.interface.encodeFunctionData("mint", [proposer.address, ethers.parseEther("1000")])];
            const description = "Mint 1000 tokens";

            await expect(
                governance.connect(proposer).propose(targets, values, calldatas, description)
            ).to.be.revertedWith("Pausable: paused");
        });
    });

    describe("Voting", function () {
        let proposalId: bigint;

        beforeEach(async function () {
            const targets = [await token.getAddress()];
            const values = [0];
            const calldatas = [token.interface.encodeFunctionData("mint", [proposer.address, ethers.parseEther("1000")])];
            const description = "Mint 1000 tokens to proposer";

            const tx = await governance.connect(proposer).propose(targets, values, calldatas, description);
            const receipt = await tx.wait();
            const event = receipt?.logs.find(log => {
                try {
                    return governance.interface.parseLog(log)?.name === "ProposalCreated";
                } catch {
                    return false;
                }
            });
            
            if (event) {
                const parsedEvent = governance.interface.parseLog(event);
                proposalId = parsedEvent?.args[0];
            }

            // Move to voting period
            await time.increase(VOTING_DELAY + 1);
        });

        it("Should allow voting on active proposals", async function () {
            await expect(governance.connect(voter1).castVote(proposalId, 1))
                .to.emit(governance, "VoteCast")
                .withArgs(voter1.address, proposalId, 1, await token.getVotes(voter1.address, await time.latestBlock() - 1), "");
        });

        it("Should allow voting with reason", async function () {
            const reason = "I support this proposal";
            await expect(governance.connect(voter1).castVoteWithReason(proposalId, 1, reason))
                .to.emit(governance, "VoteCast")
                .withArgs(voter1.address, proposalId, 1, await token.getVotes(voter1.address, await time.latestBlock() - 1), reason);
        });

        it("Should prevent double voting", async function () {
            await governance.connect(voter1).castVote(proposalId, 1);
            
            await expect(governance.connect(voter1).castVote(proposalId, 1))
                .to.be.revertedWith("GovernorVotingSimple: vote already cast");
        });

        it("Should track voting correctly", async function () {
            await governance.connect(voter1).castVote(proposalId, 1); // For
            await governance.connect(voter2).castVote(proposalId, 0); // Against
            await governance.connect(voter3).castVote(proposalId, 2); // Abstain

            const votes = await governance.proposalVotes(proposalId);
            expect(votes.forVotes).to.equal(await token.getVotes(voter1.address, await governance.proposalSnapshot(proposalId)));
            expect(votes.againstVotes).to.equal(await token.getVotes(voter2.address, await governance.proposalSnapshot(proposalId)));
            expect(votes.abstainVotes).to.equal(await token.getVotes(voter3.address, await governance.proposalSnapshot(proposalId)));
        });

        it("Should reject voting when paused", async function () {
            await governance.emergencyPause();

            await expect(governance.connect(voter1).castVote(proposalId, 1))
                .to.be.revertedWith("Pausable: paused");
        });
    });

    describe("Proposal Execution", function () {
        let proposalId: bigint;
        let targets: string[];
        let values: number[];
        let calldatas: string[];
        let descriptionHash: string;

        beforeEach(async function () {
            targets = [await token.getAddress()];
            values = [0];
            calldatas = [token.interface.encodeFunctionData("mint", [proposer.address, ethers.parseEther("1000")])];
            const description = "Mint 1000 tokens to proposer";
            descriptionHash = ethers.id(description);

            const tx = await governance.connect(proposer).propose(targets, values, calldatas, description);
            const receipt = await tx.wait();
            const event = receipt?.logs.find(log => {
                try {
                    return governance.interface.parseLog(log)?.name === "ProposalCreated";
                } catch {
                    return false;
                }
            });
            
            if (event) {
                const parsedEvent = governance.interface.parseLog(event);
                proposalId = parsedEvent?.args[0];
            }

            // Move to voting period and vote
            await time.increase(VOTING_DELAY + 1);
            await governance.connect(voter1).castVote(proposalId, 1);
            await governance.connect(voter2).castVote(proposalId, 1);

            // Move past voting period
            await time.increase(VOTING_PERIOD + 1);
        });

        it("Should queue successful proposals", async function () {
            expect(await governance.state(proposalId)).to.equal(4); // Succeeded

            await expect(governance.queue(targets, values, calldatas, descriptionHash))
                .to.emit(governance, "ProposalQueued");

            expect(await governance.state(proposalId)).to.equal(5); // Queued
        });

        it("Should execute queued proposals after timelock delay", async function () {
            await governance.queue(targets, values, calldatas, descriptionHash);
            
            // Move past timelock delay
            await time.increase(TIMELOCK_DELAY + 1);

            const balanceBefore = await token.balanceOf(proposer.address);
            
            await expect(governance.execute(targets, values, calldatas, descriptionHash))
                .to.emit(governance, "ProposalExecuted");

            const balanceAfter = await token.balanceOf(proposer.address);
            expect(balanceAfter - balanceBefore).to.equal(ethers.parseEther("1000"));

            expect(await governance.state(proposalId)).to.equal(7); // Executed
        });

        it("Should reject execution before timelock delay", async function () {
            await governance.queue(targets, values, calldatas, descriptionHash);

            await expect(governance.execute(targets, values, calldatas, descriptionHash))
                .to.be.revertedWith("TimelockController: operation is not ready");
        });

        it("Should allow canceling proposals", async function () {
            await expect(governance.cancel(targets, values, calldatas, descriptionHash))
                .to.emit(governance, "ProposalCanceled");

            expect(await governance.state(proposalId)).to.equal(2); // Canceled
        });
    });

    describe("Quorum and Threshold Updates", function () {
        it("Should allow governance to update proposal threshold", async function () {
            const newThreshold = ethers.parseEther("200000");
            
            // Create proposal to update threshold
            const targets = [await governance.getAddress()];
            const values = [0];
            const calldatas = [governance.interface.encodeFunctionData("updateProposalThreshold", [newThreshold])];
            const description = "Update proposal threshold";

            const tx = await governance.connect(proposer).propose(targets, values, calldatas, description);
            const receipt = await tx.wait();
            const event = receipt?.logs.find(log => {
                try {
                    return governance.interface.parseLog(log)?.name === "ProposalCreated";
                } catch {
                    return false;
                }
            });
            
            let proposalId: bigint;
            if (event) {
                const parsedEvent = governance.interface.parseLog(event);
                proposalId = parsedEvent?.args[0];
            }

            // Vote and execute
            await time.increase(VOTING_DELAY + 1);
            await governance.connect(voter1).castVote(proposalId!, 1);
            await governance.connect(voter2).castVote(proposalId!, 1);
            await time.increase(VOTING_PERIOD + 1);

            const descriptionHash = ethers.id(description);
            await governance.queue(targets, values, calldatas, descriptionHash);
            await time.increase(TIMELOCK_DELAY + 1);
            
            await expect(governance.execute(targets, values, calldatas, descriptionHash))
                .to.emit(governance, "ProposalThresholdUpdated")
                .withArgs(PROPOSAL_THRESHOLD, newThreshold);

            expect(await governance.proposalThreshold()).to.equal(newThreshold);
        });

        it("Should allow governance to update quorum", async function () {
            const newQuorum = 5; // 5%
            
            // Create proposal to update quorum
            const targets = [await governance.getAddress()];
            const values = [0];
            const calldatas = [governance.interface.encodeFunctionData("updateQuorumNumerator", [newQuorum])];
            const description = "Update quorum to 5%";

            const tx = await governance.connect(proposer).propose(targets, values, calldatas, description);
            const receipt = await tx.wait();
            const event = receipt?.logs.find(log => {
                try {
                    return governance.interface.parseLog(log)?.name === "ProposalCreated";
                } catch {
                    return false;
                }
            });
            
            let proposalId: bigint;
            if (event) {
                const parsedEvent = governance.interface.parseLog(event);
                proposalId = parsedEvent?.args[0];
            }

            // Vote and execute
            await time.increase(VOTING_DELAY + 1);
            await governance.connect(voter1).castVote(proposalId!, 1);
            await governance.connect(voter2).castVote(proposalId!, 1);
            await time.increase(VOTING_PERIOD + 1);

            const descriptionHash = ethers.id(description);
            await governance.queue(targets, values, calldatas, descriptionHash);
            await time.increase(TIMELOCK_DELAY + 1);
            
            await expect(governance.execute(targets, values, calldatas, descriptionHash))
                .to.emit(governance, "QuorumUpdated")
                .withArgs(QUORUM_PERCENTAGE, newQuorum);

            expect(await governance.quorumNumerator()).to.equal(newQuorum);
        });
    });

    describe("Emergency Functions", function () {
        it("Should allow admin to emergency pause", async function () {
            await governance.emergencyPause();
            expect(await governance.paused()).to.be.true;
        });

        it("Should only allow governance to unpause", async function () {
            await governance.emergencyPause();

            await expect(governance.connect(owner).unpause())
                .to.be.revertedWith("Governance: caller is not governance");
        });

        it("Should allow governance to unpause", async function () {
            await governance.emergencyPause();
            
            // Create proposal to unpause
            const targets = [await governance.getAddress()];
            const values = [0];
            const calldatas = [governance.interface.encodeFunctionData("unpause", [])];
            const description = "Unpause governance";

            const tx = await governance.connect(proposer).propose(targets, values, calldatas, description);
            const receipt = await tx.wait();
            const event = receipt?.logs.find(log => {
                try {
                    return governance.interface.parseLog(log)?.name === "ProposalCreated";
                } catch {
                    return false;
                }
            });
            
            let proposalId: bigint;
            if (event) {
                const parsedEvent = governance.interface.parseLog(event);
                proposalId = parsedEvent?.args[0];
            }

            // Vote and execute
            await time.increase(VOTING_DELAY + 1);
            await governance.connect(voter1).castVote(proposalId!, 1);
            await governance.connect(voter2).castVote(proposalId!, 1);
            await time.increase(VOTING_PERIOD + 1);

            const descriptionHash = ethers.id(description);
            await governance.queue(targets, values, calldatas, descriptionHash);
            await time.increase(TIMELOCK_DELAY + 1);
            await governance.execute(targets, values, calldatas, descriptionHash);

            expect(await governance.paused()).to.be.false;
        });
    });

    describe("View Functions", function () {
        let proposalId: bigint;

        beforeEach(async function () {
            const targets = [await token.getAddress()];
            const values = [0];
            const calldatas = [token.interface.encodeFunctionData("mint", [proposer.address, ethers.parseEther("1000")])];
            const description = "Mint 1000 tokens";

            const tx = await governance.connect(proposer).propose(targets, values, calldatas, description);
            const receipt = await tx.wait();
            const event = receipt?.logs.find(log => {
                try {
                    return governance.interface.parseLog(log)?.name === "ProposalCreated";
                } catch {
                    return false;
                }
            });
            
            if (event) {
                const parsedEvent = governance.interface.parseLog(event);
                proposalId = parsedEvent?.args[0];
            }
        });

        it("Should return correct proposal snapshot", async function () {
            const snapshot = await governance.proposalSnapshot(proposalId);
            expect(snapshot).to.be.a("bigint");
        });

        it("Should return correct proposal deadline", async function () {
            const deadline = await governance.proposalDeadline(proposalId);
            expect(deadline).to.be.a("bigint");
        });

        it("Should return correct voting power", async function () {
            const votes = await governance.getVotes(voter1.address, await time.latestBlock() - 1);
            expect(votes).to.equal(await token.getVotes(voter1.address, await time.latestBlock() - 1));
        });

        it("Should track voting status correctly", async function () {
            expect(await governance.hasVoted(proposalId, voter1.address)).to.be.false;
            
            await time.increase(VOTING_DELAY + 1);
            await governance.connect(voter1).castVote(proposalId, 1);
            
            expect(await governance.hasVoted(proposalId, voter1.address)).to.be.true;
        });
    });
});