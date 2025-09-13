import {
  OnboardingStep,
  OnboardingProgress,
  OnboardingStepType,
  Quiz,
  QuizQuestion,
  ContextualHelp,
  UserGuidance,
  OnboardingAchievement,
  OnboardingFeedback,
  GuidanceAction,
  AdaptiveHint,
  ProgressInsight
} from '../types/onboarding';

export class OnboardingService {
  private progressStorage = new Map<string, OnboardingProgress>();
  private feedbackStorage: OnboardingFeedback[] = [];
  private moduleCompletions = new Map<string, Set<string>>();
  private quizResults = new Map<string, Map<string, any>>();

  async initializeOnboarding(userId: string): Promise<OnboardingProgress> {
    const steps = await this.getOnboardingSteps();
    
    const progress: OnboardingProgress = {
      userId,
      currentStep: steps[0]?.id || '',
      completedSteps: [],
      totalSteps: steps.length,
      completionPercentage: 0,
      startedAt: new Date(),
      lastActivityAt: new Date(),
      estimatedTimeRemaining: this.calculateEstimatedTime(steps),
      achievements: []
    };

    this.progressStorage.set(userId, progress);
    return progress;
  }

  async getProgress(userId: string): Promise<OnboardingProgress | null> {
    return this.progressStorage.get(userId) || null;
  }

  async getOnboardingSteps(): Promise<OnboardingStep[]> {
    return [
      {
        id: 'web3-basics',
        title: 'Web3 Basics',
        description: 'Learn the fundamentals of Web3 and blockchain technology',
        type: OnboardingStepType.TUTORIAL,
        isCompleted: false,
        isRequired: true,
        order: 1,
        estimatedTime: 10,
        tutorialContent: {
          modules: [
            {
              id: 'blockchain-intro',
              title: 'What is Blockchain?',
              content: this.getBlockchainIntroContent(),
              videoUrl: 'https://www.youtube.com/embed/SSo_EIwHSd4', // Educational blockchain video
              duration: 5,
              isCompleted: false,
              quiz: {
                id: 'blockchain-quiz',
                questions: this.getBlockchainQuizQuestions(),
                passingScore: 70,
                attempts: 0,
                maxAttempts: 3
              }
            },
            {
              id: 'web3-concepts',
              title: 'Web3 Concepts',
              content: this.getWeb3ConceptsContent(),
              videoUrl: 'https://www.youtube.com/embed/nHhAEkG1y2U', // Web3 explanation video
              duration: 5,
              isCompleted: false,
              quiz: {
                id: 'web3-quiz',
                questions: this.getWeb3QuizQuestions(),
                passingScore: 60,
                attempts: 0,
                maxAttempts: 3
              }
            },
            {
              id: 'crypto-asset-management',
              title: 'Managing Your Crypto Assets Safely',
              content: this.getCryptoAssetManagementContent(),
              duration: 8,
              isCompleted: false,
              quiz: {
                id: 'security-quiz',
                questions: this.getSecurityQuizQuestions(),
                passingScore: 80,
                attempts: 0,
                maxAttempts: 3
              }
            }
          ],
          interactiveElements: [
            {
              id: 'wallet-demo',
              type: 'demo',
              title: 'Wallet Connection Demo',
              description: 'See how easy it is to connect your wallet safely',
              actionRequired: 'Watch the wallet connection process',
              completionCriteria: 'Demo viewed completely'
            },
            {
              id: 'security-simulation',
              type: 'simulation',
              title: 'Security Best Practices',
              description: 'Interactive guide to keeping your assets safe',
              actionRequired: 'Complete the security checklist',
              completionCriteria: 'All security items checked'
            }
          ],
          resources: [
            {
              id: 'blockchain-basics-article',
              title: 'Blockchain Basics for Beginners',
              type: 'article',
              url: 'https://ethereum.org/en/what-is-ethereum/',
              description: 'Comprehensive guide to understanding blockchain technology',
              difficulty: 'beginner',
              tags: ['blockchain', 'basics', 'ethereum']
            },
            {
              id: 'web3-glossary',
              title: 'Web3 Terms Glossary',
              type: 'glossary',
              url: '#',
              description: 'Dictionary of common Web3 and crypto terms',
              difficulty: 'beginner',
              tags: ['glossary', 'terms', 'web3']
            }
          ]
        },
        validationCriteria: {
          type: 'quiz_passed',
          parameters: { quizId: 'blockchain-quiz', passingScore: 70 }
        }
      },
      {
        id: 'wallet-setup',
        title: 'Connect Your Wallet',
        description: 'Set up and connect your Web3 wallet securely',
        type: OnboardingStepType.WALLET_SETUP,
        isCompleted: false,
        isRequired: true,
        order: 2,
        estimatedTime: 5,
        validationCriteria: {
          type: 'wallet_connected'
        }
      },
      {
        id: 'profile-creation',
        title: 'Create Your Profile',
        description: 'Set up your profile and customize your presence',
        type: OnboardingStepType.PROFILE_CREATION,
        isCompleted: false,
        isRequired: true,
        order: 3,
        estimatedTime: 8,
        validationCriteria: {
          type: 'profile_complete'
        }
      },
      {
        id: 'first-post',
        title: 'Create Your First Post',
        description: 'Share your first piece of content and mint it as an NFT',
        type: OnboardingStepType.FIRST_POST,
        isCompleted: false,
        isRequired: true,
        order: 4,
        estimatedTime: 10,
        validationCriteria: {
          type: 'post_created'
        }
      },
      {
        id: 'engagement',
        title: 'Engage with the Community',
        description: 'Learn how to interact with others and earn rewards',
        type: OnboardingStepType.ENGAGEMENT,
        isCompleted: false,
        isRequired: true,
        order: 5,
        estimatedTime: 7,
        validationCriteria: {
          type: 'engagement_made'
        }
      },
      {
        id: 'staking-intro',
        title: 'Introduction to Staking',
        description: 'Learn how to stake your tokens and earn passive income',
        type: OnboardingStepType.STAKING_INTRO,
        isCompleted: false,
        isRequired: false,
        order: 6,
        estimatedTime: 12,
        validationCriteria: {
          type: 'quiz_passed',
          parameters: { quizId: 'staking-quiz', passingScore: 60 }
        }
      },
      {
        id: 'marketplace-intro',
        title: 'Content Marketplace',
        description: 'Discover how to buy and sell content licenses',
        type: OnboardingStepType.MARKETPLACE_INTRO,
        isCompleted: false,
        isRequired: false,
        order: 7,
        estimatedTime: 10,
        validationCriteria: {
          type: 'engagement_made'
        }
      },
      {
        id: 'cross-chain-intro',
        title: 'Cross-Chain Features',
        description: 'Learn about multi-blockchain functionality',
        type: OnboardingStepType.CROSS_CHAIN_INTRO,
        isCompleted: false,
        isRequired: false,
        order: 8,
        estimatedTime: 15,
        validationCriteria: {
          type: 'engagement_made'
        }
      }
    ];
  }

