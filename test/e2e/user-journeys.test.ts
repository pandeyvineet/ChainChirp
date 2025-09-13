import { test, expect, Page } from '@playwright/test';
import { ethers } from 'ethers';

// Complete user journey tests covering all major platform features
test.describe('Complete User Journeys', () => {
  let page: Page;

  test.beforeEach(async ({ page: testPage }) => {
    page = testPage;
    await page.goto('/');
  });

  test('New User Complete Onboarding Journey', async () => {
    // Step 1: Initial landing and wallet connection
    await test.step('Connect wallet and complete onboarding', async () => {
      await page.click('[data-testid="connect-wallet"]');
      await page.click('[data-testid="metamask-option"]');
      
      // Wait for wallet connection
      await page.waitForSelector('[data-testid="wallet-connected"]');
      
      // Complete profile setup
      await page.fill('[data-testid="username-input"]', 'testuser123');
      await page.fill('[data-testid="display-name-input"]', 'Test User');
      await page.fill('[data-testid="bio-input"]', 'Testing the platform');
      await page.click('[data-testid="save-profile"]');
      
      // Complete tutorial
      await page.click('[data-testid="start-tutorial"]');
      await page.click('[data-testid="next-tutorial-step"]');
      await page.click('[data-testid="next-tutorial-step"]');
      await page.click('[data-testid="complete-tutorial"]');
      
      expect(await page.textContent('[data-testid="onboarding-status"]')).toContain('Complete');
    });

    // Step 2: Create first post and mint NFT
    await test.step('Create first post as NFT', async () => {
      await page.click('[data-testid="create-post-button"]');
      await page.fill('[data-testid="post-content"]', 'My first decentralized post! #Web3');
      await page.selectOption('[data-testid="post-type"]', 'TEXT');
      await page.check('[data-testid="mint-as-nft"]');
      await page.click('[data-testid="publish-post"]');
      
      // Wait for transaction confirmation
      await page.waitForSelector('[data-testid="post-published"]', { timeout: 30000 });
      
      // Verify NFT was minted
      await page.click('[data-testid="profile-link"]');
      const nftCount = await page.textContent('[data-testid="owned-nfts-count"]');
      expect(parseInt(nftCount || '0')).toBeGreaterThan(0);
    });

    // Step 3: Engage with content and earn rewards
    await test.step('Engage with content and track rewards', async () => {
      await page.goto('/feed');
      
      // Like and share posts
      await page.click('[data-testid="post-like-button"]:first-child');
      await page.click('[data-testid="post-share-button"]:first-child');
      
      // Comment on post
      await page.click('[data-testid="post-comment-button"]:first-child');
      await page.fill('[data-testid="comment-input"]', 'Great post!');
      await page.click('[data-testid="submit-comment"]');
      
      // Check rewards dashboard
      await page.click('[data-testid="rewards-link"]');
      await page.waitForSelector('[data-testid="rewards-dashboard"]');
      
      const totalRewards = await page.textContent('[data-testid="total-rewards"]');
      expect(parseFloat(totalRewards || '0')).toBeGreaterThan(0);
    });

    // Step 4: Stake tokens and NFTs
    await test.step('Stake tokens and NFTs for additional rewards', async () => {
      await page.click('[data-testid="staking-link"]');
      
      // Stake tokens
      await page.click('[data-testid="stake-tokens-button"]');
      await page.fill('[data-testid="stake-amount"]', '100');
      await page.selectOption('[data-testid="stake-pool"]', '0');
      await page.click('[data-testid="confirm-stake"]');
      
      await page.waitForSelector('[data-testid="stake-confirmed"]', { timeout: 30000 });
      
      // Stake NFT
      await page.click('[data-testid="stake-nft-button"]');
      await page.click('[data-testid="nft-item"]:first-child');
      await page.click('[data-testid="confirm-nft-stake"]');
      
      await page.waitForSelector('[data-testid="nft-stake-confirmed"]', { timeout: 30000 });
      
      // Verify staking positions
      const stakedAmount = await page.textContent('[data-testid="total-staked"]');
      expect(parseFloat(stakedAmount || '0')).toBeGreaterThan(0);
    });

    // Step 5: Use marketplace to license content
    await test.step('List content on marketplace and purchase license', async () => {
      await page.click('[data-testid="marketplace-link"]');
      
      // List content for licensing
      await page.click('[data-testid="list-content-button"]');
      await page.click('[data-testid="select-nft"]:first-child');
      await page.fill('[data-testid="license-price"]', '10');
      await page.selectOption('[data-testid="license-type"]', 'NON_EXCLUSIVE');
      await page.fill('[data-testid="license-duration"]', '30');
      await page.click('[data-testid="create-listing"]');
      
      await page.waitForSelector('[data-testid="listing-created"]', { timeout: 30000 });
      
      // Browse and purchase license (simulate different user)
      await page.goto('/marketplace');
      await page.click('[data-testid="listing-card"]:first-child');
      await page.click('[data-testid="purchase-license"]');
      await page.click('[data-testid="confirm-purchase"]');
      
      await page.waitForSelector('[data-testid="license-purchased"]', { timeout: 30000 });
    });

    // Step 6: Cross-chain operations
    await test.step('Bridge tokens across chains', async () => {
      await page.click('[data-testid="bridge-link"]');
      
      // Bridge tokens to different chain
      await page.selectOption('[data-testid="from-chain"]', 'polygon');
      await page.selectOption('[data-testid="to-chain"]', 'ethereum');
      await page.fill('[data-testid="bridge-amount"]', '50');
      await page.click('[data-testid="estimate-bridge"]');
      
      await page.waitForSelector('[data-testid="bridge-estimate"]');
      await page.click('[data-testid="confirm-bridge"]');
      
      // Monitor bridge status
      await page.waitForSelector('[data-testid="bridge-initiated"]', { timeout: 30000 });
      
      // Verify cross-chain content aggregation
      await page.goto('/feed');
      await page.click('[data-testid="chain-filter"]');
      await page.check('[data-testid="ethereum-chain"]');
      await page.check('[data-testid="bsc-chain"]');
      await page.click('[data-testid="apply-filters"]');
      
      const posts = await page.$$('[data-testid="post-item"]');
      expect(posts.length).toBeGreaterThan(0);
    });
  });

  test('Creator Content Monetization Journey', async () => {
    await test.step('Setup creator profile', async () => {
      await page.click('[data-testid="connect-wallet"]');
      await page.click('[data-testid="metamask-option"]');
      await page.waitForSelector('[data-testid="wallet-connected"]');
      
      // Setup creator profile
      await page.fill('[data-testid="username-input"]', 'creator123');
      await page.check('[data-testid="creator-account"]');
      await page.click('[data-testid="save-profile"]');
    });

    await test.step('Create premium content', async () => {
      await page.click('[data-testid="create-post-button"]');
      await page.fill('[data-testid="post-content"]', 'Premium tutorial content');
      await page.selectOption('[data-testid="post-type"]', 'VIDEO');
      await page.check('[data-testid="mint-as-nft"]');
      await page.fill('[data-testid="royalty-percentage"]', '10');
      await page.click('[data-testid="publish-post"]');
      
      await page.waitForSelector('[data-testid="post-published"]', { timeout: 30000 });
    });

    await test.step('Track earnings and analytics', async () => {
      await page.click('[data-testid="creator-dashboard"]');
      
      // Verify earnings tracking
      await page.waitForSelector('[data-testid="earnings-chart"]');
      const totalEarnings = await page.textContent('[data-testid="total-earnings"]');
      expect(totalEarnings).toBeDefined();
      
      // Check analytics
      const viewCount = await page.textContent('[data-testid="total-views"]');
      const engagementRate = await page.textContent('[data-testid="engagement-rate"]');
      expect(viewCount).toBeDefined();
      expect(engagementRate).toBeDefined();
    });
  });

  test('DAO Governance Participation Journey', async () => {
    await test.step('Participate in governance voting', async () => {
      await page.click('[data-testid="connect-wallet"]');
      await page.click('[data-testid="metamask-option"]');
      await page.waitForSelector('[data-testid="wallet-connected"]');
      
      // Navigate to governance
      await page.click('[data-testid="governance-link"]');
      
      // View active proposals
      await page.waitForSelector('[data-testid="proposals-list"]');
      await page.click('[data-testid="proposal-item"]:first-child');
      
      // Cast vote
      await page.click('[data-testid="vote-for"]');
      await page.click('[data-testid="confirm-vote"]');
      
      await page.waitForSelector('[data-testid="vote-cast"]', { timeout: 30000 });
      
      // Verify voting power
      const votingPower = await page.textContent('[data-testid="voting-power"]');
      expect(parseFloat(votingPower || '0')).toBeGreaterThan(0);
    });
  });
});