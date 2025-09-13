import React from 'react';
import { ChainId, CHAIN_NAMES, CHAIN_COLORS } from '../../types/content';

interface ChainBadgeProps {
  chainId: ChainId;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  className?: string;
}

const CHAIN_ICONS: Record<ChainId, string> = {
  [ChainId.ETHEREUM]: '⟠',
  [ChainId.BSC]: '🟡',
  [ChainId.POLYGON]: '🟣',
  [ChainId.SOLANA]: '🟢'
};

export const ChainBadge: React.FC<ChainBadgeProps> = ({ 
  chainId, 
  size = 'md', 
  showIcon = true, 
  className = '' 
}) => {
  const chainName = CHAIN_NAMES[chainId];
  const chainColor = CHAIN_COLORS[chainId];
  const chainIcon = CHAIN_ICONS[chainId];

  const sizeClasses = {
    sm: 'px-2 py-1 text-xs',
    md: 'px-3 py-1 text-sm',
    lg: 'px-4 py-2 text-base'
  };

  const iconSizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base'
  };

  return (
    <span
      className={`
        inline-flex items-center gap-1 font-medium rounded-full
        ${sizeClasses[size]}
        ${className}
      `}
      style={{
        backgroundColor: `${chainColor}20`,
        color: chainColor,
        border: `1px solid ${chainColor}40`
      }}
      data-testid={`chain-badge-${chainId}`}
      title={`Posted on ${chainName}`}
    >
      {showIcon && (
        <span className={`${iconSizes[size]}`} role="img" aria-label={chainName}>
          {chainIcon}
        </span>
      )}
      <span>{chainName}</span>
    </span>
  );
};