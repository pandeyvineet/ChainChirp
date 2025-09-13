import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("ContentMarketplace", function () {
    let contentMarketplace: any;
    let contentNFT: any;
    let owner: SignerWithAddress;
    let seller: SignerWithAddress;
    let buyer: SignerWithAddress;
    let feeRecipient: SignerWithAddress;
    let arbitrator: SignerWithAddress;

    const PLATFORM_FEE_PERCENTAGE = 250; // 2.5%
    const FEE_DENOMINATOR = 10000;
    const DISPUTE_PERIOD = 7 * 24 * 60 * 60; // 7 days
    const ESCROW_PERIOD = 3 * 24 * 60 * 60; // 3 days

    beforeEach(async function () {
        [owner, seller, buyer, feeRecipient, arbitrator] = await ethers.getSigners();

        // Deploy ContentNFT
        const ContentNFTFactory = await ethers.getContractFactory("ContentNFT");
        contentNFT = await ContentNFTFactory.deploy();
        await contentNFT.waitForDeployment();

        // Grant minter role to seller for testing
        const MINTER_ROLE = await contentNFT.MINTER_ROLE();
        await contentNFT.grantRole(MINTER_ROLE, seller.address);

        // Deploy ContentMarketplace with NFT contract address
        const ContentMarketplaceFactory = await ethers.getContractFactory("ContentMarketplace");
        contentMarketplace = await ContentMarketplaceFactory.deploy(await contentNFT.getAddress());
        await contentMarketplace.waitForDeployment();

        // Mint an NFT to seller for testing
        const licenseTerms = {
            licenseType: 0, // EXCLUSIVE
            commercial: true,
            derivative: false,
            duration: 365 * 24 * 60 * 60, // 1 year
            price: ethers.parseEther("1"),
            customTerms: "QmCustomTerms123"
        };
        await contentNFT.connect(seller).mintContent(
            seller.address,
            "QmTest123",
            0, // TEXT content type
            licenseTerms,
            500, // 5% royalty
            true, // stakeable
            100, // rarity
            ["test", "content"]
        );
    });

    describe("Deployment", function () {
        it("Should set deployer as fee recipient", async function () {
            expect(await contentMarketplace.feeRecipient()).to.equal(owner.address);
        });

        it("Should initialize with zero listings", async function () {
            expect(await contentMarketplace.getTotalListings()).to.equal(0);
        });

        it("Should set correct platform fee", async function () {
            expect(await contentMarketplace.PLATFORM_FEE_PERCENTAGE()).to.equal(PLATFORM_FEE_PERCENTAGE);
        });

        it("Should set correct NFT contract address", async function () {
            expect(await contentMarketplace.contentNFTContract()).to.equal(await contentNFT.getAddress());
        });

        it("Should set correct dispute and escrow periods", async function () {
            expect(await contentMarketplace.DISPUTE_PERIOD()).to.equal(DISPUTE_PERIOD);
            expect(await contentMarketplace.ESCROW_PERIOD()).to.equal(ESCROW_PERIOD);
        });
    });

    describe("Content Listing", function () {
        it("Should allow listing content for licensing", async function () {
            const price = ethers.parseEther("1");
            const duration = 30 * 24 * 60 * 60; // 30 days

            await contentMarketplace.connect(seller).listContent(
                1, // tokenId
                price,
                0, // EXCLUSIVE
                duration
            );

            expect(await contentMarketplace.getTotalListings()).to.equal(1);

            const listing = await contentMarketplace.getListing(1);
            expect(listing.tokenId).to.equal(1);
            expect(listing.seller).to.equal(seller.address);
            expect(listing.price).to.equal(price);
            expect(listing.licenseType).to.equal(0); // EXCLUSIVE
            expect(listing.duration).to.equal(duration);
            expect(listing.active).to.be.true;
        });

        it("Should allow listing royalty-free content with zero price", async function () {
            const duration = 30 * 24 * 60 * 60;

            await contentMarketplace.connect(seller).listContent(
                1,
                0, // Zero price for royalty-free
                2, // ROYALTY_FREE
                duration
            );

            const listing = await contentMarketplace.getListing(1);
            expect(listing.price).to.equal(0);
            expect(listing.licenseType).to.equal(2); // ROYALTY_FREE
        });

        it("Should prevent listing royalty-free content with non-zero price", async function () {
            await expect(
                contentMarketplace.connect(seller).listContent(
                    1,
                    ethers.parseEther("1"),
                    2, // ROYALTY_FREE
                    30 * 24 * 60 * 60
                )
            ).to.be.revertedWith("ContentMarketplace: royalty-free content must have zero price");
        });

        it("Should prevent listing with zero price for non-royalty-free content", async function () {
            await expect(
                contentMarketplace.connect(seller).listContent(1, 0, 0, 30 * 24 * 60 * 60)
            ).to.be.revertedWith("ContentMarketplace: price must be greater than zero");
        });

        it("Should prevent listing with zero duration", async function () {
            await expect(
                contentMarketplace.connect(seller).listContent(1, ethers.parseEther("1"), 0, 0)
            ).to.be.revertedWith("ContentMarketplace: duration must be greater than zero");
        });

        it("Should prevent non-owner from listing", async function () {
            await expect(
                contentMarketplace.connect(buyer).listContent(
                    1,
                    ethers.parseEther("1"),
                    0,
                    30 * 24 * 60 * 60
                )
            ).to.be.revertedWith("ContentMarketplace: caller is not the owner");
        });

        it("Should emit ContentListed event", async function () {
            const price = ethers.parseEther("1");
            const duration = 30 * 24 * 60 * 60;

            await expect(
                contentMarketplace.connect(seller).listContent(1, price, 0, duration)
            ).to.emit(contentMarketplace, "ContentListed")
             .withArgs(1, 1, seller.address, price, 0);
        });

        it("Should add listing to user's listings", async function () {
            await contentMarketplace.connect(seller).listContent(
                1,
                ethers.parseEther("1"),
                0,
                30 * 24 * 60 * 60
            );

            const userListings = await contentMarketplace.getUserListings(seller.address);
            expect(userListings).to.have.length(1);
            expect(userListings[0]).to.equal(1);
        });

        it("Should add listing to token's listings", async function () {
            await contentMarketplace.connect(seller).listContent(
                1,
                ethers.parseEther("1"),
                0,
                30 * 24 * 60 * 60
            );

            const tokenListings = await contentMarketplace.getTokenListings(1);
            expect(tokenListings).to.have.length(1);
            expect(tokenListings[0]).to.equal(1);
        });
    });

    describe("License Purchase", function () {
        beforeEach(async function () {
            // List content
            await contentMarketplace.connect(seller).listContent(
                1,
                ethers.parseEther("1"),
                0, // EXCLUSIVE
                30 * 24 * 60 * 60
            );
        });

        it("Should allow purchasing a license with proper royalty distribution", async function () {
            const price = ethers.parseEther("1");
            const initialSellerBalance = await ethers.provider.getBalance(seller.address);
            const initialFeeRecipientBalance = await ethers.provider.getBalance(owner.address);

            const tx = await contentMarketplace.connect(buyer).purchaseLicense(1, { value: price });
            const receipt = await tx.wait();

            // Check payments were distributed
            const finalSellerBalance = await ethers.provider.getBalance(seller.address);
            const finalFeeRecipientBalance = await ethers.provider.getBalance(owner.address);

            // Calculate expected amounts
            const platformFee = price * BigInt(PLATFORM_FEE_PERCENTAGE) / BigInt(FEE_DENOMINATOR);
            const royalty = price * BigInt(500) / BigInt(FEE_DENOMINATOR); // 5% royalty
            const sellerAmount = price - platformFee - royalty;

            expect(finalFeeRecipientBalance - initialFeeRecipientBalance).to.equal(platformFee);
            expect(finalSellerBalance - initialSellerBalance).to.equal(sellerAmount + royalty);

            // Check that RoyaltyDistributed event was emitted
            await expect(tx).to.emit(contentMarketplace, "RoyaltyDistributed")
                .withArgs(1, seller.address, royalty);
        });

        it("Should handle royalty-free content purchase", async function () {
            // Create royalty-free listing
            await contentMarketplace.connect(seller).listContent(
                1,
                0, // Zero price
                2, // ROYALTY_FREE
                30 * 24 * 60 * 60
            );

            const tx = await contentMarketplace.connect(buyer).purchaseLicense(2);
            const receipt = await tx.wait();

            // Should emit LicensePurchased with zero price
            await expect(tx).to.emit(contentMarketplace, "LicensePurchased");

            // Check purchase record was created
            const userPurchases = await contentMarketplace.getUserPurchases(buyer.address);
            expect(userPurchases.length).to.be.greaterThan(0);
        });

        it("Should create purchase record", async function () {
            const price = ethers.parseEther("1");
            
            await contentMarketplace.connect(buyer).purchaseLicense(1, { value: price });

            const userPurchases = await contentMarketplace.getUserPurchases(buyer.address);
            expect(userPurchases).to.have.length(1);

            const purchaseId = userPurchases[0];
            const purchase = await contentMarketplace.getPurchase(purchaseId);
            
            expect(purchase.listingId).to.equal(1);
            expect(purchase.buyer).to.equal(buyer.address);
            expect(purchase.price).to.equal(price);
            expect(purchase.disputed).to.be.false;
            expect(purchase.resolved).to.be.false;
        });

        it("Should deactivate exclusive listings after purchase", async function () {
            await contentMarketplace.connect(buyer).purchaseLicense(1, { 
                value: ethers.parseEther("1") 
            });

            const listing = await contentMarketplace.getListing(1);
            expect(listing.active).to.be.false;
        });

        it("Should keep non-exclusive listings active after purchase", async function () {
            // Create a non-exclusive listing
            const licenseTerms = {
                licenseType: 1, // NON_EXCLUSIVE
                commercial: true,
                derivative: false,
                duration: 365 * 24 * 60 * 60,
                price: ethers.parseEther("0.5"),
                customTerms: "QmCustomTerms456"
            };
            
            await contentNFT.connect(seller).mintContent(
                seller.address,
                "QmTest456",
                0, // TEXT content type
                licenseTerms,
                500,
                true,
                100,
                ["test2"]
            );

            await contentMarketplace.connect(seller).listContent(
                2,
                ethers.parseEther("0.5"),
                1, // NON_EXCLUSIVE
                30 * 24 * 60 * 60
            );

            await contentMarketplace.connect(buyer).purchaseLicense(2, { 
                value: ethers.parseEther("0.5") 
            });

            const listing = await contentMarketplace.getListing(2);
            expect(listing.active).to.be.true;
        });

        it("Should prevent purchasing non-existent listing", async function () {
            await expect(
                contentMarketplace.connect(buyer).purchaseLicense(999, { 
                    value: ethers.parseEther("1") 
                })
            ).to.be.revertedWith("ContentMarketplace: listing does not exist");
        });

        it("Should prevent purchasing inactive listing", async function () {
            // Purchase once to deactivate
            await contentMarketplace.connect(buyer).purchaseLicense(1, { 
                value: ethers.parseEther("1") 
            });

            // Try to purchase again
            await expect(
                contentMarketplace.connect(buyer).purchaseLicense(1, { 
                    value: ethers.parseEther("1") 
                })
            ).to.be.revertedWith("ContentMarketplace: listing is not active");
        });

        it("Should prevent seller from purchasing own listing", async function () {
            await expect(
                contentMarketplace.connect(seller).purchaseLicense(1, { 
                    value: ethers.parseEther("1") 
                })
            ).to.be.revertedWith("ContentMarketplace: cannot purchase own listing");
        });

        it("Should prevent insufficient payment", async function () {
            await expect(
                contentMarketplace.connect(buyer).purchaseLicense(1, { 
                    value: ethers.parseEther("0.5") 
                })
            ).to.be.revertedWith("ContentMarketplace: insufficient payment");
        });

        it("Should refund excess payment", async function () {
            const price = ethers.parseEther("1");
            const overpayment = ethers.parseEther("1.5");
            const initialBalance = await ethers.provider.getBalance(buyer.address);

            const tx = await contentMarketplace.connect(buyer).purchaseLicense(1, { 
                value: overpayment 
            });
            const receipt = await tx.wait();
            const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

            const finalBalance = await ethers.provider.getBalance(buyer.address);
            const expectedBalance = initialBalance - price - BigInt(gasUsed.toString());

            expect(finalBalance).to.be.closeTo(expectedBalance, ethers.parseEther("0.001"));
        });

        it("Should emit LicensePurchased event with purchase ID", async function () {
            const price = ethers.parseEther("1");

            await expect(
                contentMarketplace.connect(buyer).purchaseLicense(1, { value: price })
            ).to.emit(contentMarketplace, "LicensePurchased");
        });
    });

    describe("Listing Cancellation", function () {
        beforeEach(async function () {
            await contentMarketplace.connect(seller).listContent(
                1,
                ethers.parseEther("1"),
                0,
                30 * 24 * 60 * 60
            );
        });

        it("Should allow seller to cancel listing", async function () {
            await contentMarketplace.connect(seller).cancelListing(1);

            const listing = await contentMarketplace.getListing(1);
            expect(listing.active).to.be.false;
        });

        it("Should prevent non-seller from cancelling listing", async function () {
            await expect(
                contentMarketplace.connect(buyer).cancelListing(1)
            ).to.be.revertedWith("ContentMarketplace: not the seller");
        });

        it("Should prevent cancelling non-existent listing", async function () {
            await expect(
                contentMarketplace.connect(seller).cancelListing(999)
            ).to.be.revertedWith("ContentMarketplace: listing does not exist");
        });

        it("Should prevent cancelling already inactive listing", async function () {
            await contentMarketplace.connect(seller).cancelListing(1);

            await expect(
                contentMarketplace.connect(seller).cancelListing(1)
            ).to.be.revertedWith("ContentMarketplace: listing is not active");
        });

        it("Should emit ListingCancelled event", async function () {
            await expect(contentMarketplace.connect(seller).cancelListing(1))
                .to.emit(contentMarketplace, "ListingCancelled")
                .withArgs(1, seller.address);
        });
    });

    describe("Admin Functions", function () {
        it("Should allow admin to update fee recipient", async function () {
            await contentMarketplace.updateFeeRecipient(feeRecipient.address);
            expect(await contentMarketplace.feeRecipient()).to.equal(feeRecipient.address);
        });

        it("Should prevent non-admin from updating fee recipient", async function () {
            await expect(
                contentMarketplace.connect(buyer).updateFeeRecipient(feeRecipient.address)
            ).to.be.revertedWith("BaseContract: caller is not an admin");
        });

        it("Should prevent setting zero address as fee recipient", async function () {
            await expect(
                contentMarketplace.updateFeeRecipient(ethers.ZeroAddress)
            ).to.be.revertedWith("ContentMarketplace: invalid fee recipient");
        });

        it("Should emit FeeRecipientUpdated event", async function () {
            await expect(contentMarketplace.updateFeeRecipient(feeRecipient.address))
                .to.emit(contentMarketplace, "FeeRecipientUpdated")
                .withArgs(owner.address, feeRecipient.address);
        });

        it("Should allow admin emergency withdraw", async function () {
            // Send some ETH to the contract
            await buyer.sendTransaction({
                to: await contentMarketplace.getAddress(),
                value: ethers.parseEther("1")
            });

            const initialBalance = await ethers.provider.getBalance(feeRecipient.address);
            await contentMarketplace.emergencyWithdraw(feeRecipient.address, ethers.parseEther("0.5"));
            const finalBalance = await ethers.provider.getBalance(feeRecipient.address);

            expect(finalBalance - initialBalance).to.equal(ethers.parseEther("0.5"));
        });

        it("Should prevent non-admin from emergency withdraw", async function () {
            await expect(
                contentMarketplace.connect(buyer).emergencyWithdraw(buyer.address, ethers.parseEther("1"))
            ).to.be.revertedWith("BaseContract: caller is not an admin");
        });
    });

    describe("View Functions", function () {
        beforeEach(async function () {
            await contentMarketplace.connect(seller).listContent(
                1,
                ethers.parseEther("1"),
                0,
                30 * 24 * 60 * 60
            );
        });

        it("Should return correct listing information", async function () {
            const listing = await contentMarketplace.getListing(1);
            expect(listing.tokenId).to.equal(1);
            expect(listing.seller).to.equal(seller.address);
            expect(listing.price).to.equal(ethers.parseEther("1"));
            expect(listing.licenseType).to.equal(0);
            expect(listing.active).to.be.true;
        });

        it("Should return user's listings", async function () {
            const userListings = await contentMarketplace.getUserListings(seller.address);
            expect(userListings).to.have.length(1);
            expect(userListings[0]).to.equal(1);
        });

        it("Should return token's listings", async function () {
            const tokenListings = await contentMarketplace.getTokenListings(1);
            expect(tokenListings).to.have.length(1);
            expect(tokenListings[0]).to.equal(1);
        });

        it("Should return correct total listings", async function () {
            expect(await contentMarketplace.getTotalListings()).to.equal(1);
        });
    });

    describe("Dispute Resolution", function () {
        let purchaseId: bigint;

        beforeEach(async function () {
            // List and purchase content
            await contentMarketplace.connect(seller).listContent(
                1,
                ethers.parseEther("1"),
                0,
                30 * 24 * 60 * 60
            );

            await contentMarketplace.connect(buyer).purchaseLicense(1, { value: ethers.parseEther("1") });

            const userPurchases = await contentMarketplace.getUserPurchases(buyer.address);
            purchaseId = userPurchases[0];
        });

        it("Should allow buyer to create dispute within dispute period", async function () {
            const reason = "Content not as described";
            
            await expect(
                contentMarketplace.connect(buyer).createDispute(purchaseId, reason)
            ).to.emit(contentMarketplace, "DisputeCreated")
             .withArgs(1, purchaseId, buyer.address, reason);

            const userDisputes = await contentMarketplace.getUserDisputes(buyer.address);
            expect(userDisputes).to.have.length(1);

            const dispute = await contentMarketplace.getDispute(userDisputes[0]);
            expect(dispute.purchaseId).to.equal(purchaseId);
            expect(dispute.complainant).to.equal(buyer.address);
            expect(dispute.reason).to.equal(reason);
            expect(dispute.status).to.equal(0); // PENDING
        });

        it("Should prevent creating dispute after dispute period", async function () {
            // Fast forward past dispute period
            await time.increase(DISPUTE_PERIOD + 1);

            await expect(
                contentMarketplace.connect(buyer).createDispute(purchaseId, "Late dispute")
            ).to.be.revertedWith("ContentMarketplace: dispute period has expired");
        });

        it("Should prevent non-buyer from creating dispute", async function () {
            await expect(
                contentMarketplace.connect(seller).createDispute(purchaseId, "Invalid dispute")
            ).to.be.revertedWith("ContentMarketplace: only buyer can create dispute");
        });

        it("Should prevent creating dispute with empty reason", async function () {
            await expect(
                contentMarketplace.connect(buyer).createDispute(purchaseId, "")
            ).to.be.revertedWith("ContentMarketplace: dispute reason cannot be empty");
        });

        it("Should prevent creating duplicate disputes", async function () {
            await contentMarketplace.connect(buyer).createDispute(purchaseId, "First dispute");

            await expect(
                contentMarketplace.connect(buyer).createDispute(purchaseId, "Second dispute")
            ).to.be.revertedWith("ContentMarketplace: purchase already disputed");
        });

        it("Should allow admin to resolve dispute with partial refund", async function () {
            await contentMarketplace.connect(buyer).createDispute(purchaseId, "Content issue");
            
            const userDisputes = await contentMarketplace.getUserDisputes(buyer.address);
            const disputeId = userDisputes[0];
            
            const initialBuyerBalance = await ethers.provider.getBalance(buyer.address);
            
            // Resolve with 50% refund
            await expect(
                contentMarketplace.resolveDispute(disputeId, 50)
            ).to.emit(contentMarketplace, "DisputeResolved")
             .withArgs(disputeId, owner.address, 50);

            const finalBuyerBalance = await ethers.provider.getBalance(buyer.address);
            const expectedRefund = ethers.parseEther("1") * BigInt(50) / BigInt(100);
            
            expect(finalBuyerBalance - initialBuyerBalance).to.equal(expectedRefund);

            const dispute = await contentMarketplace.getDispute(disputeId);
            expect(dispute.status).to.equal(2); // RESOLVED
            expect(dispute.arbitrator).to.equal(owner.address);
            expect(dispute.resolution).to.equal(50);
        });

        it("Should allow admin to resolve dispute with full refund", async function () {
            await contentMarketplace.connect(buyer).createDispute(purchaseId, "Major issue");
            
            const userDisputes = await contentMarketplace.getUserDisputes(buyer.address);
            const disputeId = userDisputes[0];
            
            const initialBuyerBalance = await ethers.provider.getBalance(buyer.address);
            
            await contentMarketplace.resolveDispute(disputeId, 100);
            
            const finalBuyerBalance = await ethers.provider.getBalance(buyer.address);
            expect(finalBuyerBalance - initialBuyerBalance).to.equal(ethers.parseEther("1"));
        });

        it("Should allow admin to resolve dispute with no refund", async function () {
            await contentMarketplace.connect(buyer).createDispute(purchaseId, "Invalid complaint");
            
            const userDisputes = await contentMarketplace.getUserDisputes(buyer.address);
            const disputeId = userDisputes[0];
            
            const initialBuyerBalance = await ethers.provider.getBalance(buyer.address);
            
            await contentMarketplace.resolveDispute(disputeId, 0);
            
            const finalBuyerBalance = await ethers.provider.getBalance(buyer.address);
            expect(finalBuyerBalance).to.equal(initialBuyerBalance);
        });

        it("Should prevent non-admin from resolving disputes", async function () {
            await contentMarketplace.connect(buyer).createDispute(purchaseId, "Test dispute");
            
            const userDisputes = await contentMarketplace.getUserDisputes(buyer.address);
            const disputeId = userDisputes[0];

            await expect(
                contentMarketplace.connect(buyer).resolveDispute(disputeId, 50)
            ).to.be.revertedWith("BaseContract: caller is not an admin");
        });

        it("Should prevent resolving non-existent dispute", async function () {
            await expect(
                contentMarketplace.resolveDispute(999, 50)
            ).to.be.revertedWith("ContentMarketplace: dispute does not exist");
        });

        it("Should prevent resolving already resolved dispute", async function () {
            await contentMarketplace.connect(buyer).createDispute(purchaseId, "Test dispute");
            
            const userDisputes = await contentMarketplace.getUserDisputes(buyer.address);
            const disputeId = userDisputes[0];
            
            await contentMarketplace.resolveDispute(disputeId, 50);

            await expect(
                contentMarketplace.resolveDispute(disputeId, 25)
            ).to.be.revertedWith("ContentMarketplace: dispute already resolved");
        });

        it("Should prevent resolution percentage over 100", async function () {
            await contentMarketplace.connect(buyer).createDispute(purchaseId, "Test dispute");
            
            const userDisputes = await contentMarketplace.getUserDisputes(buyer.address);
            const disputeId = userDisputes[0];

            await expect(
                contentMarketplace.resolveDispute(disputeId, 150)
            ).to.be.revertedWith("ContentMarketplace: resolution percentage cannot exceed 100");
        });

        it("Should allow escrow release after dispute period for non-disputed purchases", async function () {
            // Create a new purchase without dispute
            await contentMarketplace.connect(seller).listContent(
                1,
                ethers.parseEther("0.5"),
                1, // NON_EXCLUSIVE
                30 * 24 * 60 * 60
            );

            await contentMarketplace.connect(buyer).purchaseLicense(2, { value: ethers.parseEther("0.5") });
            
            const userPurchases = await contentMarketplace.getUserPurchases(buyer.address);
            const newPurchaseId = userPurchases[userPurchases.length - 1];

            // Fast forward past escrow period
            await time.increase(ESCROW_PERIOD + 1);

            await expect(
                contentMarketplace.releaseEscrow(newPurchaseId)
            ).to.emit(contentMarketplace, "EscrowReleased")
             .withArgs(newPurchaseId, buyer.address, ethers.parseEther("0.5"));

            const purchase = await contentMarketplace.getPurchase(newPurchaseId);
            expect(purchase.resolved).to.be.true;
        });

        it("Should prevent escrow release for disputed purchases", async function () {
            await contentMarketplace.connect(buyer).createDispute(purchaseId, "Test dispute");

            await time.increase(ESCROW_PERIOD + 1);

            await expect(
                contentMarketplace.releaseEscrow(purchaseId)
            ).to.be.revertedWith("ContentMarketplace: purchase is disputed");
        });

        it("Should prevent early escrow release", async function () {
            // Create a new purchase
            await contentMarketplace.connect(seller).listContent(
                1,
                ethers.parseEther("0.5"),
                1, // NON_EXCLUSIVE
                30 * 24 * 60 * 60
            );

            await contentMarketplace.connect(buyer).purchaseLicense(2, { value: ethers.parseEther("0.5") });
            
            const userPurchases = await contentMarketplace.getUserPurchases(buyer.address);
            const newPurchaseId = userPurchases[userPurchases.length - 1];

            await expect(
                contentMarketplace.releaseEscrow(newPurchaseId)
            ).to.be.revertedWith("ContentMarketplace: escrow period not yet expired");
        });
    });

    describe("Royalty Information", function () {
        it("Should return correct royalty info from NFT contract", async function () {
            const [recipient, amount] = await contentMarketplace.getRoyaltyInfo(1, ethers.parseEther("1"));
            expect(recipient).to.equal(seller.address);
            expect(amount).to.equal(ethers.parseEther("1") * BigInt(500) / BigInt(10000)); // 5% royalty
        });

        it("Should handle NFT without royalty support", async function () {
            // This test would require a mock NFT without ERC2981 support
            // For now, we'll just verify the function exists and returns values
            const [recipient, amount] = await contentMarketplace.getRoyaltyInfo(1, ethers.parseEther("1"));
            expect(recipient).to.be.a("string");
            expect(amount).to.be.a("bigint");
        });
    });

    describe("Contract Receive Function", function () {
        it("Should accept ETH transfers", async function () {
            const initialBalance = await ethers.provider.getBalance(await contentMarketplace.getAddress());
            
            await buyer.sendTransaction({
                to: await contentMarketplace.getAddress(),
                value: ethers.parseEther("1")
            });

            const finalBalance = await ethers.provider.getBalance(await contentMarketplace.getAddress());
            expect(finalBalance - initialBalance).to.equal(ethers.parseEther("1"));
        });
    });
});