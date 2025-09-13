import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { FeedFiltersPanel } from '../../components/Feed/FeedFiltersPanel';
import { ChainId, PostType, FeedFilters } from '../../types/content';

// Mock ChainBadge component
jest.mock('../../components/Feed/ChainBadge', () => ({
  ChainBadge: ({ chainId }: { chainId: ChainId }) => (
    <span data-testid={`chain-badge-${chainId}`}>{chainId}</span>
  )
}));

const defaultFilters: FeedFilters = {
  chainIds: [ChainId.ETHEREUM, ChainId.BSC, ChainId.POLYGON, ChainId.SOLANA],
  postTypes: [PostType.TEXT, PostType.IMAGE, PostType.VIDEO, PostType.AUDIO],
  sortBy: 'chronological',
  timeRange: 'all'
};

const mockOnFiltersChange = jest.fn();
const mockOnClose = jest.fn();

describe('FeedFiltersPanel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders the filters panel', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByTestId('filters-panel')).toBeInTheDocument();
      expect(screen.getByText('Feed Filters')).toBeInTheDocument();
      expect(screen.getByTestId('reset-filters')).toBeInTheDocument();
      expect(screen.getByTestId('close-filters')).toBeInTheDocument();
    });

    it('renders all filter sections', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('Blockchains')).toBeInTheDocument();
      expect(screen.getByText('Content Types')).toBeInTheDocument();
      expect(screen.getByText('Sort By')).toBeInTheDocument();
      expect(screen.getByText('Time Range')).toBeInTheDocument();
    });

    it('renders chain filter options', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByTestId(`chain-filter-${ChainId.ETHEREUM}`)).toBeInTheDocument();
      expect(screen.getByTestId(`chain-filter-${ChainId.BSC}`)).toBeInTheDocument();
      expect(screen.getByTestId(`chain-filter-${ChainId.POLYGON}`)).toBeInTheDocument();
      expect(screen.getByTestId(`chain-filter-${ChainId.SOLANA}`)).toBeInTheDocument();
    });

    it('renders post type filter options', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByTestId(`post-type-filter-${PostType.TEXT}`)).toBeInTheDocument();
      expect(screen.getByTestId(`post-type-filter-${PostType.IMAGE}`)).toBeInTheDocument();
      expect(screen.getByTestId(`post-type-filter-${PostType.VIDEO}`)).toBeInTheDocument();
      expect(screen.getByTestId(`post-type-filter-${PostType.AUDIO}`)).toBeInTheDocument();
    });

    it('renders sort options', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByTestId('sort-filter-chronological')).toBeInTheDocument();
      expect(screen.getByTestId('sort-filter-engagement')).toBeInTheDocument();
      expect(screen.getByTestId('sort-filter-trending')).toBeInTheDocument();
    });

    it('renders time range options', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByTestId('time-filter-all')).toBeInTheDocument();
      expect(screen.getByTestId('time-filter-24h')).toBeInTheDocument();
      expect(screen.getByTestId('time-filter-7d')).toBeInTheDocument();
      expect(screen.getByTestId('time-filter-30d')).toBeInTheDocument();
    });
  });

  describe('Filter State', () => {
    it('shows correct checked state for chain filters', () => {
      const partialFilters = {
        ...defaultFilters,
        chainIds: [ChainId.ETHEREUM, ChainId.POLYGON]
      };

      render(
        <FeedFiltersPanel
          filters={partialFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      const ethereumCheckbox = screen.getByTestId(`chain-filter-${ChainId.ETHEREUM}`).querySelector('input');
      const bscCheckbox = screen.getByTestId(`chain-filter-${ChainId.BSC}`).querySelector('input');
      const polygonCheckbox = screen.getByTestId(`chain-filter-${ChainId.POLYGON}`).querySelector('input');
      const solanaCheckbox = screen.getByTestId(`chain-filter-${ChainId.SOLANA}`).querySelector('input');

      expect(ethereumCheckbox).toBeChecked();
      expect(bscCheckbox).not.toBeChecked();
      expect(polygonCheckbox).toBeChecked();
      expect(solanaCheckbox).not.toBeChecked();
    });

    it('shows correct checked state for post type filters', () => {
      const partialFilters = {
        ...defaultFilters,
        postTypes: [PostType.TEXT, PostType.IMAGE]
      };

      render(
        <FeedFiltersPanel
          filters={partialFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      const textCheckbox = screen.getByTestId(`post-type-filter-${PostType.TEXT}`).querySelector('input');
      const imageCheckbox = screen.getByTestId(`post-type-filter-${PostType.IMAGE}`).querySelector('input');
      const videoCheckbox = screen.getByTestId(`post-type-filter-${PostType.VIDEO}`).querySelector('input');
      const audioCheckbox = screen.getByTestId(`post-type-filter-${PostType.AUDIO}`).querySelector('input');

      expect(textCheckbox).toBeChecked();
      expect(imageCheckbox).toBeChecked();
      expect(videoCheckbox).not.toBeChecked();
      expect(audioCheckbox).not.toBeChecked();
    });

    it('shows correct selected state for sort options', () => {
      const engagementFilters = {
        ...defaultFilters,
        sortBy: 'engagement' as const
      };

      render(
        <FeedFiltersPanel
          filters={engagementFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      const chronologicalRadio = screen.getByTestId('sort-filter-chronological').querySelector('input');
      const engagementRadio = screen.getByTestId('sort-filter-engagement').querySelector('input');
      const trendingRadio = screen.getByTestId('sort-filter-trending').querySelector('input');

      expect(chronologicalRadio).not.toBeChecked();
      expect(engagementRadio).toBeChecked();
      expect(trendingRadio).not.toBeChecked();
    });

    it('shows correct selected state for time range options', () => {
      const timeFilters = {
        ...defaultFilters,
        timeRange: '7d' as const
      };

      render(
        <FeedFiltersPanel
          filters={timeFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      const allRadio = screen.getByTestId('time-filter-all').querySelector('input');
      const dayRadio = screen.getByTestId('time-filter-24h').querySelector('input');
      const weekRadio = screen.getByTestId('time-filter-7d').querySelector('input');
      const monthRadio = screen.getByTestId('time-filter-30d').querySelector('input');

      expect(allRadio).not.toBeChecked();
      expect(dayRadio).not.toBeChecked();
      expect(weekRadio).toBeChecked();
      expect(monthRadio).not.toBeChecked();
    });
  });

  describe('Filter Interactions', () => {
    it('calls onClose when close button is clicked', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      fireEvent.click(screen.getByTestId('close-filters'));
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('calls onFiltersChange when chain filter is toggled', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      const ethereumCheckbox = screen.getByTestId(`chain-filter-${ChainId.ETHEREUM}`).querySelector('input');
      fireEvent.click(ethereumCheckbox!);

      expect(mockOnFiltersChange).toHaveBeenCalledWith({
        ...defaultFilters,
        chainIds: [ChainId.BSC, ChainId.POLYGON, ChainId.SOLANA] // Ethereum removed
      });
    });

    it('calls onFiltersChange when post type filter is toggled', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      const textCheckbox = screen.getByTestId(`post-type-filter-${PostType.TEXT}`).querySelector('input');
      fireEvent.click(textCheckbox!);

      expect(mockOnFiltersChange).toHaveBeenCalledWith({
        ...defaultFilters,
        postTypes: [PostType.IMAGE, PostType.VIDEO, PostType.AUDIO] // TEXT removed
      });
    });

    it('calls onFiltersChange when sort option is changed', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      const engagementRadio = screen.getByTestId('sort-filter-engagement').querySelector('input');
      fireEvent.click(engagementRadio!);

      expect(mockOnFiltersChange).toHaveBeenCalledWith({
        ...defaultFilters,
        sortBy: 'engagement'
      });
    });

    it('calls onFiltersChange when time range is changed', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      const weekRadio = screen.getByTestId('time-filter-7d').querySelector('input');
      fireEvent.click(weekRadio!);

      expect(mockOnFiltersChange).toHaveBeenCalledWith({
        ...defaultFilters,
        timeRange: '7d'
      });
    });

    it('resets filters when reset button is clicked', () => {
      const customFilters = {
        chainIds: [ChainId.ETHEREUM],
        postTypes: [PostType.TEXT],
        sortBy: 'engagement' as const,
        timeRange: '24h' as const
      };

      render(
        <FeedFiltersPanel
          filters={customFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      fireEvent.click(screen.getByTestId('reset-filters'));

      expect(mockOnFiltersChange).toHaveBeenCalledWith({
        chainIds: [ChainId.ETHEREUM, ChainId.BSC, ChainId.POLYGON, ChainId.SOLANA],
        postTypes: [PostType.TEXT, PostType.IMAGE, PostType.VIDEO, PostType.AUDIO],
        sortBy: 'chronological',
        timeRange: 'all'
      });
    });
  });

  describe('Filter Summary', () => {
    it('displays correct filter summary', () => {
      const customFilters = {
        chainIds: [ChainId.ETHEREUM, ChainId.POLYGON],
        postTypes: [PostType.TEXT, PostType.IMAGE, PostType.VIDEO],
        sortBy: 'engagement' as const,
        timeRange: 'all' as const
      };

      render(
        <FeedFiltersPanel
          filters={customFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('Showing posts from 2 chains, 3 content types')).toBeInTheDocument();
      expect(screen.getByText('Most engaged first')).toBeInTheDocument();
    });

    it('handles singular vs plural correctly', () => {
      const singleFilters = {
        chainIds: [ChainId.ETHEREUM],
        postTypes: [PostType.TEXT],
        sortBy: 'chronological' as const,
        timeRange: 'all' as const
      };

      render(
        <FeedFiltersPanel
          filters={singleFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('Showing posts from 1 chain, 1 content type')).toBeInTheDocument();
      expect(screen.getByText('Newest first')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('has proper form labels and structure', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      // Check that all checkboxes and radio buttons have proper labels
      const chainCheckboxes = screen.getAllByRole('checkbox');
      const radioButtons = screen.getAllByRole('radio');

      chainCheckboxes.forEach(checkbox => {
        expect(checkbox.closest('label')).toBeInTheDocument();
      });

      radioButtons.forEach(radio => {
        expect(radio.closest('label')).toBeInTheDocument();
      });
    });

    it('supports keyboard navigation', () => {
      render(
        <FeedFiltersPanel
          filters={defaultFilters}
          onFiltersChange={mockOnFiltersChange}
          onClose={mockOnClose}
        />
      );

      const closeButton = screen.getByTestId('close-filters');
      const resetButton = screen.getByTestId('reset-filters');

      // Test that buttons are focusable
      closeButton.focus();
      expect(document.activeElement).toBe(closeButton);

      resetButton.focus();
      expect(document.activeElement).toBe(resetButton);
    });
  });
});