import React from 'react';
import { render, screen } from '@testing-library/react';

// Simple test component
const TestComponent: React.FC = () => {
  return <div>Hello Test World</div>;
};

describe('Simple Test', () => {
  it('renders test component', () => {
    render(<TestComponent />);
    expect(screen.getByText('Hello Test World')).toBeInTheDocument();
  });

  it('performs basic math', () => {
    expect(2 + 2).toBe(4);
  });
});