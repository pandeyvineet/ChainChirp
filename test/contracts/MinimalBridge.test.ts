import { expect } from "chai";
import { ethers } from "hardhat";

describe("Minimal Bridge Test", function () {
    it("Should work with basic ethers functionality", async function () {
        const [owner] = await ethers.getSigners();
        expect(owner.address).to.not.equal(ethers.constants.AddressZero);
        
        const balance = await owner.getBalance();
        expect(balance.gt(0)).to.be.true;
    });
});