import {
  OnboardingStep,
  OnboardingProgress,
  OnboardingAnalytics,
  TutorialModule,
  Quiz,
  ValidationCriteria,
  OnboardingStepType,
  ContextualHelp,
  UserGuidance,
  OnboardingAchievement,
  OnboardingFeedback
} from '../types/onboarding';

export class OnboardingService {
  private readonly API_BASE = '/api/onboarding';
  private progressCache = new Map<string, OnboardingProgress>();

  // Initialize onboarding for a new user
  async initializeOnboarding(userId: string): Promise<OnboardingProgress> {
    try {
      const response = await fetch(`${this.API_BASE}/initialize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      });

      if (!response.ok) {
        throw new Error('Failed to initialize onboarding');
      }

      const progress = await response.json();
      this.progressCache.set(userId, progress);
      return progress;
    } catch (error) {
      console.error('Error initializing onboarding:', error);
      throw error;
    }
  }

  // Get user's onboarding progress
  async getProgress(userId: string): Promise<OnboardingProgress> {
    // Check cache first
    if (this.progressCache.has(userId)) {
      return this.progressCache.get(userId)!;
    }

    try {
      const response = await fetch(`${this.API_BASE}/progress/${userId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch onboarding progress');
      }

      const progress = await response.json();
      this.progressCache.set(userId, progress);
      return progress;
    } catch (error) {
      console.error('Error fetching onboarding progress:', error);
      throw error;
    }
  }

  // Get all onboarding steps
  async getOnboardingSteps(): Promise<OnboardingStep[]> {
    try {
      const response = await fetch(`${this.API_BASE}/steps`);
      if (!response.ok) {
        throw new Error('Failed to fetch onboarding steps');
      }

      return await response.json();
    } catch (error) {
      console.error('Error fetching onboarding steps:', error);
      throw error;
    }
  }

  // Complete a specific step
  async completeStep(userId: string, stepId: string, validationData?: any): Promise<OnboardingProgress> {
    try {
      const response = await fetch(`${this.API_BASE}/complete-step`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, stepId, validationData })
      });

      if (!response.ok) {
        throw new Error('Failed to complete onboarding step');
      }

      const progress = await response.json();
      this.progressCache.set(userId, progress);
      
      // Track analytics
      this.trackStepCompletion(stepId, userId);
      