  async completeStep(userId: string, stepId: string, validationData?: any): Promise<OnboardingProgress> {
    const progress = this.progressStorage.get(userId);
    if (!progress) {
      throw new Error('Onboarding progress not found');
    }

    const steps = await this.getOnboardingSteps();
    const step = steps.find(s => s.id === stepId);
    if (!step) {
      throw new Error('Step not found');
    }

    // Validate step completion
    const isValid = await this.validateStepCompletion(step, validationData);
    if (!isValid) {
      throw new Error('Step validation failed');
    }

    // Mark step as completed
    if (!progress.completedSteps.includes(stepId)) {
      progress.completedSteps.push(stepId);
    }

    // Update progress
    progress.completionPercentage = (progress.completedSteps.length / progress.totalSteps) * 100;
    progress.lastActivityAt = new Date();

    // Find next step
    const currentStepIndex = steps.findIndex(s => s.id === stepId);
    const nextStep = steps[currentStepIndex + 1];
    progress.currentStep = nextStep?.id || '';

    // Update estimated time
    const remainingSteps = steps.slice(currentStepIndex + 1);
    progress.estimatedTimeRemaining = this.calculateEstimatedTime(remainingSteps);

    // Check for achievements
    const newAchievements = this.checkForAchievements(progress, stepId);
    progress.achievements.push(...newAchievements);

    this.progressStorage.set(userId, progress);
    return progress;
  }

