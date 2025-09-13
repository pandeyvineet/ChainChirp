import { ChainId, PostType } from '../types/content';

describe('Simple Content Aggregation Tests', () => {
  it('should have correct enum values', () => {
    expect(ChainId.ETHEREUM).toBe(1);
    expect(ChainId.BSC).toBe(56);
    expect(ChainId.POLYGON).toBe(137);
    expect(ChainId.SOLANA).toBe(101);
  });

  it('should have correct post types', () => {
    expect(PostType.TEXT).toBe('TEXT');
    expect(PostType.IMAGE).toBe('IMAGE');
    expect(PostType.VIDEO).toBe('VIDEO');
    expect(PostType.AUDIO).toBe('AUDIO');
  });

  it('should import services without errors', async () => {
    const { ContentAggregator } = await import('../services/ContentAggregator');
    const { CacheService } = await import('../services/CacheService');
    
    expect(ContentAggregator).toBeDefined();
    expect(CacheService).toBeDefined();
  });
});