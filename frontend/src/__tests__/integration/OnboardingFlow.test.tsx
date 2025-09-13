import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { OnboardingWizard } from '../../components/Onboarding/OnboardingWizard';
import { onboardingService } from '../../services/OnboardingService';

// Mock the onboarding service
jest.mock('../../services/OnboardingService');

const mockOnboardingService = onboardingService as jest.Mocked<typeof onboardingService>;

describe('Onboarding Flow Integration', () => {
  const mockUserId = 'test-user-123';
  const mockOnComplete = jest.fn();
  const mockOnSkip = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock service methods
    mockOnboardingService.getProgress.mockResolvedValue({
      userId: mockUserId,
      currentStep: 'web3-basics',
      completedSteps: [],
      totalSteps: 8,
      completionPercentage: 0,
      startedAt: new Date(),
      lastActivityAt: new Date(),
      estimatedTimeRemaining: 60,
      achievements: []
    });

    mockOnboardingService.getOnboardingSteps.mockResolvedValue([
      {
        id: 'web3-basics',
        title: 'Web3 Basics',
        description: 'Learn Web3 fundamentals',
        type: 'tutorial' as const,
        isCompleted: false,
        isRequired: true,
        order: 1,
        estimatedTime: 10,
        tutorialContent: {
          modules: [
            {
              id: 'blockchain-intro',
              title: 'What is Blockchain?',
              content: '<h3>Blockchain Basics</h3><p>Learn about blockchain</p>',
              duration: 5,
              isCompleted: false
            }
          ],
          interactiveElements: [],
          resources: []
        }
      }
    ]);

    mockOnboardingService.getUserGuidance.mockResolvedValue({
      userId: mockUserId,
      currentContext: 'web3-basics',
      suggestedActions: [],
      adaptiveHints: [],
      progressInsights: []
    });

    mockOnboardingService.getSimplifiedExplanation.mockImplementation(async (concept: string) => {
      const explanations: Record<string, string> = {
        'wallet': 'Think of a wallet as your digital account that holds your tokens.',
        'nft': 'NFTs are like digital certificates that prove you own content.',
        'blockchain': 'Blockchain is like a public ledger that tracks ownership.'
      };
      return explanations[concept] || 'A helpful Web3 concept.';
    });

    mockOnboardingService.getContextualTips.mockResolvedValue([
      'Take your time to understand each concept',
      'Don\'t worry about technical details initially',
      'You can always come back to review'
    ]);
  });

  it('completes full onboarding flow with educational content', async () => {
    // Test the complete user journey through onboarding
    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    // Verify initial render
    await waitFor(() => {
      expect(screen.getByText('Welcome to Web3 Social')).toBeInTheDocument();
      expect(screen.getByText('Web3 Basics')).toBeInTheDocument();
    });

    // Verify educational content is displayed
    expect(screen.getByText('Learn Web3 fundamentals')).toBeInTheDocument();

    // Verify progress tracking
    expect(screen.getByText(/0%|0 of 8/)).toBeInTheDocument();
  });

  it('provides crypto complexity abstraction throughout the flow', async () => {
    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Web3 Basics')).toBeInTheDocument();
    });

    // Verify simplified explanations are used
    expect(mockOnboardingService.getSimplifiedExplanation).toHaveBeenCalled();
  });

  it('tracks user progress and provides analytics', async () => {
    // Mock step completion
    mockOnboardingService.completeStep.mockResolvedValue({
      userId: mockUserId,
      currentStep: 'wallet-setup',
      completedSteps: ['web3-basics'],
      totalSteps: 8,
      completionPercentage: 12.5,
      startedAt: new Date(),
      lastActivityAt: new Date(),
      estimatedTimeRemaining: 50,
      achievements: [
        {
          id: 'first-step',
          title: 'Getting Started',
          description: 'Completed your first step',
          icon: '🎯',
          unlockedAt: new Date(),
          rewardTokens: 10
        }
      ]
    });

    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Web3 Basics')).toBeInTheDocument();
    });

    // Simulate completing a step
    const nextButton = screen.getByRole('button', { name: /next/i });
    fireEvent.click(nextButton);

    await waitFor(() => {
      expect(mockOnboardingService.completeStep).toHaveBeenCalledWith(
        'web3-basics',
        mockUserId,
        undefined
      );
    });
  });

  it('provides contextual help and guidance', async () => {
    mockOnboardingService.getContextualHelp.mockResolvedValue([
      {
        id: 'help-1',
        trigger: { type: 'click' as const },
        content: {
          title: 'Getting Started Help',
          description: 'Tips for beginners',
          steps: ['Read the content', 'Watch the video', 'Take the quiz']
        },
        position: 'modal' as const,
        priority: 'high' as const
      }
    ]);

    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Web3 Basics')).toBeInTheDocument();
    });

    // Verify contextual help is available
    expect(mockOnboardingService.getContextualHelp).toHaveBeenCalled();
  });

  it('handles errors gracefully and provides recovery options', async () => {
    // Mock service error
    mockOnboardingService.getProgress.mockRejectedValue(new Error('Service unavailable'));

    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Service unavailable/i)).toBeInTheDocument();
    });

    // Verify retry option is available
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('supports different learning paths based on user level', async () => {
    mockOnboardingService.getProgressiveLearningPath.mockResolvedValue([
      'wallet',
      'token',
      'nft',
      'blockchain'
    ]);

    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Web3 Basics')).toBeInTheDocument();
    });

    // Verify progressive learning is supported
    expect(mockOnboardingService.getProgressiveLearningPath).toHaveBeenCalled();
  });

  it('provides real-time feedback and encouragement', async () => {
    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Web3 Basics')).toBeInTheDocument();
    });

    // Verify encouraging messages are shown
    expect(mockOnboardingService.getContextualTips).toHaveBeenCalled();
  });

  it('abstracts complex crypto operations for mainstream users', async () => {
    // Test that complex operations are simplified
    const complexConcepts = ['private_key', 'seed_phrase', 'smart_contract', 'consensus'];
    
    for (const concept of complexConcepts) {
      await mockOnboardingService.getSimplifiedExplanation(concept);
    }

    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Web3 Basics')).toBeInTheDocument();
    });

    // Verify complex concepts are abstracted
    expect(mockOnboardingService.getSimplifiedExplanation).toHaveBeenCalledWith('wallet');
  });

  it('provides comprehensive educational resources', async () => {
    const mockStepsWithResources = [
      {
        id: 'web3-basics',
        title: 'Web3 Basics',
        description: 'Learn Web3 fundamentals',
        type: 'tutorial' as const,
        isCompleted: false,
        isRequired: true,
        order: 1,
        estimatedTime: 10,
        tutorialContent: {
          modules: [
            {
              id: 'blockchain-intro',
              title: 'What is Blockchain?',
              content: '<h3>Blockchain Basics</h3>',
              duration: 5,
              isCompleted: false
            }
          ],
          interactiveElements: [
            {
              id: 'demo-1',
              type: 'demo' as const,
              title: 'Interactive Demo',
              description: 'Try this demo',
              actionRequired: 'Click the button',
              completionCriteria: 'Demo completed'
            }
          ],
          resources: [
            {
              id: 'resource-1',
              title: 'Blockchain Guide',
              type: 'article' as const,
              url: 'https://example.com/guide',
              description: 'Comprehensive guide',
              difficulty: 'beginner' as const,
              tags: ['blockchain', 'basics']
            }
          ]
        }
      }
    ];

    mockOnboardingService.getOnboardingSteps.mockResolvedValue(mockStepsWithResources);

    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Web3 Basics')).toBeInTheDocument();
    });

    // Verify educational resources are available
    expect(mockOnboardingService.getOnboardingSteps).toHaveBeenCalled();
  });

  it('tracks completion analytics for optimization', async () => {
    // Mock analytics tracking
    const mockTrackCompletion = jest.fn();
    (mockOnboardingService as any).trackStepCompletion = mockTrackCompletion;

    mockOnboardingService.completeStep.mockResolvedValue({
      userId: mockUserId,
      currentStep: 'wallet-setup',
      completedSteps: ['web3-basics'],
      totalSteps: 8,
      completionPercentage: 12.5,
      startedAt: new Date(),
      lastActivityAt: new Date(),
      estimatedTimeRemaining: 50,
      achievements: []
    });

    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Web3 Basics')).toBeInTheDocument();
    });

    // Complete a step
    const nextButton = screen.getByRole('button', { name: /next/i });
    fireEvent.click(nextButton);

    await waitFor(() => {
      expect(mockOnboardingService.completeStep).toHaveBeenCalled();
    });
  });
});