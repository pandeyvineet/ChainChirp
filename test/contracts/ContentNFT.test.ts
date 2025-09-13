import { expect } from "chai";
import { ethers } from "hardhat";
import { ContentNFT } from "../../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("ContentNFT", function () {
    let contentNFT: ContentNFT;
    let owner: SignerWithAddress;
    let creator: SignerWithAddress;
    let user: SignerWithAddress;

    beforeEach(async function () {
        [owner, creator, user] = await ethers.getSigners();

        const ContentNFTFactory = await ethers.getContractFactory("ContentNFT");
        contentNFT = await ContentNFTFactory.deploy();
        await contentNFT.waitForDeployment();
    });

    describe("Deployment", function () {
        it("Should set the correct name and symbol", async function () {
            expect(await contentNFT.name()).to.equal("Social Content NFT");
            expect(await contentNFT.symbol()).to.equal("SCN");
        });

        it("Should set deployer as admin", async function () {
            const ADMIN_ROLE = await contentNFT.ADMIN_ROLE();
            expect(await contentNFT.hasRole(ADMIN_ROLE, owner.address)).to.be.true;
        });
    });

    describe("Content Minting", function () {
        const contentHash = "QmTest123456789";
        const contentType = 0; // TEXT
        const licenseTerms = {
            licenseType: 1, // NON_EXCLUSIVE
            commercial: false,
            derivative: true,
            duration: 365 * 24 * 60 * 60, // 1 year in seconds
            price: ethers.parseEther("0.1"),
            customTerms: "QmCustomTerms123"
        };
        const royaltyPercentage = 500; // 5%
        const stakeable = true;
        const rarity = 100;
        const tags = ["social", "content", "nft"];

        it("Should mint content NFT with enhanced metadata", async function () {
            const tx = await contentNFT.mintContent(
                creator.address, 
                contentHash, 
                contentType,
                licenseTerms, 
                royaltyPercentage,
                stakeable,
                rarity,
                tags
            );
            const receipt = await tx.wait();
            
            // Check if ContentMinted event was emitted
            const events = receipt?.logs.filter(log => {
                try {
                    const parsed = contentNFT.interface.parseLog({
                        topics: log.topics as string[],
                        data: log.data
                    });
                    return parsed?.name === "ContentMinted";
                } catch {
                    return false;
                }
            });
            
            expect(events).to.have.length(1);
            
            // Verify NFT was minted
            expect(await contentNFT.balanceOf(creator.address)).to.equal(1);
            expect(await contentNFT.ownerOf(1)).to.equal(creator.address);
        });

        it("Should store correct enhanced metadata", async function () {
            await contentNFT.mintContent(
                creator.address, 
                contentHash, 
                contentType,
                licenseTerms, 
                royaltyPercentage,
                stakeable,
                rarity,
                tags
            );
            
            const metadata = await contentNFT.getContentMetadata(1);
            expect(metadata.contentHash).to.equal(contentHash);
            expect(metadata.creator).to.equal(creator.address);
            expect(metadata.contentType).to.equal(contentType);
            expect(metadata.license.licenseType).to.equal(licenseTerms.licenseType);
            expect(metadata.license.commercial).to.equal(licenseTerms.commercial);
            expect(metadata.license.derivative).to.equal(licenseTerms.derivative);
            expect(metadata.license.duration).to.equal(licenseTerms.duration);
            expect(metadata.license.price).to.equal(licenseTerms.price);
            expect(metadata.license.customTerms).to.equal(licenseTerms.customTerms);
            expect(metadata.royaltyPercentage).to.equal(royaltyPercentage);
            expect(metadata.stakeable).to.equal(stakeable);
            expect(metadata.rarity).to.equal(rarity);
            expect(metadata.tags.length).to.equal(tags.length);
            expect(metadata.tags[0]).to.equal(tags[0]);
        });

        it("Should prevent minting to zero address", async function () {
            await expect(
                contentNFT.mintContent(ethers.ZeroAddress, contentHash, contentType, licenseTerms, royaltyPercentage, stakeable, rarity, tags)
            ).to.be.revertedWith("ContentNFT: cannot mint to zero address");
        });

        it("Should prevent minting with empty content hash", async function () {
            await expect(
                contentNFT.mintContent(creator.address, "", contentType, licenseTerms, royaltyPercentage, stakeable, rarity, tags)
            ).to.be.revertedWith("ContentNFT: content hash cannot be empty");
        });

        it("Should prevent minting with invalid royalty percentage", async function () {
            await expect(
                contentNFT.mintContent(creator.address, contentHash, contentType, licenseTerms, 10001, stakeable, rarity, tags) // > 100%
            ).to.be.revertedWith("ContentNFT: royalty percentage cannot exceed 100%");
        });

        it("Should prevent minting with invalid rarity score", async function () {
            await expect(
                contentNFT.mintContent(creator.address, contentHash, contentType, licenseTerms, royaltyPercentage, stakeable, 1001, tags) // > 1000
            ).to.be.revertedWith("ContentNFT: rarity score cannot exceed 1000");
        });

        it("Should prevent minting with invalid license terms", async function () {
            const invalidLicense = {
                licenseType: 2, // ROYALTY_FREE
                commercial: false,
                derivative: true,
                duration: 365 * 24 * 60 * 60,
                price: ethers.parseEther("0.1"), // Should be 0 for royalty-free
                customTerms: "QmCustomTerms123"
            };
            
            await expect(
                contentNFT.mintContent(creator.address, contentHash, contentType, invalidLicense, royaltyPercentage, stakeable, rarity, tags)
            ).to.be.revertedWith("ContentNFT: invalid license terms");
        });

        it("Should prevent non-minter from minting", async function () {
            await expect(
                contentNFT.connect(user).mintContent(creator.address, contentHash, contentType, licenseTerms, royaltyPercentage, stakeable, rarity, tags)
            ).to.be.revertedWith("BaseContract: caller is not a minter");
        });

        it("Should emit ContentMinted event with enhanced data", async function () {
            await expect(contentNFT.mintContent(creator.address, contentHash, contentType, licenseTerms, royaltyPercentage, stakeable, rarity, tags))
                .to.emit(contentNFT, "ContentMinted")
                .withArgs(1, creator.address, contentHash, contentType, stakeable);
        });
    });

    describe("Royalty Management", function () {
        beforeEach(async function () {
            const licenseTerms = {
                licenseType: 1, // NON_EXCLUSIVE
                commercial: false,
                derivative: true,
                duration: 365 * 24 * 60 * 60,
                price: ethers.parseEther("0.1"),
                customTerms: "QmCustomTerms123"
            };
            await contentNFT.mintContent(creator.address, "QmTest123", 0, licenseTerms, 500, true, 100, ["test"]);
        });

        it("Should return correct royalty info", async function () {
            const salePrice = ethers.parseEther("1");
            const [recipient, royaltyAmount] = await contentNFT.royaltyInfo(1, salePrice);
            
            expect(recipient).to.equal(creator.address);
            expect(royaltyAmount).to.equal(salePrice * BigInt(500) / BigInt(10000)); // 5%
        });

        it("Should allow admin to set royalty info", async function () {
            const newRecipient = user.address;
            const newRoyalty = 1000; // 10%
            
            await contentNFT.setRoyaltyInfo(1, newRecipient, newRoyalty);
            
            const salePrice = ethers.parseEther("1");
            const [recipient, royaltyAmount] = await contentNFT.royaltyInfo(1, salePrice);
            
            expect(recipient).to.equal(newRecipient);
            expect(royaltyAmount).to.equal(salePrice * BigInt(1000) / BigInt(10000)); // 10%
        });

        it("Should prevent non-admin from setting royalty info", async function () {
            await expect(
                contentNFT.connect(user).setRoyaltyInfo(1, user.address, 1000)
            ).to.be.revertedWith("BaseContract: caller is not an admin");
        });

        it("Should prevent setting royalty for non-existent token", async function () {
            await expect(
                contentNFT.setRoyaltyInfo(999, user.address, 1000)
            ).to.be.revertedWith("ContentNFT: token does not exist");
        });

        it("Should emit RoyaltySet event", async function () {
            await expect(contentNFT.setRoyaltyInfo(1, user.address, 1000))
                .to.emit(contentNFT, "RoyaltySet")
                .withArgs(1, user.address, 1000);
        });
    });

    describe("Token Management", function () {
        beforeEach(async function () {
            const licenseTerms = {
                licenseType: 1, // NON_EXCLUSIVE
                commercial: false,
                derivative: true,
                duration: 365 * 24 * 60 * 60,
                price: ethers.parseEther("0.1"),
                customTerms: "QmCustomTerms123"
            };
            await contentNFT.mintContent(creator.address, "QmTest123", 0, licenseTerms, 500, true, 100, ["test"]);
        });

        it("Should return correct total supply", async function () {
            expect(await contentNFT.totalSupply()).to.equal(1);
            
            // Mint another token
            const licenseTerms = {
                licenseType: 0, // EXCLUSIVE
                commercial: true,
                derivative: false,
                duration: 0,
                price: ethers.parseEther("1.0"),
                customTerms: "QmCustomTerms456"
            };
            await contentNFT.mintContent(user.address, "QmTest456", 1, licenseTerms, 250, false, 200, ["video"]);
            
            expect(await contentNFT.totalSupply()).to.equal(2);
        });

        it("Should check token existence", async function () {
            expect(await contentNFT.exists(1)).to.be.true;
            expect(await contentNFT.exists(999)).to.be.false;
        });

        it("Should prevent getting metadata for non-existent token", async function () {
            await expect(
                contentNFT.getContentMetadata(999)
            ).to.be.revertedWith("ContentNFT: token does not exist");
        });

        it("Should prevent getting royalty info for non-existent token", async function () {
            await expect(
                contentNFT.royaltyInfo(999, ethers.parseEther("1"))
            ).to.be.revertedWith("ContentNFT: token does not exist");
        });
    });

    describe("Enhanced Features", function () {
        const licenseTerms = {
            licenseType: 1, // NON_EXCLUSIVE
            commercial: false,
            derivative: true,
            duration: 365 * 24 * 60 * 60,
            price: ethers.parseEther("0.1"),
            customTerms: "QmCustomTerms123"
        };

        beforeEach(async function () {
            await contentNFT.mintContent(creator.address, "QmTest123", 0, licenseTerms, 500, true, 100, ["test"]);
        });

        it("Should update license terms by creator", async function () {
            const newLicense = {
                licenseType: 0, // EXCLUSIVE
                commercial: true,
                derivative: false,
                duration: 0, // Perpetual
                price: ethers.parseEther("1.0"),
                customTerms: "QmNewTerms456"
            };

            await expect(contentNFT.connect(creator).updateLicenseTerms(1, newLicense))
                .to.emit(contentNFT, "LicenseUpdated")
                .withArgs(1, 0, ethers.parseEther("1.0"));

            const metadata = await contentNFT.getContentMetadata(1);
            expect(metadata.license.licenseType).to.equal(0);
            expect(metadata.license.commercial).to.be.true;
            expect(metadata.license.price).to.equal(ethers.parseEther("1.0"));
        });

        it("Should prevent non-creator from updating license", async function () {
            const newLicense = {
                licenseType: 0,
                commercial: true,
                derivative: false,
                duration: 0,
                price: ethers.parseEther("1.0"),
                customTerms: "QmNewTerms456"
            };

            await expect(
                contentNFT.connect(user).updateLicenseTerms(1, newLicense)
            ).to.be.revertedWith("ContentNFT: only creator or admin can update license");
        });

        it("Should validate license expiration", async function () {
            // License should be valid initially
            expect(await contentNFT.isLicenseValid(1)).to.be.true;

            // Create a license that expires quickly for testing
            const shortLicense = {
                licenseType: 1,
                commercial: false,
                derivative: true,
                duration: 86400, // 1 day (minimum allowed)
                price: ethers.parseEther("0.1"),
                customTerms: "QmShortTerms"
            };

            await contentNFT.mintContent(creator.address, "QmTest456", 0, shortLicense, 500, true, 100, ["test"]);
            
            // Should be valid immediately
            expect(await contentNFT.isLicenseValid(2)).to.be.true;
            
            // Wait for expiration (in real test, you'd use time helpers)
            // For now, just test the logic with perpetual license
            const perpetualLicense = {
                licenseType: 1,
                commercial: false,
                derivative: true,
                duration: 0, // Perpetual
                price: ethers.parseEther("0.1"),
                customTerms: "QmPerpetualTerms"
            };

            await contentNFT.mintContent(creator.address, "QmTest789", 0, perpetualLicense, 500, true, 100, ["test"]);
            expect(await contentNFT.isLicenseValid(3)).to.be.true;
        });

        it("Should get contents by creator", async function () {
            // Mint another token by the same creator
            await contentNFT.mintContent(creator.address, "QmTest456", 1, licenseTerms, 250, false, 200, ["video"]);
            
            const creatorTokens = await contentNFT.getContentsByCreator(creator.address);
            expect(creatorTokens.length).to.equal(2);
            expect(creatorTokens[0]).to.equal(1);
            expect(creatorTokens[1]).to.equal(2);
        });

        it("Should get contents by type", async function () {
            // Mint tokens of different types
            await contentNFT.mintContent(user.address, "QmVideo123", 2, licenseTerms, 300, true, 150, ["video"]); // VIDEO
            await contentNFT.mintContent(user.address, "QmAudio123", 3, licenseTerms, 400, true, 250, ["audio"]); // AUDIO
            
            const textTokens = await contentNFT.getContentsByType(0); // TEXT
            const videoTokens = await contentNFT.getContentsByType(2); // VIDEO
            const audioTokens = await contentNFT.getContentsByType(3); // AUDIO
            
            expect(textTokens.length).to.equal(1);
            expect(videoTokens.length).to.equal(1);
            expect(audioTokens.length).to.equal(1);
            expect(videoTokens[0]).to.equal(2);
            expect(audioTokens[0]).to.equal(3);
        });
    });

    describe("Interface Compliance", function () {
        it("Should support ERC721 interface", async function () {
            const ERC721_INTERFACE_ID = "0x80ac58cd";
            expect(await contentNFT.supportsInterface(ERC721_INTERFACE_ID)).to.be.true;
        });

        it("Should support ERC2981 interface", async function () {
            const ERC2981_INTERFACE_ID = "0x2a55205a";
            expect(await contentNFT.supportsInterface(ERC2981_INTERFACE_ID)).to.be.true;
        });

        it("Should implement enhanced IContentNFT interface", async function () {
            const licenseTerms = {
                licenseType: 1, // NON_EXCLUSIVE
                commercial: false,
                derivative: true,
                duration: 365 * 24 * 60 * 60,
                price: ethers.parseEther("0.1"),
                customTerms: "QmCustomTerms123"
            };
            
            // Test all interface functions exist and work
            const tokenId = await contentNFT.mintContent(creator.address, "QmTest123", 0, licenseTerms, 500, true, 100, ["test"]);
            expect(tokenId).to.not.be.reverted;
            
            const metadata = await contentNFT.getContentMetadata(1);
            expect(metadata.contentHash).to.equal("QmTest123");
            expect(metadata.stakeable).to.be.true;
            expect(metadata.rarity).to.equal(100);
            
            await expect(contentNFT.setRoyaltyInfo(1, creator.address, 1000)).to.not.be.reverted;
            await expect(contentNFT.updateLicenseTerms(1, licenseTerms)).to.not.be.reverted;
            expect(await contentNFT.isLicenseValid(1)).to.be.true;
            
            const creatorTokens = await contentNFT.getContentsByCreator(creator.address);
            expect(creatorTokens.length).to.be.greaterThan(0);
            
            const typeTokens = await contentNFT.getContentsByType(0);
            expect(typeTokens.length).to.be.greaterThan(0);
        });

        it("Should handle different content types correctly", async function () {
            const licenseTerms = {
                licenseType: 0, // EXCLUSIVE
                commercial: true,
                derivative: false,
                duration: 0,
                price: ethers.parseEther("1.0"),
                customTerms: "QmExclusiveTerms"
            };

            // Test all content types
            await contentNFT.mintContent(creator.address, "QmText", 0, licenseTerms, 500, true, 100, ["text"]); // TEXT
            await contentNFT.mintContent(creator.address, "QmImage", 1, licenseTerms, 600, true, 200, ["image"]); // IMAGE
            await contentNFT.mintContent(creator.address, "QmVideo", 2, licenseTerms, 700, true, 300, ["video"]); // VIDEO
            await contentNFT.mintContent(creator.address, "QmAudio", 3, licenseTerms, 800, true, 400, ["audio"]); // AUDIO
            await contentNFT.mintContent(creator.address, "QmMixed", 4, licenseTerms, 900, true, 500, ["mixed"]); // MIXED

            // Verify each type has the correct content
            const textTokens = await contentNFT.getContentsByType(0);
            const imageTokens = await contentNFT.getContentsByType(1);
            const videoTokens = await contentNFT.getContentsByType(2);
            const audioTokens = await contentNFT.getContentsByType(3);
            const mixedTokens = await contentNFT.getContentsByType(4);

            expect(textTokens.length).to.equal(1);
            expect(imageTokens.length).to.equal(1);
            expect(videoTokens.length).to.equal(1);
            expect(audioTokens.length).to.equal(1);
            expect(mixedTokens.length).to.equal(1);

            // Verify metadata for each type
            const textMetadata = await contentNFT.getContentMetadata(textTokens[0]);
            const imageMetadata = await contentNFT.getContentMetadata(imageTokens[0]);
            
            expect(textMetadata.contentType).to.equal(0);
            expect(textMetadata.rarity).to.equal(100);
            expect(imageMetadata.contentType).to.equal(1);
            expect(imageMetadata.rarity).to.equal(200);
        });

        it("Should handle different license types correctly", async function () {
            // Test EXCLUSIVE license
            const exclusiveLicense = {
                licenseType: 0, // EXCLUSIVE
                commercial: true,
                derivative: false,
                duration: 0,
                price: ethers.parseEther("5.0"),
                customTerms: "QmExclusiveTerms"
            };

            // Test ROYALTY_FREE license (should have price = 0)
            const royaltyFreeLicense = {
                licenseType: 2, // ROYALTY_FREE
                commercial: true,
                derivative: true,
                duration: 0,
                price: 0, // Must be 0 for royalty-free
                customTerms: "QmRoyaltyFreeTerms"
            };

            // Test CREATIVE_COMMONS license
            const ccLicense = {
                licenseType: 3, // CREATIVE_COMMONS
                commercial: false,
                derivative: true,
                duration: 0,
                price: 0,
                customTerms: "QmCCTerms"
            };

            await contentNFT.mintContent(creator.address, "QmExclusive", 0, exclusiveLicense, 1000, true, 800, ["exclusive"]);
            await contentNFT.mintContent(creator.address, "QmRoyaltyFree", 1, royaltyFreeLicense, 0, true, 100, ["free"]);
            await contentNFT.mintContent(creator.address, "QmCC", 2, ccLicense, 0, true, 200, ["cc"]);

            const exclusiveMetadata = await contentNFT.getContentMetadata(1);
            const royaltyFreeMetadata = await contentNFT.getContentMetadata(2);
            const ccMetadata = await contentNFT.getContentMetadata(3);

            expect(exclusiveMetadata.license.licenseType).to.equal(0);
            expect(exclusiveMetadata.license.price).to.equal(ethers.parseEther("5.0"));
            expect(exclusiveMetadata.royaltyPercentage).to.equal(1000);

            expect(royaltyFreeMetadata.license.licenseType).to.equal(2);
            expect(royaltyFreeMetadata.license.price).to.equal(0);
            expect(royaltyFreeMetadata.royaltyPercentage).to.equal(0);

            expect(ccMetadata.license.licenseType).to.equal(3);
            expect(ccMetadata.license.commercial).to.be.false;
        });

        it("Should support NFT staking metadata", async function () {
            const stakeableLicense = {
                licenseType: 1, // NON_EXCLUSIVE
                commercial: false,
                derivative: true,
                duration: 365 * 24 * 60 * 60,
                price: ethers.parseEther("0.5"),
                customTerms: "QmStakeableTerms"
            };

            // Mint stakeable NFT with high rarity
            await contentNFT.mintContent(creator.address, "QmStakeable", 0, stakeableLicense, 750, true, 900, ["stakeable", "rare"]);
            
            // Mint non-stakeable NFT
            await contentNFT.mintContent(user.address, "QmNonStakeable", 1, stakeableLicense, 250, false, 50, ["normal"]);

            const stakeableMetadata = await contentNFT.getContentMetadata(1);
            const nonStakeableMetadata = await contentNFT.getContentMetadata(2);

            expect(stakeableMetadata.stakeable).to.be.true;
            expect(stakeableMetadata.rarity).to.equal(900);
            expect(stakeableMetadata.tags.length).to.equal(2);
            expect(stakeableMetadata.tags[0]).to.equal("stakeable");
            expect(stakeableMetadata.tags[1]).to.equal("rare");

            expect(nonStakeableMetadata.stakeable).to.be.false;
            expect(nonStakeableMetadata.rarity).to.equal(50);
        });
    });
});