      return progress;
    } catch (error) {
      console.error('Error completing onboarding step:', error);
      throw error;
    }
  }

  // Validate step completion
  async validateStep(stepId: string, criteria: ValidationCriteria, userData: any): Promise<boolean> {
    switch (criteria.type) {
      case 'wallet_connected':
        return this.validateWalletConnection(userData);
      case 'profile_complete':
        return this.validateProfileCompletion(userData);
      case 'post_created':
        return this.validatePostCreation(userData);
      case 'engagement_made':
        return this.validateEngagement(userData);
      case 'quiz_passed':
        return this.validateQuizCompletion(userData, criteria.parameters);
      default:
        return false;
    }
  }

  // Get contextual help for current user state
  async getContextualHelp(userId: string, context: string): Promise<ContextualHelp[]> {
    try {
      const response = await fetch(`${this.API_BASE}/help/${userId}?context=${context}`);
      if (!response.ok) {
        throw new Error('Failed to fetch contextual help');
      }

      return await response.json();
    } catch (error) {
      console.error('Error fetching contextual help:', error);
      return [];
    }
  }

  // Get user guidance based on current progress
  async getUserGuidance(userId: string): Promise<UserGuidance> {
    try {
      const response = await fetch(`${this.API_BASE}/guidance/${userId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch user guidance');
      }

      return await response.json();
    } catch (error) {
      console.error('Error fetching user guidance:', error);
      throw error;
    }
  }

  // Submit tutorial module completion
  async completeTutorialModule(userId: string, moduleId: string, score?: number): Promise<void> {
    try {
      await fetch(`${this.API_BASE}/tutorial/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, moduleId, score })
      });
    } catch (error) {
      console.error('Error completing tutorial module:', error);
      throw error;
    }
  }

  // Submit quiz answers
  async submitQuiz(userId: string, quizId: string, answers: Record<string, any>): Promise<{ score: number; passed: boolean }> {
    try {
      const response = await fetch(`${this.API_BASE}/quiz/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, quizId, answers })
      });

      if (!response.ok) {
        throw new Error('Failed to submit quiz');
      }

      return await response.json();
    } catch (error) {
      console.error('Error submitting quiz:', error);
      throw error;
    }
  }

  // Submit feedback for onboarding step
  async submitFeedback(userId: string, feedback: Omit<OnboardingFeedback, 'submittedAt'>): Promise<void> {
    try {
      await fetch(`${this.API_BASE}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, ...feedback, submittedAt: new Date() })
      });
    } catch (error) {
      console.error('Error submitting feedback:', error);
      throw error;
    }
  }

  // Get onboarding analytics (admin only)
  async getAnalytics(): Promise<OnboardingAnalytics> {
    try {
      const response = await fetch(`${this.API_BASE}/analytics`);
      if (!response.ok) {
        throw new Error('Failed to fetch onboarding analytics');
      }

      return await response.json();
    } catch (error) {
      console.error('Error fetching onboarding analytics:', error);
      throw error;
    }
  }

  // Abstract crypto complexity for mainstream users (Requirement 7.4)
  async getSimplifiedExplanation(concept: string): Promise<string> {
    const explanations: Record<string, string> = {
      'wallet': 'Think of a wallet as your digital account that holds your tokens and proves you own your content. It\'s like a secure digital purse that only you can access.',
      'nft': 'NFTs are like digital certificates that prove you own a piece of content, similar to owning a painting. When you create a post, it becomes an NFT that you truly own.',
      'token': 'Tokens are like points or rewards you earn for creating and engaging with content on the platform. Think of them as loyalty points that have real value.',
      'blockchain': 'Blockchain is like a public ledger that keeps track of who owns what, ensuring everything is fair and transparent. It\'s like a shared notebook that everyone can see but no one can cheat.',
      'staking': 'Staking is like putting your tokens in a savings account to earn more rewards over time. You lock them up temporarily to help secure the network and earn interest.',
      'gas_fees': 'Gas fees are small transaction costs, like paying a tiny fee to send money or make changes on the blockchain. They help keep the network running smoothly.',
      'cross_chain': 'Cross-chain means you can use your tokens and content across different blockchain networks, like using the same account on different websites.',
      'private_key': 'Your private key is like the master password to your digital wallet. Keep it secret and safe - it\'s the only way to prove the wallet is yours.',
      'seed_phrase': 'A seed phrase is like a backup key for your wallet. It\'s a list of words that can restore your wallet if you lose access. Write it down and keep it safe!',
      'metamask': 'MetaMask is a popular wallet app that works in your web browser. It\'s like having a digital wallet built into your browser.',
      'transaction': 'A transaction is any action on the blockchain, like sending tokens or creating a post. Each transaction is recorded permanently.',
      'smart_contract': 'Smart contracts are like automated agreements that execute themselves when conditions are met. They ensure fair and transparent interactions.',
      'decentralized': 'Decentralized means no single company or person controls the platform. It\'s owned and operated by the community of users.',
      'mining': 'Mining is how new transactions get added to the blockchain. Miners use computers to solve puzzles and keep the network secure.',
      'consensus': 'Consensus is how the network agrees on what\'s true. It\'s like having everyone vote to confirm that transactions are valid.'
    };

    return explanations[concept] || 'This is an advanced blockchain concept that helps secure and manage the platform. Don\'t worry - you can use the platform without understanding all the technical details!';
  }

  // Get progressive learning path based on user level (Requirement 7.5)
  async getProgressiveLearningPath(userLevel: 'beginner' | 'intermediate' | 'advanced'): Promise<string[]> {
    const paths = {
      beginner: [
        'wallet',
        'token',
        'nft',
        'transaction',
        'blockchain',
        'decentralized'
      ],
      intermediate: [
        'smart_contract',
        'staking',
        'gas_fees',
        'cross_chain',
        'private_key',
        'seed_phrase'
      ],
      advanced: [
        'mining',
        'consensus',
        'defi',
        'governance',
        'liquidity',
        'yield_farming'
      ]
    };

    return paths[userLevel] || paths.beginner;
  }

  // Get contextual tips for complex operations (Requirement 7.4)
  async getContextualTips(operation: string): Promise<string[]> {
    const tips: Record<string, string[]> = {
      'wallet_connection': [
        'Make sure your wallet extension is unlocked before connecting',
        'Always verify you\'re on the correct website before connecting',
        'You can disconnect your wallet anytime from the settings',
        'Your wallet connection is secure - we never see your private keys'
      ],
      'first_post': [
        'Your post will be automatically minted as an NFT - this means you truly own it',
        'Choose content that represents your unique perspective',
        'Add relevant tags to help others discover your content',
        'Don\'t worry about gas fees - they\'re very low on our Layer 2 network'
      ],
      'token_earning': [
        'You earn tokens automatically when others engage with your content',
        'Tokens appear in your wallet and can be used across the platform',
        'The more engaging your content, the more tokens you earn',
        'You can also earn tokens by engaging with others\' content'
      ],
      'staking': [
        'Staking locks your tokens temporarily to earn rewards',
        'You can unstake anytime after the lock period ends',
        'Staked tokens help secure the network and earn you passive income',
        'Different staking pools offer different reward rates and lock periods'
      ]
    };

    return tips[operation] || ['Take your time and don\'t hesitate to ask for help if needed!'];
  }

  // Private validation methods
  private validateWalletConnection(userData: any): boolean {
    return userData.walletAddress && userData.walletConnected === true;
  }

  private validateProfileCompletion(userData: any): boolean {
    return userData.profile && 
           userData.profile.username && 
           userData.profile.displayName &&
           userData.profile.bio;
  }

  private validatePostCreation(userData: any): boolean {
    return userData.postsCreated && userData.postsCreated > 0;
  }

  private validateEngagement(userData: any): boolean {
    return userData.engagements && userData.engagements > 0;
  }

  private validateQuizCompletion(userData: any, parameters: any): boolean {
    const quizResult = userData.quizResults?.[parameters.quizId];
    return quizResult && quizResult.score >= parameters.passingScore;
  }

  // Analytics tracking
  private trackStepCompletion(stepId: string, userId: string): void {
    // Track completion for analytics
    fetch(`${this.API_BASE}/analytics/step-completion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stepId, userId, timestamp: new Date() })
    }).catch(error => console.error('Error tracking step completion:', error));
  }

  // Clear cache when user logs out
  clearCache(userId?: string): void {
    if (userId) {
      this.progressCache.delete(userId);
    } else {
      this.progressCache.clear();
    }
  }
}

export const onboardingService = new OnboardingService();