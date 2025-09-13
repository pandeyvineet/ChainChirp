import React from 'react';
import { render, screen } from '@testing-library/react';
import { ChainBadge } from '../../components/Feed/ChainBadge';
import { ChainId, CHAIN_NAMES, CHAIN_COLORS } from '../../types/content';

describe('ChainBadge', () => {
  describe('Rendering', () => {
    it('renders chain badge with correct chain name', () => {
      render(<ChainBadge chainId={ChainId.ETHEREUM} />);
      
      const badge = screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`);
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveTextContent('Ethereum');
    });

    it('renders chain badge with icon by default', () => {
      render(<ChainBadge chainId={ChainId.ETHEREUM} />);
      
      const badge = screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`);
      expect(badge.querySelector('[role="img"]')).toBeInTheDocument();
    });

    it('renders chain badge without icon when showIcon is false', () => {
      render(<ChainBadge chainId={ChainId.ETHEREUM} showIcon={false} />);
      
      const badge = screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`);
      expect(badge.querySelector('[role="img"]')).not.toBeInTheDocument();
    });

    it('applies correct size classes', () => {
      const { rerender } = render(<ChainBadge chainId={ChainId.ETHEREUM} size="sm" />);
      let badge = screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`);
      expect(badge).toHaveClass('px-2', 'py-1', 'text-xs');

      rerender(<ChainBadge chainId={ChainId.ETHEREUM} size="md" />);
      badge = screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`);
      expect(badge).toHaveClass('px-3', 'py-1', 'text-sm');

      rerender(<ChainBadge chainId={ChainId.ETHEREUM} size="lg" />);
      badge = screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`);
      expect(badge).toHaveClass('px-4', 'py-2', 'text-base');
    });

    it('applies custom className', () => {
      render(<ChainBadge chainId={ChainId.ETHEREUM} className="custom-class" />);
      
      const badge = screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`);
      expect(badge).toHaveClass('custom-class');
    });
  });

  describe('Chain-specific rendering', () => {
    it('renders Ethereum badge correctly', () => {
      render(<ChainBadge chainId={ChainId.ETHEREUM} />);
      
      const badge = screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`);
      expect(badge).toHaveTextContent('Ethereum');
      expect(badge).toHaveAttribute('title', 'Posted on Ethereum');
    });

    it('renders BSC badge correctly', () => {
      render(<ChainBadge chainId={ChainId.BSC} />);
      
      const badge = screen.getByTestId(`chain-badge-${ChainId.BSC}`);
      expect(badge).toHaveTextContent('BSC');
      expect(badge).toHaveAttribute('title', 'Posted on BSC');
    });

    it('renders Polygon badge correctly', () => {
      render(<ChainBadge chainId={ChainId.POLYGON} />);
      
      const badge = screen.getByTestId(`chain-badge-${ChainId.POLYGON}`);
      expect(badge).toHaveTextContent('Polygon');
      expect(badge).toHaveAttribute('title', 'Posted on Polygon');
    });

    it('renders Solana badge correctly', () => {
      render(<ChainBadge chainId={ChainId.SOLANA} />);
      
      const badge = screen.getByTestId(`chain-badge-${ChainId.SOLANA}`);
      expect(badge).toHaveTextContent('Solana');
      expect(badge).toHaveAttribute('title', 'Posted on Solana');
    });
  });

  describe('Styling', () => {
    it('applies correct color styling based on chain', () => {
      render(<ChainBadge chainId={ChainId.ETHEREUM} />);
      
      const badge = screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`);
      const expectedColor = CHAIN_COLORS[ChainId.ETHEREUM];
      
      expect(badge).toHaveStyle({
        backgroundColor: `${expectedColor}20`,
        color: expectedColor,
        border: `1px solid ${expectedColor}40`
      });
    });

    it('has proper base styling classes', () => {
      render(<ChainBadge chainId={ChainId.ETHEREUM} />);
      
      const badge = screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`);
      expect(badge).toHaveClass(
        'inline-flex',
        'items-center',
        'gap-1',
        'font-medium',
        'rounded-full'
      );
    });
  });

  describe('Accessibility', () => {
    it('has proper title attribute for tooltip', () => {
      render(<ChainBadge chainId={ChainId.ETHEREUM} />);
      
      const badge = screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`);
      expect(badge).toHaveAttribute('title', 'Posted on Ethereum');
    });

    it('has proper aria-label for icon', () => {
      render(<ChainBadge chainId={ChainId.ETHEREUM} />);
      
      const icon = screen.getByRole('img');
      expect(icon).toHaveAttribute('aria-label', 'Ethereum');
    });

    it('maintains accessibility when icon is hidden', () => {
      render(<ChainBadge chainId={ChainId.ETHEREUM} showIcon={false} />);
      
      const badge = screen.getByTestId(`chain-badge-${ChainId.ETHEREUM}`);
      expect(badge).toHaveAttribute('title', 'Posted on Ethereum');
      expect(badge).toHaveTextContent('Ethereum');
    });
  });

  describe('All supported chains', () => {
    const allChains = [ChainId.ETHEREUM, ChainId.BSC, ChainId.POLYGON, ChainId.SOLANA];

    it.each(allChains)('renders badge for chain %s', (chainId) => {
      render(<ChainBadge chainId={chainId} />);
      
      const badge = screen.getByTestId(`chain-badge-${chainId}`);
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveTextContent(CHAIN_NAMES[chainId]);
    });

    it.each(allChains)('applies correct color for chain %s', (chainId) => {
      render(<ChainBadge chainId={chainId} />);
      
      const badge = screen.getByTestId(`chain-badge-${chainId}`);
      const expectedColor = CHAIN_COLORS[chainId];
      
      expect(badge).toHaveStyle({
        color: expectedColor
      });
    });
  });
});