  async getContextualHelp(_userId: string, context: string): Promise<ContextualHelp[]> {
    // Return contextual help based on the current context
    const helpItems: ContextualHelp[] = [];

    switch (context) {
      case 'wallet-setup':
        helpItems.push({
          id: 'wallet-help-1',
          trigger: { type: 'click' },
          content: {
            title: 'Wallet Connection Help',
            description: 'Having trouble connecting your wallet? Here are some common solutions.',
            steps: [
              'Make sure your wallet extension is installed and unlocked',
              'Check that you\'re on the correct network',
              'Try refreshing the page and connecting again',
              'Ensure your wallet has sufficient funds for gas fees'
            ]
          },
          position: 'modal',
          priority: 'high'
        });
        break;

      case 'first-post':
        helpItems.push({
          id: 'post-help-1',
          trigger: { type: 'hover' },
          content: {
            title: 'Creating Your First Post',
            description: 'Tips for creating engaging content that will be minted as an NFT.',
            steps: [
              'Choose content that represents your unique perspective',
              'Add relevant tags to help others discover your content',
              'Consider the licensing options for future monetization',
              'Engage with comments to build community'
            ]
          },
          position: 'tooltip',
          priority: 'medium'
        });
        break;

      default:
        // Return general help
        break;
    }

    return helpItems;
  }

  async getUserGuidance(userId: string): Promise<UserGuidance> {
    const progress = this.progressStorage.get(userId);
    if (!progress) {
      throw new Error('User progress not found');
    }

    const steps = await this.getOnboardingSteps();
    const currentStep = steps.find(s => s.id === progress.currentStep);

    const guidance: UserGuidance = {
      userId,
      currentContext: progress.currentStep,
      suggestedActions: this.generateSuggestedActions(progress, currentStep),
      adaptiveHints: this.generateAdaptiveHints(progress),
      progressInsights: this.generateProgressInsights(progress)
    };

    return guidance;
  }

  async completeTutorialModule(userId: string, moduleId: string, _score?: number): Promise<void> {
    if (!this.moduleCompletions.has(userId)) {
      this.moduleCompletions.set(userId, new Set());
    }
    
    this.moduleCompletions.get(userId)!.add(moduleId);
  }

  async submitQuiz(userId: string, quizId: string, answers: Record<string, any>): Promise<{ score: number; passed: boolean }> {
    // Get quiz questions (this would normally come from a database)
    const quiz = this.getQuizById(quizId);
    if (!quiz) {
      throw new Error('Quiz not found');
    }

    // Calculate score
    let correctAnswers = 0;
    quiz.questions.forEach(question => {
      const userAnswer = answers[question.id];
      if (userAnswer === question.correctAnswer) {
        correctAnswers++;
      }
    });

    const score = Math.round((correctAnswers / quiz.questions.length) * 100);
    const passed = score >= quiz.passingScore;

    // Store result
    if (!this.quizResults.has(userId)) {
      this.quizResults.set(userId, new Map());
    }
    this.quizResults.get(userId)!.set(quizId, { score, passed, attempts: 1 });

    return { score, passed };
  }

  async submitFeedback(_userId: string, feedback: OnboardingFeedback): Promise<void> {
    this.feedbackStorage.push({
      ...feedback,
      submittedAt: new Date()
    });
  }

  private async validateStepCompletion(step: OnboardingStep, validationData: any): Promise<boolean> {
    if (!step.validationCriteria) {
      return true;
    }

    switch (step.validationCriteria.type) {
      case 'wallet_connected':
        return validationData?.walletConnected === true;
      case 'profile_complete':
        return validationData?.profileComplete === true;
      case 'post_created':
        return validationData?.postCreated === true;
      case 'engagement_made':
        return validationData?.engagementMade === true;
      case 'quiz_passed':
        return validationData?.quizPassed === true;
      default:
        return true;
    }
  }

  private calculateEstimatedTime(steps: OnboardingStep[]): number {
    return steps.reduce((total, step) => total + step.estimatedTime, 0);
  }

