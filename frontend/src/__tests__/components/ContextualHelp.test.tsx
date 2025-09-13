import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ContextualHelp } from '../../components/Onboarding/ContextualHelp';
import { onboardingService } from '../../services/OnboardingService';

jest.mock('../../services/OnboardingService');

const mockOnboardingService = onboardingService as jest.Mocked<typeof onboardingService>;

describe('ContextualHelp', () => {
  const mockOnClose = jest.fn();
  const stepId = 'wallet-setup';

  const mockHelpContent = [
    {
      id: 'wallet-help-1',
      trigger: { type: 'click' as const },
      content: {
        title: 'Wallet Connection Help',
        description: 'Having trouble connecting your wallet?',
        steps: [
          'Make sure your wallet extension is installed',
          'Check that you\'re on the correct network',
          'Try refreshing the page'
        ],
        videoUrl: 'https://youtube.com/watch?v=help'
      },
      position: 'modal' as const,
      priority: 'high' as const
    }
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    mockOnboardingService.getContextualHelp.mockResolvedValue(mockHelpContent);
  });

  it('renders help modal with tabs', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('Help & Resources')).toBeInTheDocument();
    expect(screen.getByText('Step Help')).toBeInTheDocument();
    expect(screen.getByText('Learning Resources')).toBeInTheDocument();
  });

  it('loads and displays contextual help content', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Wallet Connection Help')).toBeInTheDocument();
      expect(screen.getByText('Having trouble connecting your wallet?')).toBeInTheDocument();
    });

    expect(mockOnboardingService.getContextualHelp).toHaveBeenCalledWith('user-id', stepId);
  });

  it('displays help steps when available', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Make sure your wallet extension is installed')).toBeInTheDocument();
      expect(screen.getByText('Check that you\'re on the correct network')).toBeInTheDocument();
      expect(screen.getByText('Try refreshing the page')).toBeInTheDocument();
    });
  });

  it('shows video tutorial link when available', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Watch Video Tutorial')).toBeInTheDocument();
    });

    const videoLink = screen.getByText('Watch Video Tutorial');
    expect(videoLink.closest('a')).toHaveAttribute('href', 'https://youtube.com/watch?v=help');
  });

  it('switches between help and resources tabs', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    // Initially on help tab
    await waitFor(() => {
      expect(screen.getByText('Wallet Connection Help')).toBeInTheDocument();
    });

    // Switch to resources tab
    const resourcesTab = screen.getByText('Learning Resources');
    fireEvent.click(resourcesTab);

    expect(screen.getByText('Educational Resources')).toBeInTheDocument();
    expect(screen.getByText('Web3 Basics for Beginners')).toBeInTheDocument();
  });

  it('displays Web3 terms with explanations', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Web3 Made Simple')).toBeInTheDocument();
    });

    // Check for expandable terms
    const walletTerm = screen.getByText('Wallet');
    expect(walletTerm).toBeInTheDocument();

    // Expand a term to see explanation
    fireEvent.click(walletTerm);
    expect(screen.getByText(/Think of a wallet as your digital account/)).toBeInTheDocument();
  });

  it('shows confidence building section', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('You\'re Doing Great!')).toBeInTheDocument();
      expect(screen.getByText(/Millions of people have successfully made this transition/)).toBeInTheDocument();
    });
  });

  it('displays comprehensive FAQ section', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    // Switch to resources tab to see FAQ
    const resourcesTab = screen.getByText('Learning Resources');
    fireEvent.click(resourcesTab);

    await waitFor(() => {
      expect(screen.getByText('Frequently Asked Questions')).toBeInTheDocument();
    });

    // Check for FAQ items
    expect(screen.getByText('Is my wallet safe to connect?')).toBeInTheDocument();
    expect(screen.getByText('What are gas fees and why do I need to pay them?')).toBeInTheDocument();
    expect(screen.getByText('How do I earn tokens and what can I do with them?')).toBeInTheDocument();
  });

  it('expands FAQ items when clicked', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    const resourcesTab = screen.getByText('Learning Resources');
    fireEvent.click(resourcesTab);

    await waitFor(() => {
      expect(screen.getByText('Is my wallet safe to connect?')).toBeInTheDocument();
    });

    // Click to expand FAQ
    const faqItem = screen.getByText('Is my wallet safe to connect?');
    fireEvent.click(faqItem);

    expect(screen.getByText(/Yes, it's completely safe!/)).toBeInTheDocument();
    expect(screen.getByText(/We never store your private keys/)).toBeInTheDocument();
  });

  it('shows educational resources with different types', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    const resourcesTab = screen.getByText('Learning Resources');
    fireEvent.click(resourcesTab);

    await waitFor(() => {
      expect(screen.getByText('Web3 Basics for Beginners')).toBeInTheDocument();
      expect(screen.getByText('Keeping Your Wallet Safe')).toBeInTheDocument();
      expect(screen.getByText('Understanding NFTs')).toBeInTheDocument();
    });

    // Check for resource type indicators
    expect(screen.getByText('article')).toBeInTheDocument();
    expect(screen.getByText('video')).toBeInTheDocument();
    expect(screen.getByText('infographic')).toBeInTheDocument();
  });

  it('closes modal when close button is clicked', () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    const closeButton = screen.getByRole('button', { name: /close/i });
    fireEvent.click(closeButton);

    expect(mockOnClose).toHaveBeenCalled();
  });

  it('shows loading state while fetching help content', () => {
    mockOnboardingService.getContextualHelp.mockImplementation(() => new Promise(() => {}));

    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('Loading help content...')).toBeInTheDocument();
  });

  it('handles error when help content fails to load', async () => {
    mockOnboardingService.getContextualHelp.mockRejectedValue(new Error('Failed to load'));

    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    // Should still show the common concepts and resources even if contextual help fails
    await waitFor(() => {
      expect(screen.getByText('Web3 Made Simple')).toBeInTheDocument();
    });
  });

  it('shows quick tips section', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Quick Tips')).toBeInTheDocument();
      expect(screen.getByText(/Take your time - there's no rush/)).toBeInTheDocument();
      expect(screen.getByText(/Don't worry about understanding every technical detail/)).toBeInTheDocument();
    });
  });

  it('provides real-world analogies for concepts', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Wallet')).toBeInTheDocument();
    });

    // Expand wallet concept
    const walletTerm = screen.getByText('Wallet');
    fireEvent.click(walletTerm);

    expect(screen.getByText('Real-world analogy:')).toBeInTheDocument();
    expect(screen.getByText(/Like a physical wallet, but for digital money/)).toBeInTheDocument();
  });

  it('shows contact support option', async () => {
    render(
      <ContextualHelp
        stepId={stepId}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Need more help? Contact our support team.')).toBeInTheDocument();
      expect(screen.getByText('Contact Support')).toBeInTheDocument();
    });
  });
});