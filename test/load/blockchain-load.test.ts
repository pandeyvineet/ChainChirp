import { ethers } from 'hardhat';
import { expect } from 'chai';
import { Contract } from 'ethers';
import { SignerWithAddress } from '@nomiclabs/hardhat-ethers/signers';

describe('Blockchain Load Testing', () => {
  let socialPlatform: Contract;
  let platformToken: Contract;
  let contentNFT: Contract;
  let stakingManager: Contract;
  let users: SignerWithAddress[];
  
  const CONCURRENT_USERS = 100;
  const POSTS_PER_USER = 10;
  const ENGAGEMENTS_PER_POST = 5;

  before(async () => {
    users = await ethers.getSigners();
    
    // Deploy contracts
    const PlatformToken = await ethers.getContractFactory('PlatformToken');
    platformToken = await PlatformToken.deploy();
    
    const ContentNFT = await ethers.getContractFactory('ContentNFT');
    contentNFT = await ContentNFT.deploy();
    
    const StakingManager = await ethers.getContractFactory('StakingManager');
    stakingManager = await StakingManager.deploy(platformToken.address);
    
    const SocialPlatform = await ethers.getContractFactory('SocialPlatform');
    socialPlatform = await SocialPlatform.deploy(
      platformToken.address,
      contentNFT.address,
      stakingManager.address
    );
    
    // Setup permissions
    await platformToken.grantRole(await platformToken.MINTER_ROLE(), socialPlatform.address);
    await contentNFT.grantRole(await contentNFT.MINTER_ROLE(), socialPlatform.address);
  });

  describe('High-Volume Post Creation', () => {
    it('should handle concurrent post creation from multiple users', async () => {
      const startTime = Date.now();
      const promises: Promise<any>[] = [];
      
      // Create posts concurrently
      for (let i = 0; i < CONCURRENT_USERS && i < users.length; i++) {
        const user = users[i];
        const userPromises = [];
        
        for (let j = 0; j < POSTS_PER_USER; j++) {
          const promise = socialPlatform.connect(user).createPost(
            `ipfs://test-content-${i}-${j}`,
            0 // TEXT type
          );
          userPromises.push(promise);
        }
        
        promises.push(...userPromises);
      }
      
      const results = await Promise.allSettled(promises);
      const endTime = Date.now();
      
      const successful = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.filter(r => r.status === 'rejected').length;
      
      console.log(`Post Creation Load Test Results:`);
      console.log(`- Total posts attempted: ${promises.length}`);
      console.log(`- Successful: ${successful}`);
      console.log(`- Failed: ${failed}`);
      console.log(`- Duration: ${endTime - startTime}ms`);
      console.log(`- Average time per post: ${(endTime - startTime) / successful}ms`);
      
      expect(successful).to.be.greaterThan(promises.length * 0.95); // 95% success rate
      expect(endTime - startTime).to.be.lessThan(60000); // Under 1 minute
    });
  });

  describe('High-Volume Engagement Testing', () => {
    it('should handle massive engagement interactions', async () => {
      // First create some posts
      const postPromises = [];
      for (let i = 0; i < 20; i++) {
        postPromises.push(
          socialPlatform.connect(users[i]).createPost(`ipfs://engagement-test-${i}`, 0)
        );
      }
      await Promise.all(postPromises);
      
      const startTime = Date.now();
      const engagementPromises: Promise<any>[] = [];
      
      // Create massive engagement
      for (let postId = 1; postId <= 20; postId++) {
        for (let i = 0; i < ENGAGEMENTS_PER_POST && i < users.length; i++) {
          const user = users[i];
          
          // Like
          engagementPromises.push(
            socialPlatform.connect(user).engageWithPost(postId, 0)
          );
          
          // Share
          if (i % 2 === 0) {
            engagementPromises.push(
              socialPlatform.connect(user).engageWithPost(postId, 1)
            );
          }
        }
      }
      
      const results = await Promise.allSettled(engagementPromises);
      const endTime = Date.now();
      
      const successful = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.filter(r => r.status === 'rejected').length;
      
      console.log(`Engagement Load Test Results:`);
      console.log(`- Total engagements attempted: ${engagementPromises.length}`);
      console.log(`- Successful: ${successful}`);
      console.log(`- Failed: ${failed}`);
      console.log(`- Duration: ${endTime - startTime}ms`);
      
      expect(successful).to.be.greaterThan(engagementPromises.length * 0.9);
    });
  });

  describe('Staking Load Testing', () => {
    it('should handle concurrent staking operations', async () => {
      // Setup staking pool
      await stakingManager.createStakePool(
        platformToken.address,
        ethers.utils.parseEther('0.1'), // 0.1 tokens per second
        86400, // 1 day lock period
        false // No NFT support
      );
      
      // Mint tokens for users
      const mintPromises = [];
      for (let i = 0; i < CONCURRENT_USERS && i < users.length; i++) {
        mintPromises.push(
          platformToken.mint(users[i].address, ethers.utils.parseEther('1000'))
        );
      }
      await Promise.all(mintPromises);
      
      const startTime = Date.now();
      const stakingPromises: Promise<any>[] = [];
      
      // Concurrent staking
      for (let i = 0; i < CONCURRENT_USERS && i < users.length; i++) {
        const user = users[i];
        
        // Approve tokens
        stakingPromises.push(
          platformToken.connect(user).approve(
            stakingManager.address,
            ethers.utils.parseEther('100')
          )
        );
      }
      
      await Promise.all(stakingPromises);
      stakingPromises.length = 0;
      
      // Actual staking
      for (let i = 0; i < CONCURRENT_USERS && i < users.length; i++) {
        const user = users[i];
        stakingPromises.push(
          stakingManager.connect(user).stake(0, ethers.utils.parseEther('100'))
        );
      }
      
      const results = await Promise.allSettled(stakingPromises);
      const endTime = Date.now();
      
      const successful = results.filter(r => r.status === 'fulfilled').length;
      
      console.log(`Staking Load Test Results:`);
      console.log(`- Total stakes attempted: ${stakingPromises.length}`);
      console.log(`- Successful: ${successful}`);
      console.log(`- Duration: ${endTime - startTime}ms`);
      
      expect(successful).to.be.greaterThan(stakingPromises.length * 0.95);
    });
  });

  describe('Gas Usage Analysis', () => {
    it('should measure gas consumption under load', async () => {
      const gasUsage = {
        postCreation: [] as number[],
        engagement: [] as number[],
        staking: [] as number[],
      };
      
      // Measure post creation gas
      for (let i = 0; i < 10; i++) {
        const tx = await socialPlatform.connect(users[i]).createPost(
          `ipfs://gas-test-${i}`,
          0
        );
        const receipt = await tx.wait();
        gasUsage.postCreation.push(receipt.gasUsed.toNumber());
      }
      
      // Measure engagement gas
      for (let i = 0; i < 10; i++) {
        const tx = await socialPlatform.connect(users[i]).engageWithPost(1, 0);
        const receipt = await tx.wait();
        gasUsage.engagement.push(receipt.gasUsed.toNumber());
      }
      
      // Calculate averages
      const avgPostGas = gasUsage.postCreation.reduce((a, b) => a + b, 0) / gasUsage.postCreation.length;
      const avgEngagementGas = gasUsage.engagement.reduce((a, b) => a + b, 0) / gasUsage.engagement.length;
      
      console.log(`Gas Usage Analysis:`);
      console.log(`- Average post creation gas: ${avgPostGas}`);
      console.log(`- Average engagement gas: ${avgEngagementGas}`);
      
      // Gas usage should be reasonable
      expect(avgPostGas).to.be.lessThan(500000); // Under 500k gas
      expect(avgEngagementGas).to.be.lessThan(100000); // Under 100k gas
    });
  });

  describe('Memory and State Growth Testing', () => {
    it('should handle large state growth efficiently', async () => {
      const initialGasPrice = await ethers.provider.getGasPrice();
      
      // Create many posts to grow state
      const largeBatchPromises = [];
      for (let i = 0; i < 100; i++) {
        largeBatchPromises.push(
          socialPlatform.connect(users[i % users.length]).createPost(
            `ipfs://state-growth-${i}`,
            0
          )
        );
      }
      
      await Promise.all(largeBatchPromises);
      
      // Test that operations still work efficiently after state growth
      const startTime = Date.now();
      const tx = await socialPlatform.connect(users[0]).createPost(
        'ipfs://after-growth',
        0
      );
      const receipt = await tx.wait();
      const endTime = Date.now();
      
      console.log(`State Growth Test Results:`);
      console.log(`- Time after state growth: ${endTime - startTime}ms`);
      console.log(`- Gas used after growth: ${receipt.gasUsed.toNumber()}`);
      
      expect(endTime - startTime).to.be.lessThan(10000); // Under 10 seconds
      expect(receipt.gasUsed.toNumber()).to.be.lessThan(600000); // Gas shouldn't increase dramatically
    });
  });
});