  private checkForAchievements(progress: OnboardingProgress, _completedStepId: string): OnboardingAchievement[] {
    const achievements: OnboardingAchievement[] = [];

    // First step completion
    if (progress.completedSteps.length === 1) {
      achievements.push({
        id: 'first-step',
        title: 'Getting Started',
        description: 'Completed your first onboarding step',
        icon: '🎯',
        unlockedAt: new Date(),
        rewardTokens: 10
      });
    }

    // Halfway point
    if (progress.completionPercentage >= 50 && progress.completionPercentage < 60) {
      achievements.push({
        id: 'halfway',
        title: 'Halfway There',
        description: 'Completed 50% of the onboarding process',
        icon: '🏃',
        unlockedAt: new Date(),
        rewardTokens: 25
      });
    }

    // Full completion
    if (progress.completionPercentage >= 100) {
      achievements.push({
        id: 'onboarding-complete',
        title: 'Onboarding Master',
        description: 'Completed the entire onboarding process',
        icon: '🎓',
        unlockedAt: new Date(),
        rewardTokens: 100
      });
    }

    return achievements;
  }

  private generateSuggestedActions(progress: OnboardingProgress, currentStep?: OnboardingStep): GuidanceAction[] {
    const actions: GuidanceAction[] = [];

    if (currentStep) {
      actions.push({
        id: 'complete-current',
        title: `Complete ${currentStep.title}`,
        description: currentStep.description,
        actionType: 'navigate',
        target: `/onboarding/${currentStep.id}`,
        priority: 1
      });
    }

    if (progress.completionPercentage > 0) {
      actions.push({
        id: 'view-progress',
        title: 'View Your Progress',
        description: 'See how far you\'ve come in your Web3 journey',
        actionType: 'navigate',
        target: '/onboarding/progress',
        priority: 2
      });
    }

    return actions;
  }

  private generateAdaptiveHints(progress: OnboardingProgress): AdaptiveHint[] {
    const hints: AdaptiveHint[] = [];

    if (progress.completionPercentage < 25) {
      hints.push({
        id: 'early-encouragement',
        content: 'You\'re doing great! Take your time to understand each concept.',
        triggerCondition: 'low_progress',
        displayCount: 0,
        maxDisplays: 2,
        effectiveness: 0.8
      });
    }

    return hints;
  }

  private generateProgressInsights(progress: OnboardingProgress): ProgressInsight[] {
    const insights: ProgressInsight[] = [];

    if (progress.completionPercentage >= 50) {
      insights.push({
        type: 'milestone',
        message: 'Great progress! You\'re halfway through your Web3 onboarding journey.',
        actionable: false
      });
    }

    if (progress.completedSteps.length === 0) {
      insights.push({
        type: 'suggestion',
        message: 'Start with the Web3 basics to build a strong foundation.',
        actionable: true,
        relatedStep: 'web3-basics'
      });
    }

    return insights;
  }

  private getBlockchainIntroContent(): string {
    return `
      <h3>Understanding Blockchain Technology (Made Simple!)</h3>
      <p>Don't worry - you don't need to be a tech expert to use this platform! Let's break down blockchain in simple terms.</p>
      
      <div class="analogy-box">
        <h4>🏦 Think of Blockchain Like a Bank, But Better</h4>
        <p>Imagine a bank where:</p>
        <ul>
          <li>Everyone can see all transactions (but not your personal info)</li>
          <li>No single person controls it</li>
          <li>Records can never be erased or faked</li>
          <li>You don't need permission to use it</li>
        </ul>
      </div>
      
      <h4>Why This Matters for You:</h4>
      <ul>
        <li><strong>True Ownership:</strong> When you create content, you really own it (like having the deed to your house)</li>
        <li><strong>Fair Rewards:</strong> You get paid directly when people engage with your content</li>
        <li><strong>No Censorship:</strong> No company can delete your content or ban your account</li>
        <li><strong>Global Access:</strong> Anyone, anywhere can see and interact with your content</li>
      </ul>
      
      <div class="tip-box">
        <h4>💡 Pro Tip</h4>
        <p>You can start using the platform right away! The blockchain technology works behind the scenes - you'll mainly interact with a familiar social media interface.</p>
      </div>
    `;
  }

