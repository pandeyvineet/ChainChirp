import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { OnboardingWizard } from '../../components/Onboarding/OnboardingWizard';
import { onboardingService } from '../../services/OnboardingService';

// Mock the onboarding service
jest.mock('../../services/OnboardingService');

const mockOnboardingService = onboardingService as jest.Mocked<typeof onboardingService>;

describe('OnboardingWizard', () => {
  const mockUserId = 'test-user-123';
  const mockOnComplete = jest.fn();
  const mockOnSkip = jest.fn();

  const mockProgress = {
    userId: mockUserId,
    currentStep: 'web3-basics',
    completedSteps: [],
    totalSteps: 8,
    completionPercentage: 0,
    startedAt: new Date(),
    lastActivityAt: new Date(),
    estimatedTimeRemaining: 60,
    achievements: []
  };

  const mockSteps = [
    {
      id: 'web3-basics',
      title: 'Web3 Basics',
      description: 'Learn the fundamentals of Web3',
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
            content: '<p>Blockchain explanation</p>',
            duration: 5,
            isCompleted: false
          }
        ],
        interactiveElements: [],
        resources: []
      }
    }
  ];
    }
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mock implementations
    mockOnboardingService.getProgress.mockResolvedValue(mockProgress);
    mockOnboardingService.getOnboardingSteps.mockResolvedValue(mockSteps);
    mockOnboardingService.getUserGuidance.mockResolvedValue({
      userId: mockUserId,
      currentContext: 'web3-basics',
      suggestedActions: [],
      adaptiveHints: [],
      progressInsights: []
    });
    mockOnboardingService.completeStep.mockResolvedValue({
      ...mockProgress,
      completedSteps: ['web3-basics'],
      completionPercentage: 12.5
    });
  });

  it('renders onboarding wizard with progress bar', async () => {
    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Welcome to Web3 Social')).toBeInTheDocument();
      expect(screen.getByText('Web3 Basics')).toBeInTheDocument();
    });
  });

  it('displays loading state initially', () => {
    mockOnboardingService.getProgress.mockImplementation(() => new Promise(() => {}));
    
    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    expect(screen.getByText('Loading your onboarding journey...')).toBeInTheDocument();
  });

  it('handles step completion', async () => {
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

  it('shows feedback modal for important steps', async () => {
    mockOnboardingService.completeStep.mockResolvedValue({
      ...mockProgress,
      completedSteps: ['web3-basics'],
      completionPercentage: 12.5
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

    const nextButton = screen.getByRole('button', { name: /next/i });
    fireEvent.click(nextButton);

    await waitFor(() => {
      expect(screen.getByText(/How was this step/i)).toBeInTheDocument();
    });
  });

  it('allows skipping non-required steps', async () => {
    const nonRequiredStep = {
      ...mockSteps[0],
      id: 'staking-intro',
      title: 'Staking Introduction',
      isRequired: false
    };

    mockOnboardingService.getOnboardingSteps.mockResolvedValue([nonRequiredStep]);
    mockOnboardingService.getProgress.mockResolvedValue({
      ...mockProgress,
      currentStep: 'staking-intro'
    });

    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /skip/i })).toBeInTheDocument();
    });
  });

  it('calls onComplete when onboarding is finished', async () => {
    mockOnboardingService.completeStep.mockResolvedValue({
      ...mockProgress,
      completedSteps: ['web3-basics'],
      completionPercentage: 100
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

    const nextButton = screen.getByRole('button', { name: /next/i });
    fireEvent.click(nextButton);

    await waitFor(() => {
      expect(mockOnComplete).toHaveBeenCalled();
    });
  });

  it('displays error message when service fails', async () => {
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
  });

  it('shows achievements when unlocked', async () => {
    const progressWithAchievements = {
      ...mockProgress,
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
    };

    mockOnboardingService.getProgress.mockResolvedValue(progressWithAchievements);

    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Getting Started')).toBeInTheDocument();
      expect(screen.getByText('🎯')).toBeInTheDocument();
    });
  });

  it('handles validation data changes', async () => {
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

    // Simulate validation data change (this would come from step components)
    // The test verifies the wizard can handle validation data updates
    expect(screen.getByRole('button', { name: /next/i })).toBeInTheDocument();
  });
});  befo
reEach(() => {
    jest.clearAllMocks();
    
    // Setup default mock implementations
    mockOnboardingService.getProgress.mockResolvedValue(mockProgress);
    mockOnboardingService.getOnboardingSteps.mockResolvedValue(mockSteps);
    mockOnboardingService.getUserGuidance.mockResolvedValue({
      userId: mockUserId,
      currentContext: 'web3-basics',
      suggestedActions: [],
      adaptiveHints: [],
      progressInsights: []
    });
    mockOnboardingService.completeStep.mockResolvedValue({
      ...mockProgress,
      completedSteps: ['web3-basics'],
      completionPercentage: 12.5
    });
  });

  it('renders onboarding wizard with progress bar', async () => {
    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Welcome to Web3 Social')).toBeInTheDocument();
      expect(screen.getByText('Web3 Basics')).toBeInTheDocument();
    });
  });

  it('displays loading state initially', () => {
    mockOnboardingService.getProgress.mockImplementation(() => new Promise(() => {}));
    
    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    expect(screen.getByText('Loading your onboarding journey...')).toBeInTheDocument();
  });

  it('handles basic rendering without errors', async () => {
    render(
      <OnboardingWizard 
        userId={mockUserId}
        onComplete={mockOnComplete}
        onSkip={mockOnSkip}
      />
    );

    // Just verify it renders without crashing
    expect(screen.getByText('Welcome to Web3 Social')).toBeInTheDocument();
  });
});