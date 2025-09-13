import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TutorialModule } from '../../components/Onboarding/TutorialModule';
import { onboardingService } from '../../services/OnboardingService';
import { OnboardingStep, OnboardingStepType } from '../../types/onboarding';

jest.mock('../../services/OnboardingService');

const mockOnboardingService = onboardingService as jest.Mocked<typeof onboardingService>;

describe('TutorialModule', () => {
  const mockOnValidationDataChange = jest.fn();

  const mockStep: OnboardingStep = {
    id: 'web3-basics',
    title: 'Web3 Basics',
    description: 'Learn Web3 fundamentals',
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
          content: '<h3>Blockchain Basics</h3><p>Learn about blockchain technology</p>',
          duration: 5,
          isCompleted: false,
          quiz: {
            id: 'blockchain-quiz',
            questions: [
              {
                id: 'q1',
                question: 'What is blockchain?',
                type: 'multiple_choice',
                options: ['Database', 'Distributed ledger', 'Website', 'App'],
                correctAnswer: 1,
                explanation: 'Blockchain is a distributed ledger technology'
              }
            ],
            passingScore: 70,
            attempts: 0,
            maxAttempts: 3
          }
        },
        {
          id: 'web3-concepts',
          title: 'Web3 Concepts',
          content: '<h3>Web3 Overview</h3><p>Understanding Web3</p>',
          duration: 5,
          isCompleted: false
        }
      ],
      interactiveElements: [
        {
          id: 'demo-1',
          type: 'demo',
          title: 'Interactive Demo',
          description: 'Try this interactive example',
          actionRequired: 'Click the demo button',
          completionCriteria: 'Demo completed'
        }
      ],
      resources: [
        {
          id: 'resource-1',
          title: 'Blockchain Guide',
          type: 'article',
          url: 'https://example.com/guide',
          description: 'Comprehensive blockchain guide',
          difficulty: 'beginner',
          tags: ['blockchain', 'basics']
        }
      ]
    }
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockOnboardingService.completeTutorialModule.mockResolvedValue();
    mockOnboardingService.submitQuiz.mockResolvedValue({ score: 100, passed: true });
  });

  it('renders tutorial module with content', () => {
    render(
      <TutorialModule
        step={mockStep}
        onValidationDataChange={mockOnValidationDataChange}
      />
    );

    expect(screen.getByText('Module 1 of 2')).toBeInTheDocument();
    expect(screen.getByText('What is Blockchain?')).toBeInTheDocument();
    expect(screen.getByText(/Learn about blockchain technology/)).toBeInTheDocument();
  });

  it('shows video player when video URL is provided', () => {
    const stepWithVideo = {
      ...mockStep,
      tutorialContent: {
        ...mockStep.tutorialContent!,
        modules: [
          {
            ...mockStep.tutorialContent!.modules[0],
            videoUrl: 'https://youtube.com/watch?v=test'
          }
        ]
      }
    };

    render(
      <TutorialModule
        step={stepWithVideo}
        onValidationDataChange={mockOnValidationDataChange}
      />
    );

    expect(screen.getByText(/Play Video/)).toBeInTheDocument();
  });

  it('handles module completion', async () => {
    render(
      <TutorialModule
        step={mockStep}
        onValidationDataChange={mockOnValidationDataChange}
      />
    );

    const completeButton = screen.getByText('Mark Complete');
    fireEvent.click(completeButton);

    await waitFor(() => {
      expect(mockOnboardingService.completeTutorialModule).toHaveBeenCalledWith(
        'user-id',
        'blockchain-intro'
      );
    });
  });

  it('displays quiz when module has one', async () => {
    render(
      <TutorialModule
        step={mockStep}
        onValidationDataChange={mockOnValidationDataChange}
      />
    );

    // Complete the module to trigger quiz
    const completeButton = screen.getByText('Mark Complete');
    fireEvent.click(completeButton);

    await waitFor(() => {
      expect(screen.getByText('Knowledge Check')).toBeInTheDocument();
      expect(screen.getByText('What is blockchain?')).toBeInTheDocument();
    });
  });

  it('handles quiz submission', async () => {
    render(
      <TutorialModule
        step={mockStep}
        onValidationDataChange={mockOnValidationDataChange}
      />
    );

    // Complete module to show quiz
    const completeButton = screen.getByText('Mark Complete');
    fireEvent.click(completeButton);

    await waitFor(() => {
      expect(screen.getByText('Knowledge Check')).toBeInTheDocument();
    });

    // Select an answer
    const radioButton = screen.getByDisplayValue('1');
    fireEvent.click(radioButton);

    // Submit quiz
    const submitButton = screen.getByText('Submit Quiz');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockOnboardingService.submitQuiz).toHaveBeenCalledWith(
        'user-id',
        'blockchain-quiz',
        { q1: 1 }
      );
    });
  });

  it('shows quiz results after submission', async () => {
    render(
      <TutorialModule
        step={mockStep}
        onValidationDataChange={mockOnValidationDataChange}
      />
    );

    // Complete module and quiz
    const completeButton = screen.getByText('Mark Complete');
    fireEvent.click(completeButton);

    await waitFor(() => {
      expect(screen.getByText('Knowledge Check')).toBeInTheDocument();
    });

    const radioButton = screen.getByDisplayValue('1');
    fireEvent.click(radioButton);

    const submitButton = screen.getByText('Submit Quiz');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Great Job!')).toBeInTheDocument();
      expect(screen.getByText(/You scored 100%/)).toBeInTheDocument();
    });
  });

  it('allows quiz retry on failure', async () => {
    mockOnboardingService.submitQuiz.mockResolvedValue({ score: 50, passed: false });

    render(
      <TutorialModule
        step={mockStep}
        onValidationDataChange={mockOnValidationDataChange}
      />
    );

    // Complete module and fail quiz
    const completeButton = screen.getByText('Mark Complete');
    fireEvent.click(completeButton);

    await waitFor(() => {
      expect(screen.getByText('Knowledge Check')).toBeInTheDocument();
    });

    const radioButton = screen.getByDisplayValue('0'); // Wrong answer
    fireEvent.click(radioButton);

    const submitButton = screen.getByText('Submit Quiz');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Not Quite There')).toBeInTheDocument();
      expect(screen.getByText(/Try Again/)).toBeInTheDocument();
    });
  });

  it('displays interactive elements', () => {
    render(
      <TutorialModule
        step={mockStep}
        onValidationDataChange={mockOnValidationDataChange}
      />
    );

    expect(screen.getByText('Interactive Demo')).toBeInTheDocument();
    expect(screen.getByText('Try this interactive example')).toBeInTheDocument();
  });

  it('shows educational resources', () => {
    render(
      <TutorialModule
        step={mockStep}
        onValidationDataChange={mockOnValidationDataChange}
      />
    );

    expect(screen.getByText('Additional Resources')).toBeInTheDocument();
    expect(screen.getByText('Blockchain Guide')).toBeInTheDocument();
  });

  it('updates validation data correctly', async () => {
    render(
      <TutorialModule
        step={mockStep}
        onValidationDataChange={mockOnValidationDataChange}
      />
    );

    // Complete first module
    const completeButton = screen.getByText('Mark Complete');
    fireEvent.click(completeButton);

    await waitFor(() => {
      expect(mockOnValidationDataChange).toHaveBeenCalledWith(
        expect.objectContaining({
          tutorialCompleted: false, // Not all modules completed yet
          completedModules: ['blockchain-intro']
        })
      );
    });
  });

  it('shows completion state when all modules are done', async () => {
    const stepWithCompletedModules = {
      ...mockStep,
      tutorialContent: {
        ...mockStep.tutorialContent!,
        modules: [
          {
            ...mockStep.tutorialContent!.modules[0],
            isCompleted: true
          }
        ]
      }
    };

    render(
      <TutorialModule
        step={stepWithCompletedModules}
        onValidationDataChange={mockOnValidationDataChange}
      />
    );

    expect(screen.getByText('Tutorial Complete!')).toBeInTheDocument();
    expect(screen.getByText(/Congratulations/)).toBeInTheDocument();
  });

  it('handles different question types', async () => {
    const stepWithDifferentQuestions = {
      ...mockStep,
      tutorialContent: {
        ...mockStep.tutorialContent!,
        modules: [
          {
            ...mockStep.tutorialContent!.modules[0],
            quiz: {
              id: 'mixed-quiz',
              questions: [
                {
                  id: 'q1',
                  question: 'True or false: Blockchain is decentralized',
                  type: 'true_false' as const,
                  correctAnswer: 'true',
                  explanation: 'Blockchain is indeed decentralized'
                },
                {
                  id: 'q2',
                  question: 'Fill in the blank: Blockchain is a _____ ledger',
                  type: 'fill_blank' as const,
                  correctAnswer: 'distributed',
                  explanation: 'Blockchain is a distributed ledger'
                }
              ],
              passingScore: 70,
              attempts: 0,
              maxAttempts: 3
            }
          }
        ]
      }
    };

    render(
      <TutorialModule
        step={stepWithDifferentQuestions}
        onValidationDataChange={mockOnValidationDataChange}
      />
    );

    // Complete module to show quiz
    const completeButton = screen.getByText('Mark Complete');
    fireEvent.click(completeButton);

    await waitFor(() => {
      expect(screen.getByText('True or false: Blockchain is decentralized')).toBeInTheDocument();
      expect(screen.getByText('Fill in the blank: Blockchain is a _____ ledger')).toBeInTheDocument();
    });
  });
});