  private getWeb3ConceptsContent(): string {
    return `
      <h3>Web3: Your Internet, Your Rules</h3>
      <p>Web3 is like the internet, but where YOU are in control. Let's see how it's different from what you're used to.</p>
      
      <div class="comparison-table">
        <h4>📱 Traditional Social Media vs 🌐 Web3 Social Media</h4>
        <table>
          <tr>
            <th>Traditional (Web2)</th>
            <th>Web3 (This Platform)</th>
          </tr>
          <tr>
            <td>Company owns your content</td>
            <td>YOU own your content as NFTs</td>
          </tr>
          <tr>
            <td>Company keeps ad revenue</td>
            <td>YOU earn tokens from engagement</td>
          </tr>
          <tr>
            <td>Can be censored or banned</td>
            <td>Your content is permanent and uncensorable</td>
          </tr>
          <tr>
            <td>Data locked to one platform</td>
            <td>Your content works across multiple platforms</td>
          </tr>
        </table>
      </div>
      
      <h4>🎯 What This Means for You:</h4>
      <ul>
        <li><strong>Real Ownership:</strong> Your posts become NFTs that you can sell, trade, or license</li>
        <li><strong>Earn While You Share:</strong> Get paid in tokens when people like, share, or comment</li>
        <li><strong>Cross-Platform Freedom:</strong> Use your tokens and content across different Web3 apps</li>
        <li><strong>Community Governance:</strong> Vote on platform changes using your tokens</li>
      </ul>
      
      <div class="getting-started-box">
        <h4>🚀 Ready to Get Started?</h4>
        <p>Don't worry about understanding everything at once. You can start creating and earning right away, and learn more as you go!</p>
      </div>
    `;
  }

  private getBlockchainQuizQuestions(): QuizQuestion[] {
    return [
      {
        id: 'q1',
        question: 'What is the main benefit of blockchain decentralization?',
        type: 'multiple_choice',
        options: [
          'Faster transactions',
          'No single point of failure',
          'Lower costs',
          'Better user interface'
        ],
        correctAnswer: 1,
        explanation: 'Decentralization means no single entity controls the network, eliminating single points of failure.'
      },
      {
        id: 'q2',
        question: 'Can blockchain data be easily changed or deleted?',
        type: 'true_false',
        correctAnswer: 'false',
        explanation: 'Blockchain data is immutable, meaning it cannot be easily changed or deleted once recorded.'
      },
      {
        id: 'q3',
        question: 'What makes blockchain transactions secure?',
        type: 'multiple_choice',
        options: [
          'Government regulation',
          'Bank verification',
          'Cryptographic protection',
          'User passwords'
        ],
        correctAnswer: 2,
        explanation: 'Cryptographic algorithms protect blockchain transactions and ensure data integrity.'
      }
    ];
  }

  private getCryptoAssetManagementContent(): string {
    return `
      <h3>🔐 Keeping Your Crypto Assets Safe (Requirement 7.2)</h3>
      <p>Your crypto assets are valuable, so let's learn how to protect them like a pro!</p>
      
      <div class="security-section">
        <h4>🔑 Your Wallet is Your Digital Safe</h4>
        <p>Think of your crypto wallet like a digital safe that only you have the combination to.</p>
        
        <h5>Key Security Rules:</h5>
        <ol>
          <li><strong>Never share your seed phrase:</strong> It's like giving someone the keys to your house</li>
          <li><strong>Use strong passwords:</strong> Make them long and unique</li>
          <li><strong>Enable 2FA when possible:</strong> Extra security never hurts</li>
          <li><strong>Verify websites:</strong> Always check you're on the real site</li>
          <li><strong>Start small:</strong> Don't put all your money in at once</li>
        </ol>
      </div>
      
      <div class="practical-tips">
        <h4>💡 Practical Tips for Beginners</h4>
        <ul>
          <li><strong>Write down your seed phrase:</strong> Store it somewhere safe, offline</li>
          <li><strong>Test with small amounts:</strong> Send a tiny amount first to test</li>
          <li><strong>Double-check addresses:</strong> Crypto transactions can't be undone</li>
          <li><strong>Keep software updated:</strong> Use the latest wallet versions</li>
          <li><strong>Be wary of "too good to be true" offers:</strong> If it sounds too good, it probably is</li>
        </ul>
      </div>
      
      <div class="red-flags">
        <h4>🚨 Red Flags to Watch Out For</h4>
        <ul>
          <li>Anyone asking for your seed phrase or private keys</li>
          <li>Urgent messages saying you need to "verify" your wallet</li>
          <li>Promises of guaranteed returns or "risk-free" investments</li>
          <li>Pressure to act quickly on investment opportunities</li>
          <li>Unsolicited messages offering crypto advice</li>
        </ul>
      </div>
      
      <div class="confidence-builder">
        <h4>🎯 You've Got This!</h4>
        <p>Remember: millions of people safely use crypto every day. By following these simple rules, you'll be part of the secure crypto community!</p>
      </div>
    `;
  }

