import { expect } from 'chai';
import { ethers } from 'hardhat';
import { SignerWithAddress } from '@nomiclabs/hardhat-ethers/signers';
import { BridgeManager, PlatformToken } from '../../typechain-types';
import { TestUtils, MockDataGenerator, PerformanceMonitor } from '../setup';

describe('Cross-Chain Validation Tests', function() {
  let owner: SignerWithAddress;
  let users: SignerWithAddress[];
  let bridgeManager: BridgeManager;
  let platformToken: PlatformToken;

  const SUPPORTED_CHAINS = [1, 137, 42161, 56]; // Ethereum, Polygon, Arbitrum, BSC
  const BRIDGE_FEE = ethers.utils.parseEther('0.01');

  before(async function() {
    [owner, ...users] = await ethers.getSigners();
    
    // Deploy contracts
    platformToken = await TestUtils.deployContract(
      'PlatformToken',
      'CrossChainToken',
      'CCT',
      ethers.utils.parseEther('1000000')
    ) as PlatformToken;

    bridgeManager = await TestUtils.deployContract(
      'BridgeManager',
      platformToken.address
    ) as BridgeManager;

    // Setup bridge configuration
    await setupBridgeConfiguration();
  });

  async function setupBridgeConfiguration() {
    // Configure supported chains
    for (const chainId of SUPPORTED_CHAINS) {
      await bridgeManager.addSupportedChain(chainId, true);
    }

    // Set bridge fees
    await bridgeManager.setBridgeFee(BRIDGE_FEE);

    // Grant bridge manager minting rights
    const MINTER_ROLE = await platformToken.MINTER_ROLE();
    await platformToken.grantRole(MINTER_ROLE, bridgeManager.address);
  }

  describe('Bridge Operation Validation', function() {
    it('Should validate bridge operations to all supported chains', async function() {
      const user = users[0];
      const bridgeAmount = ethers.utils.parseEther('100');

      // Give user tokens
      await platformToken.transfer(user.address, ethers.utils.parseEther('1000'));

      for (const targetChain of SUPPORTED_CHAINS) {
        if (targetChain === 31337) continue; // Skip local hardhat chain

        // Approve and initiate bridge
        await platformToken.connect(user).approve(bridgeManager.address, bridgeAmount.add(BRIDGE_FEE));
        
        const bridgeTx = await bridgeManager.connect(user).initiateBridge(
          bridgeAmount,
          targetChain,
          user.address
        );

        const receipt = await bridgeTx.wait();
        
        // Verify bridge event
        const bridgeEvent = receipt.events?.find(e => e.event === 'BridgeInitiated');
        expect(bridgeEvent).to.not.be.undefined;
        expect(bridgeEvent?.args?.targetChain).to.equal(targetChain);
        expect(bridgeEvent?.args?.amount).to.equal(bridgeAmount);

        // Verify tokens are locked
        const bridgeId = bridgeEvent?.args?.bridgeId;
        const bridgeInfo = await bridgeManager.getBridgeInfo(bridgeId);
        expect(bridgeInfo.status).to.equal(0); // Pending
        expect(bridgeInfo.amount).to.equal(bridgeAmount);
      }
    });

    it('Should handle bridge completion and token minting', async function() {
      const user = users[1];
      const bridgeAmount = ethers.utils.parseEther('50');
      const sourceChain = 137; // Polygon

      // Simulate incoming bridge from another chain
      const bridgeTx = await bridgeManager.completeBridge(
        user.address,
        bridgeAmount,
        sourceChain,
        ethers.utils.formatBytes32String('external-tx-hash')
      );

      const receipt = await bridgeTx.wait();
      
      // Verify bridge completion event
      const completeEvent = receipt.events?.find(e => e.event === 'BridgeCompleted');
      expect(completeEvent).to.not.be.undefined;

      // Verify tokens were minted to user
      const userBalance = await platformToken.balanceOf(user.address);
      expect(userBalance).to.equal(bridgeAmount);
    });

    it('Should prevent double-spending in bridge operations', async function() {
      const user = users[2];
      const bridgeAmount = ethers.utils.parseEther('75');
      const externalTxHash = ethers.utils.formatBytes32String('duplicate-tx');

      // Complete bridge first time
      await bridgeManager.completeBridge(
        user.address,
        bridgeAmount,
        137,
        externalTxHash
      );

      // Attempt to complete same bridge again
      await expect(
        bridgeManager.completeBridge(
          user.address,
          bridgeAmount,
          137,
          externalTxHash
        )
      ).to.be.revertedWith('Bridge already processed');
    });

    it('Should handle bridge failures and recovery', async function() {
      const user = users[3];
      const bridgeAmount = ethers.utils.parseEther('25');

      // Give user tokens
      await platformToken.transfer(user.address, ethers.utils.parseEther('100'));
      
      // Initiate bridge
      await platformToken.connect(user).approve(bridgeManager.address, bridgeAmount.add(BRIDGE_FEE));
      const bridgeTx = await bridgeManager.connect(user).initiateBridge(
        bridgeAmount,
        137,
        user.address
      );

      const receipt = await bridgeTx.wait();
      const bridgeId = receipt.events?.[0]?.args?.bridgeId;

      // Simulate bridge failure after timeout
      await TestUtils.increaseTime(86400 * 7); // 7 days

      // User can recover failed bridge
      const initialBalance = await platformToken.balanceOf(user.address);
      await bridgeManager.connect(user).recoverFailedBridge(bridgeId);
      
      const finalBalance = await platformToken.balanceOf(user.address);
      expect(finalBalance).to.equal(initialBalance.add(bridgeAmount));

      // Verify bridge status is updated
      const bridgeInfo = await bridgeManager.getBridgeInfo(bridgeId);
      expect(bridgeInfo.status).to.equal(3); // Failed
    });
  });

  describe('Cross-Chain Content Aggregation', function() {
    it('Should validate content aggregation from multiple chains', async function() {
      // Mock content from different chains
      const chainContents = [
        {
          chainId: 1,
          posts: [
            { id: 1, author: users[0].address, content: 'Ethereum post', timestamp: Date.now() },
            { id: 2, author: users[1].address, content: 'Another ETH post', timestamp: Date.now() - 1000 }
          ]
        },
        {
          chainId: 137,
          posts: [
            { id: 1, author: users[2].address, content: 'Polygon post', timestamp: Date.now() - 500 },
            { id: 2, author: users[3].address, content: 'MATIC content', timestamp: Date.now() - 1500 }
          ]
        },
        {
          chainId: 42161,
          posts: [
            { id: 1, author: users[4].address, content: 'Arbitrum post', timestamp: Date.now() - 750 }
          ]
        }
      ];

      // Simulate content aggregation and sorting
      const allPosts = chainContents.flatMap(chain => 
        chain.posts.map(post => ({
          ...post,
          chainId: chain.chainId,
          globalId: `${chain.chainId}-${post.id}`
        }))
      );

      // Sort by timestamp (most recent first)
      allPosts.sort((a, b) => b.timestamp - a.timestamp);

      // Validate aggregation results
      expect(allPosts).to.have.length(5);
      expect(allPosts[0].content).to.equal('Ethereum post'); // Most recent
      expect(allPosts[0].chainId).to.equal(1);
      
      // Verify cross-chain content diversity
      const uniqueChains = new Set(allPosts.map(post => post.chainId));
      expect(uniqueChains.size).to.equal(3);
    });

    it('Should handle chain-specific content filtering', async function() {
      const mockPosts = [
        { chainId: 1, content: 'ETH post', engagement: 100 },
        { chainId: 137, content: 'Polygon post', engagement: 150 },
        { chainId: 42161, content: 'Arbitrum post', engagement: 75 },
        { chainId: 1, content: 'Another ETH post', engagement: 200 }
      ];

      // Filter by specific chain
      const ethereumPosts = mockPosts.filter(post => post.chainId === 1);
      expect(ethereumPosts).to.have.length(2);

      // Filter by engagement threshold
      const highEngagementPosts = mockPosts.filter(post => post.engagement > 100);
      expect(highEngagementPosts).to.have.length(2);

      // Combined filtering
      const ethereumHighEngagement = mockPosts.filter(
        post => post.chainId === 1 && post.engagement > 100
      );
      expect(ethereumHighEngagement).to.have.length(1);
      expect(ethereumHighEngagement[0].engagement).to.equal(200);
    });
  });

  describe('Cross-Chain Reward Distribution', function() {
    it('Should validate reward distribution across chains', async function() {
      const users = [users[0], users[1], users[2]];
      const rewards = [
        { user: users[0].address, amount: ethers.utils.parseEther('10'), chainId: 1 },
        { user: users[1].address, amount: ethers.utils.parseEther('15'), chainId: 137 },
        { user: users[2].address, amount: ethers.utils.parseEther('8'), chainId: 42161 }
      ];

      // Simulate cross-chain reward distribution
      for (const reward of rewards) {
        // In real implementation, this would be triggered by cross-chain events
        await bridgeManager.completeBridge(
          reward.user,
          reward.amount,
          reward.chainId,
          ethers.utils.formatBytes32String(`reward-${reward.chainId}-${Date.now()}`)
        );

        // Verify user received rewards
        const balance = await platformToken.balanceOf(reward.user);
        expect(balance).to.be.gte(reward.amount);
      }

      // Verify total rewards distributed
      const totalRewards = rewards.reduce(
        (sum, reward) => sum.add(reward.amount),
        ethers.BigNumber.from(0)
      );

      const totalSupply = await platformToken.totalSupply();
      expect(totalSupply).to.be.gte(ethers.utils.parseEther('1000000').add(totalRewards));
    });

    it('Should handle reward synchronization delays', async function() {
      const user = users[4];
      const rewardAmount = ethers.utils.parseEther('20');

      // Simulate delayed reward from another chain
      const delayedRewardPromise = new Promise(resolve => {
        setTimeout(async () => {
          await bridgeManager.completeBridge(
            user.address,
            rewardAmount,
            137,
            ethers.utils.formatBytes32String('delayed-reward')
          );
          resolve(true);
        }, 1000); // 1 second delay
      });

      const startTime = Date.now();
      await delayedRewardPromise;
      const endTime = Date.now();

      // Verify reward was processed after delay
      const balance = await platformToken.balanceOf(user.address);
      expect(balance).to.equal(rewardAmount);
      expect(endTime - startTime).to.be.gte(1000);

      PerformanceMonitor.recordMetric('delayed_reward_processing', endTime - startTime);
    });
  });

  describe('Cross-Chain Security Validation', function() {
    it('Should prevent unauthorized cross-chain operations', async function() {
      const attacker = users[9];

      // Attempt unauthorized bridge completion
      await expect(
        bridgeManager.connect(attacker).completeBridge(
          attacker.address,
          ethers.utils.parseEther('1000'),
          1,
          ethers.utils.formatBytes32String('fake-tx')
        )
      ).to.be.revertedWith('AccessControl');

      // Attempt to add unsupported chain
      await expect(
        bridgeManager.connect(attacker).addSupportedChain(999, true)
      ).to.be.revertedWith('AccessControl');
    });

    it('Should validate bridge operation limits', async function() {
      const user = users[5];
      const largeAmount = ethers.utils.parseEther('10000');

      // Give user tokens
      await platformToken.transfer(user.address, largeAmount.add(BRIDGE_FEE));

      // Set bridge limit
      await bridgeManager.setMaxBridgeAmount(ethers.utils.parseEther('1000'));

      // Attempt to bridge amount exceeding limit
      await platformToken.connect(user).approve(bridgeManager.address, largeAmount.add(BRIDGE_FEE));
      
      await expect(
        bridgeManager.connect(user).initiateBridge(largeAmount, 137, user.address)
      ).to.be.revertedWith('Amount exceeds bridge limit');

      // Verify smaller amount works
      const validAmount = ethers.utils.parseEther('500');
      await expect(
        bridgeManager.connect(user).initiateBridge(validAmount, 137, user.address)
      ).to.not.be.reverted;
    });

    it('Should handle chain unavailability gracefully', async function() {
      const user = users[6];
      const bridgeAmount = ethers.utils.parseEther('50');

      // Disable a chain
      await bridgeManager.addSupportedChain(137, false);

      // Give user tokens
      await platformToken.transfer(user.address, bridgeAmount.add(BRIDGE_FEE));
      await platformToken.connect(user).approve(bridgeManager.address, bridgeAmount.add(BRIDGE_FEE));

      // Attempt to bridge to disabled chain
      await expect(
        bridgeManager.connect(user).initiateBridge(bridgeAmount, 137, user.address)
      ).to.be.revertedWith('Chain not supported');

      // Re-enable chain and verify it works
      await bridgeManager.addSupportedChain(137, true);
      
      await expect(
        bridgeManager.connect(user).initiateBridge(bridgeAmount, 137, user.address)
      ).to.not.be.reverted;
    });
  });

  describe('Performance Under Cross-Chain Load', function() {
    it('Should handle multiple concurrent bridge operations', async function() {
      const concurrentBridges = 5;
      const bridgeAmount = ethers.utils.parseEther('10');
      const startTime = Date.now();

      // Setup users with tokens
      const bridgeUsers = users.slice(0, concurrentBridges);
      for (const user of bridgeUsers) {
        await platformToken.transfer(user.address, bridgeAmount.add(BRIDGE_FEE));
        await platformToken.connect(user).approve(bridgeManager.address, bridgeAmount.add(BRIDGE_FEE));
      }

      // Execute concurrent bridge operations
      const bridgePromises = bridgeUsers.map((user, index) =>
        bridgeManager.connect(user).initiateBridge(
          bridgeAmount,
          SUPPORTED_CHAINS[index % SUPPORTED_CHAINS.length],
          user.address
        )
      );

      await Promise.all(bridgePromises);

      const executionTime = Date.now() - startTime;
      PerformanceMonitor.recordMetric('concurrent_bridges', executionTime);

      expect(executionTime).to.be.lessThan(15000); // Should complete within 15 seconds
      console.log(`${concurrentBridges} concurrent bridges completed in ${executionTime}ms`);
    });

    it('Should maintain performance during high-frequency operations', async function() {
      const operationCount = 10;
      const user = users[7];
      const operationAmount = ethers.utils.parseEther('5');

      // Give user sufficient tokens
      await platformToken.transfer(user.address, operationAmount.mul(operationCount).add(BRIDGE_FEE.mul(operationCount)));

      const startTime = Date.now();
      
      // Execute rapid bridge operations
      for (let i = 0; i < operationCount; i++) {
        await platformToken.connect(user).approve(bridgeManager.address, operationAmount.add(BRIDGE_FEE));
        await bridgeManager.connect(user).initiateBridge(
          operationAmount,
          SUPPORTED_CHAINS[i % SUPPORTED_CHAINS.length],
          user.address
        );
      }

      const executionTime = Date.now() - startTime;
      const avgTimePerOperation = executionTime / operationCount;

      PerformanceMonitor.recordMetric('high_frequency_bridges', executionTime);
      PerformanceMonitor.recordMetric('avg_bridge_time', avgTimePerOperation);

      expect(avgTimePerOperation).to.be.lessThan(2000); // Each operation should take less than 2 seconds
      console.log(`${operationCount} bridge operations completed in ${executionTime}ms (avg: ${avgTimePerOperation}ms per operation)`);
    });
  });

  after(async function() {
    // Generate cross-chain validation report
    const metrics = PerformanceMonitor.getAllMetrics();
    console.log('\n=== Cross-Chain Validation Metrics ===');
    for (const [name, summary] of Object.entries(metrics)) {
      if (summary) {
        console.log(`${name}: avg=${summary.average}ms, min=${summary.min}ms, max=${summary.max}ms`);
      }
    }
  });
});