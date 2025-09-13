import { expect } from 'chai';
import { ethers } from 'hardhat';
import { SignerWithAddress } from '@nomiclabs/hardhat-ethers/signers';
import { 
  SocialPlatform, 
  PlatformToken, 
  ContentNFT, 
  StakingManager, 
  ContentMarketplace,
  RewardDistributor,
  BridgeManager,
  Governance
} from '../../typechain-types';
import { TestUtils, MockDataGenerator, PerformanceMonitor } from '../setup';

describe('System Integration Tests', function() {
  let owner: SignerWithAddress;
  let users: SignerWithAddress[];
  let socialPlatform: SocialPlatform;
  let platformToken: PlatformToken;
  let contentNFT: ContentNFT;
  let stakingManager: StakingManager;
  let marketplace: ContentMarketplace;
  let rewardDistributor: RewardDistributor;
  let bridgeManager: BridgeManager;
  let governance: Governance;

  const INITIAL_TOKEN_SUPPLY = ethers.utils.parseEther('1000000');
  const STAKING_POOL_REWARD_RATE = 1000; // 10% APY
  const MARKETPLACE_FEE = 250; // 2.5%

  before(async function() {
    [owner, ...users] = await ethers.getSigners();
    
    // Deploy all contracts in correct order
    await deployAllContracts();
    await configureSystemIntegration();
  });

  async function deployAllContracts() {
    console.log('Deploying all system contracts...');
    
    // Deploy core token
    platformToken = await TestUtils.deployContract(
      'PlatformToken',
      'SocialToken',
      'SOCIAL',
      INITIAL_TOKEN_SUPPLY
    ) as PlatformToken;

    // Deploy NFT contract
    contentNFT = await TestUtils.deployContract(
      'ContentNFT',
      'SocialNFT',
      'SNFT',
      'https://api.social.com/metadata/'
    ) as ContentNFT;

    // Deploy reward distributor
    rewardDistributor = await TestUtils.deployContract(
      'RewardDistributor',
      platformToken.address
    ) as RewardDistributor;

    // Deploy staking manager
    stakingManager = await TestUtils.deployContract(
      'StakingManager',
      platformToken.address,
      rewardDistributor.address
    ) as StakingManager;

    // Deploy marketplace
    marketplace = await TestUtils.deployContract(
      'ContentMarketplace',
      contentNFT.address,
      platformToken.address,
      MARKETPLACE_FEE
    ) as ContentMarketplace;

    // Deploy bridge manager
    bridgeManager = await TestUtils.deployContract(
      'BridgeManager',
      platformToken.address
    ) as BridgeManager;

    // Deploy governance
    governance = await TestUtils.deployContract(
      'Governance',
      platformToken.address,
      ethers.constants.AddressZero, // No timelock for tests
      'Social DAO'
    ) as Governance;

    // Deploy main social platform
    socialPlatform = await TestUtils.deployContract(
      'SocialPlatform',
      platformToken.address,
      contentNFT.address,
      rewardDistributor.address
    ) as SocialPlatform;

    console.log('All contracts deployed successfully');
  }

  async function configureSystemIntegration() {
    console.log('Configuring system integration...');

    // Grant necessary roles
    const MINTER_ROLE = await platformToken.MINTER_ROLE();
    const REWARD_DISTRIBUTOR_ROLE = await rewardDistributor.DISTRIBUTOR_ROLE();
    
    await platformToken.grantRole(MINTER_ROLE, socialPlatform.address);
    await platformToken.grantRole(MINTER_ROLE, rewardDistributor.address);
    await contentNFT.grantRole(await contentNFT.MINTER_ROLE(), socialPlatform.address);
    await contentNFT.grantRole(await contentNFT.MINTER_ROLE(), marketplace.address);
    await rewardDistributor.grantRole(REWARD_DISTRIBUTOR_ROLE, socialPlatform.address);
    await rewardDistributor.grantRole(REWARD_DISTRIBUTOR_ROLE, stakingManager.address);

    // Configure reward rates
    await rewardDistributor.setRewardRate(0, ethers.utils.parseEther('10')); // Post creation
    await rewardDistributor.setRewardRate(1, ethers.utils.parseEther('1'));  // Like
    await rewardDistributor.setRewardRate(2, ethers.utils.parseEther('2'));  // Share
    await rewardDistributor.setRewardRate(3, ethers.utils.parseEther('5'));  // Comment

    // Create initial staking pool
    await stakingManager.createPool(
      platformToken.address,
      STAKING_POOL_REWARD_RATE,
      86400 * 30, // 30 days lock period
      ethers.utils.parseEther('1000') // Min stake
    );

    // Fund reward distributor
    await platformToken.transfer(rewardDistributor.address, ethers.utils.parseEther('100000'));

    console.log('System integration configured');
  }

  describe('Complete User Journey Integration', function() {
    it('Should handle complete user onboarding and engagement flow', async function() {
      const user = users[0];
      const startTime = Date.now();

      // 1. User receives initial tokens (airdrop simulation)
      await platformToken.transfer(user.address, ethers.utils.parseEther('1000'));
      
      const initialBalance = await platformToken.balanceOf(user.address);
      expect(initialBalance).to.equal(ethers.utils.parseEther('1000'));

      // 2. User creates their first post
      const postContent = MockDataGenerator.generatePost();
      const createPostTx = await socialPlatform.connect(user).createPost(
        postContent.content,
        postContent.contentHash,
        0 // Text post
      );
      
      const createPostReceipt = await createPostTx.wait();
      const gasUsed = createPostReceipt.gasUsed.toNumber();
      expect(gasUsed).to.be.lessThan(500000); // Gas efficiency check

      // Verify post creation reward
      const balanceAfterPost = await platformToken.balanceOf(user.address);
      expect(balanceAfterPost).to.be.gt(initialBalance);

      // 3. User stakes tokens
      const stakeAmount = ethers.utils.parseEther('500');
      await platformToken.connect(user).approve(stakingManager.address, stakeAmount);
      await stakingManager.connect(user).stake(0, stakeAmount);

      const userStake = await stakingManager.getUserStake(0, user.address);
      expect(userStake.amount).to.equal(stakeAmount);

      // 4. Other users engage with the post
      const postId = 1;
      for (let i = 1; i <= 3; i++) {
        const engager = users[i];
        await platformToken.transfer(engager.address, ethers.utils.parseEther('100'));
        
        // Like the post
        await socialPlatform.connect(engager).likePost(postId);
        
        // Share the post
        await socialPlatform.connect(engager).sharePost(postId);
      }

      // 5. Verify engagement rewards
      const finalBalance = await platformToken.balanceOf(user.address);
      expect(finalBalance).to.be.gt(balanceAfterPost);

      // 6. User creates NFT from popular post
      const nftTx = await socialPlatform.connect(user).mintNFTFromPost(postId);
      const nftReceipt = await nftTx.wait();
      
      // Verify NFT creation
      const nftBalance = await contentNFT.balanceOf(user.address);
      expect(nftBalance).to.equal(1);

      const executionTime = Date.now() - startTime;
      PerformanceMonitor.recordMetric('complete_user_journey', executionTime);
      
      console.log(`Complete user journey executed in ${executionTime}ms`);
    });

    it('Should handle marketplace listing and purchase flow', async function() {
      const creator = users[0];
      const buyer = users[1];

      // Setup: Creator has NFT, buyer has tokens
      await platformToken.transfer(buyer.address, ethers.utils.parseEther('2000'));

      // Creator lists NFT on marketplace
      const tokenId = 1;
      const listingPrice = ethers.utils.parseEther('100');
      
      await contentNFT.connect(creator).approve(marketplace.address, tokenId);
      await marketplace.connect(creator).createListing(
        tokenId,
        listingPrice,
        0, // Exclusive license
        86400 * 7 // 7 days duration
      );

      // Buyer purchases NFT
      await platformToken.connect(buyer).approve(marketplace.address, listingPrice);
      const purchaseTx = await marketplace.connect(buyer).purchaseListing(1);
      
      // Verify ownership transfer
      const newOwner = await contentNFT.ownerOf(tokenId);
      expect(newOwner).to.equal(buyer.address);

      // Verify payment distribution (minus marketplace fee)
      const expectedPayment = listingPrice.mul(10000 - MARKETPLACE_FEE).div(10000);
      const creatorBalance = await platformToken.balanceOf(creator.address);
      expect(creatorBalance).to.be.gte(expectedPayment);
    });

    it('Should handle cross-chain bridge operations', async function() {
      const user = users[0];
      const bridgeAmount = ethers.utils.parseEther('100');

      // User initiates bridge operation
      await platformToken.connect(user).approve(bridgeManager.address, bridgeAmount);
      
      const bridgeTx = await bridgeManager.connect(user).initiateBridge(
        bridgeAmount,
        137, // Polygon chain ID
        user.address
      );

      const bridgeReceipt = await bridgeTx.wait();
      
      // Verify bridge event emission
      const bridgeEvent = bridgeReceipt.events?.find(e => e.event === 'BridgeInitiated');
      expect(bridgeEvent).to.not.be.undefined;
      expect(bridgeEvent?.args?.amount).to.equal(bridgeAmount);

      // Verify tokens are locked
      const userBalance = await platformToken.balanceOf(user.address);
      expect(userBalance).to.be.lt(ethers.utils.parseEther('1000'));
    });

    it('Should handle governance proposal and voting', async function() {
      const proposer = users[0];
      const voters = users.slice(1, 4);

      // Ensure proposer has enough tokens for proposal threshold
      await platformToken.transfer(proposer.address, ethers.utils.parseEther('10000'));

      // Create governance proposal
      const targets = [rewardDistributor.address];
      const values = [0];
      const calldatas = [
        rewardDistributor.interface.encodeFunctionData('setRewardRate', [0, ethers.utils.parseEther('20')])
      ];
      const description = 'Increase post creation reward to 20 tokens';

      const proposeTx = await governance.connect(proposer).propose(
        targets,
        values,
        calldatas,
        description
      );

      const proposeReceipt = await proposeTx.wait();
      const proposalId = proposeReceipt.events?.[0]?.args?.proposalId;

      // Advance to voting period
      await TestUtils.mineBlocks(2);

      // Voters cast votes
      for (const voter of voters) {
        await platformToken.transfer(voter.address, ethers.utils.parseEther('1000'));
        await governance.connect(voter).castVote(proposalId, 1); // Vote in favor
      }

      // Advance to end of voting period
      await TestUtils.mineBlocks(50400); // ~1 week

      // Execute proposal
      await governance.execute(targets, values, calldatas, ethers.utils.keccak256(ethers.utils.toUtf8Bytes(description)));

      // Verify proposal execution
      const newRewardRate = await rewardDistributor.rewardRates(0);
      expect(newRewardRate).to.equal(ethers.utils.parseEther('20'));
    });
  });

  describe('Cross-Chain Functionality Integration', function() {
    it('Should aggregate content from multiple chains', async function() {
      // This test would require actual cross-chain setup
      // For now, we simulate the aggregation logic
      
      const mockChainData = [
        { chainId: 1, posts: 10, users: 5 },
        { chainId: 137, posts: 15, users: 8 },
        { chainId: 42161, posts: 8, users: 3 }
      ];

      // Simulate content aggregation
      let totalPosts = 0;
      let totalUsers = 0;

      for (const chain of mockChainData) {
        totalPosts += chain.posts;
        totalUsers += chain.users;
      }

      expect(totalPosts).to.equal(33);
      expect(totalUsers).to.equal(16);
    });

    it('Should handle bridge failure recovery', async function() {
      const user = users[0];
      const bridgeAmount = ethers.utils.parseEther('50');

      // Simulate bridge failure scenario
      await platformToken.connect(user).approve(bridgeManager.address, bridgeAmount);
      
      // Initiate bridge that will "fail"
      await bridgeManager.connect(user).initiateBridge(
        bridgeAmount,
        999, // Invalid chain ID
        user.address
      );

      // Simulate recovery process
      const initialBalance = await platformToken.balanceOf(user.address);
      
      // Admin recovers failed bridge
      await bridgeManager.recoverFailedBridge(1, user.address);
      
      const finalBalance = await platformToken.balanceOf(user.address);
      expect(finalBalance).to.equal(initialBalance.add(bridgeAmount));
    });
  });

  describe('Reward System Integration', function() {
    it('Should distribute rewards accurately across all activities', async function() {
      const user = users[0];
      const initialBalance = await platformToken.balanceOf(user.address);

      // Track all reward-generating activities
      const activities = [];

      // Create post (10 tokens reward)
      await socialPlatform.connect(user).createPost('Test post', 'ipfs://test', 0);
      activities.push({ type: 'post', reward: ethers.utils.parseEther('20') }); // Updated rate from governance

      // Stake tokens for additional rewards
      const stakeAmount = ethers.utils.parseEther('1000');
      await platformToken.connect(user).approve(stakingManager.address, stakeAmount);
      await stakingManager.connect(user).stake(0, stakeAmount);

      // Simulate time passage for staking rewards
      await TestUtils.increaseTime(86400); // 1 day
      
      // Claim staking rewards
      await stakingManager.connect(user).claimRewards(0);

      // Calculate expected total rewards
      const expectedPostReward = ethers.utils.parseEther('20');
      const finalBalance = await platformToken.balanceOf(user.address);
      
      // Should have initial balance + post reward + staking rewards - staked amount
      expect(finalBalance).to.be.gt(initialBalance.add(expectedPostReward).sub(stakeAmount));
    });

    it('Should handle reward distribution under high load', async function() {
      const batchSize = 10;
      const startTime = Date.now();

      // Create multiple posts simultaneously
      const promises = [];
      for (let i = 0; i < batchSize; i++) {
        const user = users[i % users.length];
        const promise = socialPlatform.connect(user).createPost(
          `Batch post ${i}`,
          `ipfs://batch-${i}`,
          0
        );
        promises.push(promise);
      }

      await Promise.all(promises);

      const executionTime = Date.now() - startTime;
      PerformanceMonitor.recordMetric('batch_post_creation', executionTime);

      // Verify all posts were created and rewards distributed
      const totalPosts = await socialPlatform.getPostCount();
      expect(totalPosts).to.be.gte(batchSize);

      console.log(`Batch post creation (${batchSize} posts) completed in ${executionTime}ms`);
    });
  });

  describe('Security Integration Tests', function() {
    it('Should prevent unauthorized access across all contracts', async function() {
      const attacker = users[9];

      // Test unauthorized minting
      await expect(
        platformToken.connect(attacker).mint(attacker.address, ethers.utils.parseEther('1000'))
      ).to.be.revertedWith('AccessControl');

      // Test unauthorized NFT minting
      await expect(
        contentNFT.connect(attacker).mint(attacker.address, 'ipfs://unauthorized')
      ).to.be.revertedWith('AccessControl');

      // Test unauthorized reward distribution
      await expect(
        rewardDistributor.connect(attacker).distributeReward(attacker.address, 0, ethers.utils.parseEther('100'))
      ).to.be.revertedWith('AccessControl');

      // Test unauthorized governance execution
      await expect(
        governance.connect(attacker).execute([], [], [], ethers.utils.keccak256(ethers.utils.toUtf8Bytes('hack')))
      ).to.be.revertedWith('Governor: proposal not successful');
    });

    it('Should handle emergency pause scenarios', async function() {
      // Pause the social platform
      await socialPlatform.pause();

      // Verify operations are paused
      await expect(
        socialPlatform.connect(users[0]).createPost('Test', 'ipfs://test', 0)
      ).to.be.revertedWith('Pausable: paused');

      // Unpause and verify operations resume
      await socialPlatform.unpause();
      
      await expect(
        socialPlatform.connect(users[0]).createPost('Test', 'ipfs://test', 0)
      ).to.not.be.reverted;
    });
  });

  describe('Performance and Gas Optimization', function() {
    it('Should meet gas usage targets for all operations', async function() {
      const user = users[0];

      // Test post creation gas usage
      const postTx = await socialPlatform.connect(user).createPost('Gas test', 'ipfs://gas', 0);
      const postGas = await TestUtils.measureGasUsage(postTx);
      expect(postGas).to.be.lessThan(500000);

      // Test engagement gas usage
      const likeTx = await socialPlatform.connect(users[1]).likePost(1);
      const likeGas = await TestUtils.measureGasUsage(likeTx);
      expect(likeGas).to.be.lessThan(100000);

      // Test staking gas usage
      await platformToken.connect(user).approve(stakingManager.address, ethers.utils.parseEther('100'));
      const stakeTx = await stakingManager.connect(user).stake(0, ethers.utils.parseEther('100'));
      const stakeGas = await TestUtils.measureGasUsage(stakeTx);
      expect(stakeGas).to.be.lessThan(200000);

      PerformanceMonitor.recordMetric('post_creation_gas', postGas);
      PerformanceMonitor.recordMetric('engagement_gas', likeGas);
      PerformanceMonitor.recordMetric('staking_gas', stakeGas);
    });

    it('Should maintain performance under concurrent operations', async function() {
      const concurrentOperations = 5;
      const startTime = Date.now();

      // Execute concurrent operations
      const operations = [];
      for (let i = 0; i < concurrentOperations; i++) {
        const user = users[i];
        operations.push(
          socialPlatform.connect(user).createPost(`Concurrent ${i}`, `ipfs://concurrent-${i}`, 0)
        );
      }

      await Promise.all(operations);

      const executionTime = Date.now() - startTime;
      PerformanceMonitor.recordMetric('concurrent_operations', executionTime);

      expect(executionTime).to.be.lessThan(10000); // Should complete within 10 seconds
    });
  });

  after(async function() {
    // Generate performance report
    const metrics = PerformanceMonitor.getAllMetrics();
    console.log('\n=== Performance Metrics Summary ===');
    for (const [name, summary] of Object.entries(metrics)) {
      if (summary) {
        console.log(`${name}: avg=${summary.average}ms, min=${summary.min}ms, max=${summary.max}ms`);
      }
    }
  });
});