  private getWeb3QuizQuestions(): QuizQuestion[] {
    return [
      {
        id: 'q1',
        question: 'What is the main advantage of owning your content as NFTs?',
        type: 'multiple_choice',
        options: [
          'It makes your content load faster',
          'You truly own it and can monetize it',
          'It uses less storage space',
          'It makes your content more popular'
        ],
        correctAnswer: 1,
        explanation: 'NFTs give you true ownership of your content, allowing you to monetize, trade, or license it as you wish.'
      },
      {
        id: 'q2',
        question: 'How do you earn tokens on this platform?',
        type: 'multiple_choice',
        options: [
          'By paying a monthly fee',
          'By watching advertisements',
          'When people engage with your content',
          'By inviting friends'
        ],
        correctAnswer: 2,
        explanation: 'You earn tokens automatically when others like, share, comment on, or otherwise engage with your content.'
      },
      {
        id: 'q3',
        question: 'Can your content be censored or deleted by the platform?',
        type: 'true_false',
        correctAnswer: 'false',
        explanation: 'In Web3, your content is stored on the blockchain and cannot be censored or deleted by any central authority.'
      }
    ];
  }

  private getSecurityQuizQuestions(): QuizQuestion[] {
    return [
      {
        id: 'q1',
        question: 'Should you ever share your seed phrase with anyone?',
        type: 'true_false',
        correctAnswer: 'false',
        explanation: 'Never share your seed phrase! It gives complete access to your wallet. Legitimate services will never ask for it.'
      },
      {
        id: 'q2',
        question: 'What should you do before connecting your wallet to a new website?',
        type: 'multiple_choice',
        options: [
          'Nothing, just connect it',
          'Verify the website URL and reputation',
          'Share your private key first',
          'Download a new wallet'
        ],
        correctAnswer: 1,
        explanation: 'Always verify you\'re on the legitimate website and check its reputation before connecting your wallet.'
      },
      {
        id: 'q3',
        question: 'If someone offers you guaranteed crypto returns, you should:',
        type: 'multiple_choice',
        options: [
          'Invest immediately',
          'Ask for their seed phrase',
          'Be very suspicious - it\'s likely a scam',
          'Share the opportunity with friends'
        ],
        correctAnswer: 2,
        explanation: 'Guaranteed returns in crypto are almost always scams. Legitimate investments always carry risk.'
      },
      {
        id: 'q4',
        question: 'Where is the safest place to store your seed phrase?',
        type: 'multiple_choice',
        options: [
          'In your email',
          'On your phone\'s notes app',
          'Written down on paper in a safe place',
          'In a cloud storage service'
        ],
        correctAnswer: 2,
        explanation: 'Write your seed phrase on paper and store it in a safe, offline location. Digital storage can be hacked.'
      }
    ];
  }

  private getQuizById(quizId: string): Quiz | null {
    // This would normally fetch from a database
    switch (quizId) {
      case 'blockchain-quiz':
        return {
          id: 'blockchain-quiz',
          questions: this.getBlockchainQuizQuestions(),
          passingScore: 70,
          attempts: 0,
          maxAttempts: 3
        };
      case 'web3-quiz':
        return {
          id: 'web3-quiz',
          questions: this.getWeb3QuizQuestions(),
          passingScore: 60,
          attempts: 0,
          maxAttempts: 3
        };
      case 'security-quiz':
        return {
          id: 'security-quiz',
          questions: this.getSecurityQuizQuestions(),
          passingScore: 80,
          attempts: 0,
          maxAttempts: 3
        };
      default:
        return null;
    }
  }
}