// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/interfaces/IERC2981.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "./BaseContract.sol";
import "../interfaces/IContentMarketplace.sol";
import "../interfaces/IContentNFT.sol";

/**
 * @title ContentMarketplace
 * @dev Enhanced marketplace for content licensing with royalty support, escrow, and dispute resolution
 */
contract ContentMarketplace is BaseContract, IContentMarketplace {
    uint256 private _listingIdCounter;
    uint256 private _purchaseIdCounter;
    uint256 private _disputeIdCounter;
    
    mapping(uint256 => Listing) private _listings;
    mapping(address => uint256[]) private _userListings;
    mapping(uint256 => uint256[]) private _tokenListings; // tokenId => listingIds
    mapping(uint256 => Purchase) private _purchases;
    mapping(uint256 => Dispute) private _disputes;
    mapping(address => uint256[]) private _userPurchases;
    mapping(address => uint256[]) private _userDisputes;
    mapping(uint256 => uint256) private _escrowBalances; // purchaseId => escrow amount
    
    uint256 public constant PLATFORM_FEE_PERCENTAGE = 250; // 2.5%
    uint256 public constant FEE_DENOMINATOR = 10000;
    uint256 public constant DISPUTE_PERIOD = 7 days;
    uint256 public constant ESCROW_PERIOD = 3 days;
    
    address public feeRecipient;
    address public contentNFTContract;
    
    event ContentListed(
        uint256 indexed listingId, 
        uint256 indexed tokenId, 
        address indexed seller, 
        uint256 price, 
        LicenseType licenseType
    );
    event LicensePurchased(
        uint256 indexed listingId, 
        uint256 indexed tokenId, 
        address indexed buyer, 
        uint256 price,
        uint256 purchaseId
    );
    event ListingCancelled(uint256 indexed listingId, address indexed seller);
    event FeeRecipientUpdated(address indexed oldRecipient, address indexed newRecipient);
    event DisputeCreated(
        uint256 indexed disputeId,
        uint256 indexed purchaseId,
        address indexed complainant,
        string reason
    );
    event DisputeResolved(
        uint256 indexed disputeId,
        address indexed arbitrator,
        uint256 resolution
    );
    event EscrowReleased(uint256 indexed purchaseId, address indexed buyer, uint256 amount);
    event RoyaltyDistributed(
        uint256 indexed tokenId,
        address indexed recipient,
        uint256 amount
    );

    constructor(address _contentNFTContract) {
        require(_contentNFTContract != address(0), "ContentMarketplace: invalid NFT contract");
        feeRecipient = msg.sender;
        contentNFTContract = _contentNFTContract;
    }

    /**
     * @dev List content for licensing
     */
    function listContent(
        uint256 tokenId,
        uint256 price,
        LicenseType licenseType,
        uint256 duration
    ) external whenNotPaused nonReentrant {
        require(duration > 0, "ContentMarketplace: duration must be greater than zero");
        
        // Verify ownership of the NFT
        IERC721 nftContract = IERC721(contentNFTContract);
        require(
            nftContract.ownerOf(tokenId) == msg.sender,
            "ContentMarketplace: caller is not the owner"
        );
        
        // Validate price based on license type
        if (licenseType == LicenseType.ROYALTY_FREE) {
            require(price == 0, "ContentMarketplace: royalty-free content must have zero price");
        } else {
            require(price > 0, "ContentMarketplace: price must be greater than zero");
        }
        
        // Check if NFT license is still valid
        IContentNFT contentNFT = IContentNFT(contentNFTContract);
        require(
            contentNFT.isLicenseValid(tokenId),
            "ContentMarketplace: NFT license has expired"
        );
        
        _listingIdCounter++;
        uint256 listingId = _listingIdCounter;
        
        _listings[listingId] = Listing({
            tokenId: tokenId,
            seller: msg.sender,
            price: price,
            licenseType: licenseType,
            duration: duration,
            active: true
        });
        
        _userListings[msg.sender].push(listingId);
        _tokenListings[tokenId].push(listingId);
        
        emit ContentListed(listingId, tokenId, msg.sender, price, licenseType);
    }

    /**
     * @dev Purchase a license with escrow and royalty distribution
     */
    function purchaseLicense(uint256 listingId) 
        external 
        payable 
        whenNotPaused 
        nonReentrant 
    {
        require(_listings[listingId].seller != address(0), "ContentMarketplace: listing does not exist");
        require(_listings[listingId].active, "ContentMarketplace: listing is not active");
        
        Listing storage listing = _listings[listingId];
        require(msg.value >= listing.price, "ContentMarketplace: insufficient payment");
        require(msg.sender != listing.seller, "ContentMarketplace: cannot purchase own listing");
        
        uint256 totalPrice = listing.price;
        
        // Handle royalty-free content
        if (listing.licenseType == LicenseType.ROYALTY_FREE) {
            require(totalPrice == 0, "ContentMarketplace: royalty-free content should be free");
            // No payment processing needed for free content
            
            // Mark listing as inactive for exclusive licenses
            if (listing.licenseType == LicenseType.EXCLUSIVE) {
                listing.active = false;
            }
            
            // Create purchase record without escrow
            uint256 freePurchaseId = _createPurchaseRecord(listingId, msg.sender, 0);
            emit LicensePurchased(listingId, listing.tokenId, msg.sender, 0, freePurchaseId);
            return;
        }
        
        // Calculate fees and royalties using ERC2981
        uint256 platformFee = (totalPrice * PLATFORM_FEE_PERCENTAGE) / FEE_DENOMINATOR;
        
        // Get royalty info from NFT contract
        (address royaltyRecipient, uint256 royaltyAmount) = _getRoyaltyInfo(listing.tokenId, totalPrice);
        
        uint256 sellerAmount = totalPrice - platformFee - royaltyAmount;
        
        // Create purchase record with escrow
        uint256 purchaseId = _createPurchaseRecord(listingId, msg.sender, totalPrice);
        
        // Store funds in escrow temporarily
        // Immediate transfers for platform fee and royalty
        if (platformFee > 0) {
            payable(feeRecipient).transfer(platformFee);
        }
        
        if (royaltyAmount > 0 && royaltyRecipient != address(0)) {
            payable(royaltyRecipient).transfer(royaltyAmount);
            emit RoyaltyDistributed(listing.tokenId, royaltyRecipient, royaltyAmount);
        }
        
        // Seller amount stays in contract as escrow until dispute period expires
        // Will be released via releaseEscrow() or dispute resolution
        if (sellerAmount > 0) {
            _escrowBalances[purchaseId] = sellerAmount;
        }
        
        // Refund excess payment
        if (msg.value > totalPrice) {
            payable(msg.sender).transfer(msg.value - totalPrice);
        }
        
        // Mark listing as inactive for exclusive licenses
        if (listing.licenseType == LicenseType.EXCLUSIVE) {
            listing.active = false;
        }
        
        emit LicensePurchased(listingId, listing.tokenId, msg.sender, totalPrice, purchaseId);
    }

    /**
     * @dev Cancel a listing
     */
    function cancelListing(uint256 listingId) external whenNotPaused {
        require(_listings[listingId].seller != address(0), "ContentMarketplace: listing does not exist");
        require(_listings[listingId].seller == msg.sender, "ContentMarketplace: not the seller");
        require(_listings[listingId].active, "ContentMarketplace: listing is not active");
        
        _listings[listingId].active = false;
        
        emit ListingCancelled(listingId, msg.sender);
    }

    /**
     * @dev Get royalty info for a token
     */
    function getRoyaltyInfo(uint256 tokenId, uint256 salePrice) 
        external 
        view 
        returns (address, uint256) 
    {
        return _getRoyaltyInfo(tokenId, salePrice);
    }
    
    /**
     * @dev Internal function to get royalty info from NFT contract
     */
    function _getRoyaltyInfo(uint256 tokenId, uint256 salePrice) 
        internal 
        view 
        returns (address, uint256) 
    {
        try IERC2981(contentNFTContract).royaltyInfo(tokenId, salePrice) returns (
            address recipient,
            uint256 amount
        ) {
            return (recipient, amount);
        } catch {
            // Fallback to no royalty if contract doesn't support ERC2981
            return (address(0), 0);
        }
    }
    
    /**
     * @dev Create purchase record
     */
    function _createPurchaseRecord(
        uint256 listingId,
        address buyer,
        uint256 price
    ) internal returns (uint256) {
        _purchaseIdCounter++;
        uint256 purchaseId = _purchaseIdCounter;
        
        _purchases[purchaseId] = Purchase({
            listingId: listingId,
            buyer: buyer,
            price: price,
            timestamp: block.timestamp,
            disputed: false,
            resolved: false,
            escrowReleaseTime: block.timestamp + ESCROW_PERIOD
        });
        
        _userPurchases[buyer].push(purchaseId);
        return purchaseId;
    }
    
    /**
     * @dev Create a dispute for a purchase
     */
    function createDispute(uint256 purchaseId, string memory reason) 
        external 
        whenNotPaused 
    {
        require(_purchases[purchaseId].buyer != address(0), "ContentMarketplace: purchase does not exist");
        require(_purchases[purchaseId].buyer == msg.sender, "ContentMarketplace: only buyer can create dispute");
        require(!_purchases[purchaseId].disputed, "ContentMarketplace: purchase already disputed");
        require(
            block.timestamp <= _purchases[purchaseId].timestamp + DISPUTE_PERIOD,
            "ContentMarketplace: dispute period has expired"
        );
        require(bytes(reason).length > 0, "ContentMarketplace: dispute reason cannot be empty");
        
        _disputeIdCounter++;
        uint256 disputeId = _disputeIdCounter;
        
        _disputes[disputeId] = Dispute({
            purchaseId: purchaseId,
            complainant: msg.sender,
            reason: reason,
            timestamp: block.timestamp,
            status: DisputeStatus.PENDING,
            arbitrator: address(0),
            resolution: 0
        });
        
        _purchases[purchaseId].disputed = true;
        _userDisputes[msg.sender].push(disputeId);
        
        emit DisputeCreated(disputeId, purchaseId, msg.sender, reason);
    }
    
    /**
     * @dev Resolve a dispute (admin only)
     */
    function resolveDispute(
        uint256 disputeId,
        uint256 resolution
    ) external onlyAdmin whenNotPaused {
        require(_disputes[disputeId].complainant != address(0), "ContentMarketplace: dispute does not exist");
        require(_disputes[disputeId].status == DisputeStatus.PENDING, "ContentMarketplace: dispute already resolved");
        require(resolution <= 100, "ContentMarketplace: resolution percentage cannot exceed 100");
        
        Dispute storage dispute = _disputes[disputeId];
        Purchase storage purchase = _purchases[dispute.purchaseId];
        
        dispute.status = DisputeStatus.RESOLVED;
        dispute.arbitrator = msg.sender;
        dispute.resolution = resolution;
        purchase.resolved = true;
        
        // Handle refund and seller payment based on resolution percentage
        uint256 escrowAmount = _escrowBalances[dispute.purchaseId];
        if (escrowAmount > 0) {
            uint256 refundAmount = (purchase.price * resolution) / 100;
            uint256 sellerAmount = escrowAmount - refundAmount;
            
            if (refundAmount > 0) {
                payable(purchase.buyer).transfer(refundAmount);
            }
            
            if (sellerAmount > 0) {
                Listing memory listing = _listings[purchase.listingId];
                payable(listing.seller).transfer(sellerAmount);
            }
            
            _escrowBalances[dispute.purchaseId] = 0;
        }
        
        emit DisputeResolved(disputeId, msg.sender, resolution);
    }
    
    /**
     * @dev Release escrow after dispute period
     */
    function releaseEscrow(uint256 purchaseId) external whenNotPaused {
        require(_purchases[purchaseId].buyer != address(0), "ContentMarketplace: purchase does not exist");
        require(!_purchases[purchaseId].disputed, "ContentMarketplace: purchase is disputed");
        require(
            block.timestamp >= _purchases[purchaseId].escrowReleaseTime,
            "ContentMarketplace: escrow period not yet expired"
        );
        require(!_purchases[purchaseId].resolved, "ContentMarketplace: escrow already released");
        
        Purchase storage purchase = _purchases[purchaseId];
        purchase.resolved = true;
        
        // Release escrow to seller
        uint256 escrowAmount = _escrowBalances[purchaseId];
        if (escrowAmount > 0) {
            Listing memory listing = _listings[purchase.listingId];
            payable(listing.seller).transfer(escrowAmount);
            _escrowBalances[purchaseId] = 0;
        }
        
        emit EscrowReleased(purchaseId, purchase.buyer, escrowAmount);
    }

    /**
     * @dev Get listing by ID
     */
    function getListing(uint256 listingId) external view returns (Listing memory) {
        require(_listings[listingId].seller != address(0), "ContentMarketplace: listing does not exist");
        return _listings[listingId];
    }

    /**
     * @dev Get user's listings
     */
    function getUserListings(address user) external view returns (uint256[] memory) {
        return _userListings[user];
    }

    /**
     * @dev Get listings for a token
     */
    function getTokenListings(uint256 tokenId) external view returns (uint256[] memory) {
        return _tokenListings[tokenId];
    }

    /**
     * @dev Get total number of listings
     */
    function getTotalListings() external view returns (uint256) {
        return _listingIdCounter;
    }
    
    /**
     * @dev Get purchase by ID
     */
    function getPurchase(uint256 purchaseId) external view returns (Purchase memory) {
        require(_purchases[purchaseId].buyer != address(0), "ContentMarketplace: purchase does not exist");
        return _purchases[purchaseId];
    }
    
    /**
     * @dev Get dispute by ID
     */
    function getDispute(uint256 disputeId) external view returns (Dispute memory) {
        require(_disputes[disputeId].complainant != address(0), "ContentMarketplace: dispute does not exist");
        return _disputes[disputeId];
    }
    
    /**
     * @dev Get user's purchases
     */
    function getUserPurchases(address user) external view returns (uint256[] memory) {
        return _userPurchases[user];
    }
    
    /**
     * @dev Get user's disputes
     */
    function getUserDisputes(address user) external view returns (uint256[] memory) {
        return _userDisputes[user];
    }
    
    /**
     * @dev Get total number of disputes
     */
    function getTotalDisputes() external view returns (uint256) {
        return _disputeIdCounter;
    }

    /**
     * @dev Update fee recipient (admin only)
     */
    function updateFeeRecipient(address _feeRecipient) external onlyAdmin {
        require(_feeRecipient != address(0), "ContentMarketplace: invalid fee recipient");
        
        address oldRecipient = feeRecipient;
        feeRecipient = _feeRecipient;
        
        emit FeeRecipientUpdated(oldRecipient, _feeRecipient);
    }

    /**
     * @dev Emergency withdraw function (admin only)
     */
    function emergencyWithdraw(address to, uint256 amount) external onlyAdmin {
        require(to != address(0), "ContentMarketplace: cannot withdraw to zero address");
        require(amount <= address(this).balance, "ContentMarketplace: insufficient balance");
        
        payable(to).transfer(amount);
    }

    /**
     * @dev Allow contract to receive ETH
     */
    receive() external payable {}
}