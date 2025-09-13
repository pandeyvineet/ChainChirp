import { EthereumParser } from '../../../services/parsers/EthereumParser';
import { ChainId, PostType } from '../../../types/content';
import { Logger } from 'winston';
import { ethers } from 'ethers';

// Mock ethers
jest.mock('ethers');

describe('EthereumParser', () => {
  let ethereumParser: EthereumParser;
  let mockLogger: jest.Mocked<Logger>;
  let mockProvider: jest.Mocked<ethers.Provider>;
  let mockContract: jest.Mocked<ethers.Contract>;

  beforeEach(() => {
    // Setup mock logger
    mockLogger = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      debug: jest.fn()
    } as any;

    // Setup mock provider
    mockProvider = {
      getBlockNumber: jest.fn()
    } as any;

    // Setup mock contract
    mockContract = {
      filters: {
        PostCreated: jest.fn(),
        PostEngagement: jest.fn()
      },
      queryFilter: jest.fn()
    } as any;

    // Mock ethers constructors
    (ethers.JsonRpcProvider as jest.MockedClass<typeof ethers.JsonRpcProvider>)
      .mockImplementation(() => mockProvider);
    (ethers.Contract as jest.MockedClass<typeof ethers.Contract>)
      .mockImplementation(() => mockContract);

    const config = {
      rpcUrl: 'https://eth-mainnet.alchemyapi.io/v2/test',
      contractAddress: '0x1234567890123456789012345678901234567890'
    };

    ethereumParser = new EthereumParser(config, mockLogger);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('initialization', () => {
    it('should initialize with correct configuration', async () => {
      const config = {
        rpcUrl: 'https://eth-mainnet.alchemyapi.io/v2/test',
        contractAddress: '0x1234567890123456789012345678901234567890'
      };

      await ethereumParser.initialize(config);

      expect(ethers.JsonRpcProvider).toHaveBeenCalledWith(config.rpcUrl);
      expect(ethers.Contract).toHaveBeenCalledWith(
        config.contractAddress,
        expect.any(Array),
        mockProvider
      );
      expect(mockLogger.info).toHaveBeenCalledWith('Initialized parser for chain 1');
    });

    it('should handle initialization errors', async () => {
      const config = {
        rpcUrl: 'invalid-url',
        contractAddress: '0x1234567890123456789012345678901234567890'
      };

      (ethers.JsonRpcProvider as jest.MockedClass<typeof ethers.JsonRpcProvider>)
        .mockImplementation(() => {
          throw new Error('Invalid RPC URL');
        });

      await expect(ethereumParser.initialize(config)).rejects.toThrow('Invalid RPC URL');
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error initializing parser for chain 1:',
        expect.any(Error)
      );
    });
  });

  describe('parsePostEvent', () => {
    it('should parse valid post event', async () => {
      const mockEvent = {
        args: {
          postId: ethers.getBigInt(1),
          author: '0xuser1',
          contentHash: 'QmTestHash',
          postType: 0, // TEXT
          timestamp: ethers.getBigInt(1640995200) // 2022-01-01
        },
        address: '0x1234567890123456789012345678901234567890',
        blockNumber: 18000001,
        transactionHash: '0xhash1'
      };

      const result = await ethereumParser.parsePostEvent(mockEvent);

      expect(result).toEqual({
        id: '1',
        chainId: ChainId.ETHEREUM,
        contractAddress: '0x1234567890123456789012345678901234567890',
        tokenId: '1',
        author: '0xuser1',
        contentHash: 'QmTestHash',
        postType: PostType.TEXT,
        timestamp: 1640995200,
        blockNumber: 18000001,
        transactionHash: '0xhash1',
        engagementScore: 0
      });
    });

    it('should handle different post types', async () => {
      const testCases = [
        { typeValue: 0, expected: PostType.TEXT },
        { typeValue: 1, expected: PostType.IMAGE },
        { typeValue: 2, expected: PostType.VIDEO },
        { typeValue: 3, expected: PostType.AUDIO },
        { typeValue: 99, expected: PostType.TEXT } // Default case
      ];

      for (const testCase of testCases) {
        const mockEvent = {
          args: {
            postId: ethers.getBigInt(1),
            author: '0xuser1',
            contentHash: 'QmTestHash',
            postType: testCase.typeValue,
            timestamp: ethers.getBigInt(1640995200)
          },
          address: '0x1234567890123456789012345678901234567890',
          blockNumber: 18000001,
          transactionHash: '0xhash1'
        };

        const result = await ethereumParser.parsePostEvent(mockEvent);
        expect(result?.postType).toBe(testCase.expected);
      }
    });

    it('should return null for invalid event', async () => {
      const result = await ethereumParser.parsePostEvent(null);
      expect(result).toBeNull();
    });

    it('should return null for event without args', async () => {
      const mockEvent = {
        address: '0x1234567890123456789012345678901234567890',
        blockNumber: 18000001,
        transactionHash: '0xhash1'
      };

      const result = await ethereumParser.parsePostEvent(mockEvent);
      expect(result).toBeNull();
    });

    it('should handle parsing errors gracefully', async () => {
      const mockEvent = {
        args: {
          postId: 'invalid', // This should cause an error
          author: '0xuser1',
          contentHash: 'QmTestHash',
          postType: 0,
          timestamp: ethers.getBigInt(1640995200)
        },
        address: '0x1234567890123456789012345678901234567890',
        blockNumber: 18000001,
        transactionHash: '0xhash1'
      };

      const result = await ethereumParser.parsePostEvent(mockEvent);
      expect(result).toBeNull();
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error parsing Ethereum post event:',
        expect.any(Error)
      );
    });
  });

  describe('parseEngagementEvent', () => {
    it('should parse valid engagement event', async () => {
      const mockEvent = {
        args: {
          postId: ethers.getBigInt(1),
          user: '0xuser2',
          engagementType: 0, // LIKE
          timestamp: ethers.getBigInt(1640995200)
        },
        blockNumber: 18000002,
        transactionHash: '0xhash2'
      };

      const result = await ethereumParser.parseEngagementEvent(mockEvent);

      expect(result).toEqual({
        chainId: ChainId.ETHEREUM,
        eventType: 'ENGAGEMENT',
        blockNumber: 18000002,
        transactionHash: '0xhash2',
        data: {
          postId: '1',
          user: '0xuser2',
          engagementType: 0,
          timestamp: 1640995200
        }
      });
    });

    it('should return null for invalid engagement event', async () => {
      const result = await ethereumParser.parseEngagementEvent(null);
      expect(result).toBeNull();
    });

    it('should handle engagement parsing errors gracefully', async () => {
      const mockEvent = {
        args: {
          postId: 'invalid',
          user: '0xuser2',
          engagementType: 0,
          timestamp: ethers.getBigInt(1640995200)
        },
        blockNumber: 18000002,
        transactionHash: '0xhash2'
      };

      const result = await ethereumParser.parseEngagementEvent(mockEvent);
      expect(result).toBeNull();
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error parsing Ethereum engagement event:',
        expect.any(Error)
      );
    });
  });

  describe('getPostsFromBlockRange', () => {
    it('should get posts from block range', async () => {
      const mockEvents = [
        {
          args: {
            postId: ethers.getBigInt(1),
            author: '0xuser1',
            contentHash: 'QmTestHash1',
            postType: 0,
            timestamp: ethers.getBigInt(1640995200)
          },
          address: '0x1234567890123456789012345678901234567890',
          blockNumber: 18000001,
          transactionHash: '0xhash1'
        },
        {
          args: {
            postId: ethers.getBigInt(2),
            author: '0xuser2',
            contentHash: 'QmTestHash2',
            postType: 1,
            timestamp: ethers.getBigInt(1640995300)
          },
          address: '0x1234567890123456789012345678901234567890',
          blockNumber: 18000002,
          transactionHash: '0xhash2'
        }
      ];

      const mockFilter = {};
      mockContract.filters.PostCreated.mockReturnValue(mockFilter);
      mockContract.queryFilter.mockResolvedValue(mockEvents);

      const result = await ethereumParser.getPostsFromBlockRange(18000000, 18000010);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('1');
      expect(result[1].id).toBe('2');
      expect(mockContract.filters.PostCreated).toHaveBeenCalled();
      expect(mockContract.queryFilter).toHaveBeenCalledWith(mockFilter, 18000000, 18000010);
    });

    it('should handle empty results', async () => {
      const mockFilter = {};
      mockContract.filters.PostCreated.mockReturnValue(mockFilter);
      mockContract.queryFilter.mockResolvedValue([]);

      const result = await ethereumParser.getPostsFromBlockRange(18000000, 18000010);

      expect(result).toHaveLength(0);
    });

    it('should handle query errors', async () => {
      const mockFilter = {};
      mockContract.filters.PostCreated.mockReturnValue(mockFilter);
      mockContract.queryFilter.mockRejectedValue(new Error('Query failed'));

      await expect(
        ethereumParser.getPostsFromBlockRange(18000000, 18000010)
      ).rejects.toThrow('Query failed');

      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error getting Ethereum posts from blocks 18000000-18000010:',
        expect.any(Error)
      );
    });

    it('should skip invalid events', async () => {
      const mockEvents = [
        {
          args: {
            postId: ethers.getBigInt(1),
            author: '0xuser1',
            contentHash: 'QmTestHash1',
            postType: 0,
            timestamp: ethers.getBigInt(1640995200)
          },
          address: '0x1234567890123456789012345678901234567890',
          blockNumber: 18000001,
          transactionHash: '0xhash1'
        },
        {
          // Invalid event - missing args
          address: '0x1234567890123456789012345678901234567890',
          blockNumber: 18000002,
          transactionHash: '0xhash2'
        }
      ];

      const mockFilter = {};
      mockContract.filters.PostCreated.mockReturnValue(mockFilter);
      mockContract.queryFilter.mockResolvedValue(mockEvents);

      const result = await ethereumParser.getPostsFromBlockRange(18000000, 18000010);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('1');
    });
  });

  describe('getLatestBlockNumber', () => {
    it('should get latest block number', async () => {
      mockProvider.getBlockNumber.mockResolvedValue(18000100);

      const result = await ethereumParser.getLatestBlockNumber();

      expect(result).toBe(18000100);
      expect(mockProvider.getBlockNumber).toHaveBeenCalled();
    });

    it('should handle provider errors', async () => {
      mockProvider.getBlockNumber.mockRejectedValue(new Error('Provider error'));

      await expect(ethereumParser.getLatestBlockNumber()).rejects.toThrow('Provider error');
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error getting latest block number for chain 1:',
        expect.any(Error)
      );
    });
  });

  describe('canHandle', () => {
    it('should return true for Ethereum chain', () => {
      expect(ethereumParser.canHandle(ChainId.ETHEREUM)).toBe(true);
    });

    it('should return false for other chains', () => {
      expect(ethereumParser.canHandle(ChainId.BSC)).toBe(false);
      expect(ethereumParser.canHandle(ChainId.POLYGON)).toBe(false);
      expect(ethereumParser.canHandle(ChainId.SOLANA)).toBe(false);
    });
  });

  describe('cleanup', () => {
    it('should cleanup successfully', async () => {
      await ethereumParser.cleanup();

      expect(mockLogger.info).toHaveBeenCalledWith('Cleaned up parser for chain 1');
    });
  });
});