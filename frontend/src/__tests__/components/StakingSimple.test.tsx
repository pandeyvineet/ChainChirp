import React from 'react';
import { render, screen } from '@testing-library/react';
import { PoolType, RewardType } from '../../types/staking';

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}));

// Simple test component to verify staking types work
const TestStakingTypes: React.FC = () => {
  return (
    <div>
      <div>Pool Type ERC20: {PoolType.ERC20}</div>
      <div>Pool Type NFT: {PoolType.NFT}</div>
      <div>Reward Type Time Based: {RewardType.TIME_BASED}</div>
      <div>Reward Type Performance Based: {RewardType.PERFORMANCE_BASED}</div>
      <div>Reward Type Hybrid: {RewardType.HYBRID}</div>
    </div>
  );
};

describe('Staking Types', () => {
  it('renders staking types correctly', () => {
    render(<TestStakingTypes />);
    
    expect(screen.getByText('Pool Type ERC20: 0')).toBeInTheDocument();
    expect(screen.getByText('Pool Type NFT: 1')).toBeInTheDocument();
    expect(screen.getByText('Reward Type Time Based: 0')).toBeInTheDocument();
    expect(screen.getByText('Reward Type Performance Based: 1')).toBeInTheDocument();
    expect(screen.getByText('Reward Type Hybrid: 2')).toBeInTheDocument();
  });
});