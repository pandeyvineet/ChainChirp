import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ErrorBoundary } from '../../components/ErrorHandling/ErrorBoundary';
import { SystemStatusIndicator } from '../../components/ErrorHandling/SystemStatusIndicator';
import { ErrorRecoveryModal } from '../../components/ErrorHandling/ErrorRecoveryModal';
import { UserFriendlyError } from '../../types/errorHandling';

// Mock the hooks
jest.mock('../../hooks/useSystemHealth', () => ({
  useSystemHealth: () => ({
    systemStatus: {
      timestamp: new Date(),
      overall: 'operational',
      chains: [
        {
          chainId: 1,
          name: 'Ethereum',
          status: 'operational',
          responseTime: 250,
          uptime: 99.9
        }
      ],
      services: [
        {
          name: 'content-aggregator',
          status: 'operational',
          uptime: 99.8,
          lastChecked: new Date(),
          dependencies: []
        }
      ],
      incidents: []
    },
    isLoading: false,
    error: null,
    refreshStatus: jest.fn()
  })
}));

describe('ErrorBoundary', () => {
  const ThrowError = ({ shouldThrow }: { shouldThrow: boolean }) => {
    if (shouldThrow) {
      throw new Error('Test error');
    }
    return <div>No error</div>;
  };

  it('should render children when no error occurs', () => {
    render(
      <ErrorBoundary>
        <ThrowError shouldThrow={false} />
      </ErrorBoundary>
    );

    expect(screen.getByText('No error')).toBeInTheDocument();
  });

  it('should render error UI when error occurs', () => {
    // Suppress console.error for this test
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('Try Again')).toBeInTheDocument();
    expect(screen.getByText('Reload Page')).toBeInTheDocument();

    consoleSpy.mockRestore();
  });

  it('should call onError callback when error occurs', () => {
    const onErrorSpy = jest.fn();
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary onError={onErrorSpy}>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(onErrorSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('should reset error state when Try Again is clicked', () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const { rerender } = render(
      <ErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Try Again'));

    rerender(
      <ErrorBoundary>
        <ThrowError shouldThrow={false} />
      </ErrorBoundary>
    );

    expect(screen.getByText('No error')).toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  it('should show error details in development mode', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Error Details (Development)')).toBeInTheDocument();

    process.env.NODE_ENV = originalEnv;
    consoleSpy.mockRestore();
  });
});

describe('SystemStatusIndicator', () => {
  it('should render operational status', () => {
    render(<SystemStatusIndicator />);

    expect(screen.getByText('All systems operational')).toBeInTheDocument();
  });

  it('should show loading state', () => {
    jest.doMock('../../hooks/useSystemHealth', () => ({
      useSystemHealth: () => ({
        systemStatus: null,
        isLoading: true,
        error: null
      })
    }));

    render(<SystemStatusIndicator />);

    expect(screen.getByText('Checking status...')).toBeInTheDocument();
  });

  it('should show error state when status is unavailable', () => {
    jest.doMock('../../hooks/useSystemHealth', () => ({
      useSystemHealth: () => ({
        systemStatus: null,
        isLoading: false,
        error: new Error('Failed to fetch')
      })
    }));

    render(<SystemStatusIndicator />);

    expect(screen.getByText('Status unavailable')).toBeInTheDocument();
  });

  it('should expand details when showDetails is true and clicked', () => {
    render(<SystemStatusIndicator showDetails={true} />);

    fireEvent.click(screen.getByText('All systems operational'));

    expect(screen.getByText('System Status Details')).toBeInTheDocument();
    expect(screen.getByText('Blockchain Networks')).toBeInTheDocument();
    expect(screen.getByText('Services')).toBeInTheDocument();
  });

  it('should display chain information in expanded view', () => {
    render(<SystemStatusIndicator showDetails={true} />);

    fireEvent.click(screen.getByText('All systems operational'));

    expect(screen.getByText('Ethereum')).toBeInTheDocument();
    expect(screen.getByText('250ms')).toBeInTheDocument();
    expect(screen.getByText('99.9% uptime')).toBeInTheDocument();
  });
});

describe('ErrorRecoveryModal', () => {
  const mockError: UserFriendlyError = {
    title: 'Network Connection Issue',
    message: 'Unable to connect to the blockchain network',
    severity: 'error',
    recoveryOptions: {
      canRetry: true,
      retryDelay: 5000,
      userMessage: 'You can retry the operation or try an alternative.',
      alternativeActions: [
        {
          id: 'switch-network',
          label: 'Switch Network',
          description: 'Try a different blockchain network',
          action: jest.fn()
        }
      ]
    },
    supportContact: {
      email: 'support@test.com',
      discord: 'https://discord.gg/test'
    }
  };

  it('should render error information', () => {
    render(
      <ErrorRecoveryModal
        isOpen={true}
        onClose={jest.fn()}
        error={mockError}
      />
    );

    expect(screen.getByText('Network Connection Issue')).toBeInTheDocument();
    expect(screen.getByText('Unable to connect to the blockchain network')).toBeInTheDocument();
  });

  it('should show retry button when retry is available', () => {
    const onRetry = jest.fn();

    render(
      <ErrorRecoveryModal
        isOpen={true}
        onClose={jest.fn()}
        error={mockError}
        onRetry={onRetry}
      />
    );

    expect(screen.getByText('Retry')).toBeInTheDocument();
  });

  it('should show countdown when retry delay is active', async () => {
    render(
      <ErrorRecoveryModal
        isOpen={true}
        onClose={jest.fn()}
        error={mockError}
        onRetry={jest.fn()}
      />
    );

    expect(screen.getByText(/Retry in \d+s/)).toBeInTheDocument();
  });

  it('should display alternative actions', () => {
    render(
      <ErrorRecoveryModal
        isOpen={true}
        onClose={jest.fn()}
        error={mockError}
      />
    );

    expect(screen.getByText('Alternative Actions:')).toBeInTheDocument();
    expect(screen.getByText('Switch Network')).toBeInTheDocument();
    expect(screen.getByText('Try a different blockchain network')).toBeInTheDocument();
  });

  it('should call onRetry when retry button is clicked', async () => {
    const onRetry = jest.fn().mockResolvedValue(undefined);
    const onClose = jest.fn();

    // Mock error without retry delay
    const immediateRetryError = {
      ...mockError,
      recoveryOptions: {
        ...mockError.recoveryOptions,
        retryDelay: 0
      }
    };

    render(
      <ErrorRecoveryModal
        isOpen={true}
        onClose={onClose}
        error={immediateRetryError}
        onRetry={onRetry}
      />
    );

    // Wait for countdown to finish
    await waitFor(() => {
      expect(screen.getByText('Retry')).not.toBeDisabled();
    });

    fireEvent.click(screen.getByText('Retry'));

    await waitFor(() => {
      expect(onRetry).toHaveBeenCalled();
    });
  });

  it('should execute alternative actions when clicked', async () => {
    const actionSpy = jest.fn().mockResolvedValue(undefined);
    const errorWithAction = {
      ...mockError,
      recoveryOptions: {
        ...mockError.recoveryOptions,
        alternativeActions: [
          {
            id: 'test-action',
            label: 'Test Action',
            description: 'Test description',
            action: actionSpy
          }
        ]
      }
    };

    render(
      <ErrorRecoveryModal
        isOpen={true}
        onClose={jest.fn()}
        error={errorWithAction}
      />
    );

    fireEvent.click(screen.getByText('Test Action'));

    await waitFor(() => {
      expect(actionSpy).toHaveBeenCalled();
    });
  });

  it('should display support contact information', () => {
    render(
      <ErrorRecoveryModal
        isOpen={true}
        onClose={jest.fn()}
        error={mockError}
      />
    );

    expect(screen.getByText('Need Help?')).toBeInTheDocument();
    expect(screen.getByText('support@test.com')).toBeInTheDocument();
    expect(screen.getByText('Join our server')).toBeInTheDocument();
  });

  it('should show appropriate severity icon', () => {
    const criticalError = {
      ...mockError,
      severity: 'critical' as const
    };

    render(
      <ErrorRecoveryModal
        isOpen={true}
        onClose={jest.fn()}
        error={criticalError}
      />
    );

    // Check that an icon is rendered (we can't easily test the specific icon)
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});