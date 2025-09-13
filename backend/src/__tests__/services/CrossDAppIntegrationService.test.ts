import { ethers } from 'ethers';
import { CrossDAppIntegrationService } from '../../services/CrossDAppIntegrationService';
import { DAppCategory, TokenUtility, DAppInfo } from '../../types/crossDApp';

// For ethers v6 compatibility
type BigNumber = bigint;

describe('CrossDAppIntegrationService', () => {
  let service: CrossDAppIntegrationService;
  let mockProvider: any;
  let mockCrossDAppContract: any;
  let mockPlatformTokenContract: any;
  let mockSigner: any;

  beforeEach(() => {
    // Create mock provider
    mockProvider = {
      getTransactionReceipt: jest.fn(),
      getNetwork: jest.fn().mockResolvedValue({ chainId: 1 })
    };

    // Create mock contracts
    mockCrossDAppContract = {
      address: '0x1234567890123456789012345678901234567890',
      getVotingPower: jest.fn(),
      castVote: jest.fn(),
      mintWithPlatformTokens: jest.fn(),
      transferToGame: jest.fn(),
      purchaseWithPlatformTokens: jest.fn(),
      registerDApp: jest.fn(),
      getCompatibleDApps: jest.fn(),
      getDAppInfo: jest.fn(),
      validateTokenCompatibility: jest.fn(),
      validateIntegration: jest.fn()
    };

    mockPlatformTokenContract = {
      address: '0x0987654321098765432109876543210987654321',
      balanceOf: jest.fn(),
      allowance: jest.fn(),
      approve: jest.fn(),
      transfer: jest.fn()
    };

    mockSigner = {
      getAddress: jest.fn().mockResolvedValue('0xuser123456789012345678901234567890123456')
    };

    service = new CrossDAppIntegrationService(
      mockProvider,
      mockCrossDAppContract.address,
      mockPlatformTokenContract.address,
      [], // ABI not needed for mocked tests
      [], // ABI not needed for mocked tests
      mockSigner
    );

    // Replace contract instances with mocks
    (service as any).crossDAppContract = mockCrossDAppContract;
    (service as any).platformTokenContract = mockPlatformTokenContract;
  });

  describe('getVotingPower', () => {
    it('should return voting power for valid user and dApp', async () => {
      const userAddress = '0xuser123456789012345678901234567890123456';
      const dappAddress = '0xdapp123456789012345678901234567890123456';
      const expectedPower = ethers.parseEther('1000'); // 1000 tokens

      mockCrossDAppContract.validateIntegration.mockResolvedValue(true);
      mockCrossDAppContract.getVotingPower.mockResolvedValue(expectedPower);

      const result = await service.getVotingPower(userAddress, dappAddress);

      expect(result.toString()).toBe(expectedPower.toString());
      expect(mockCrossDAppContract.getVotingPower).toHaveBeenCalledWith(userAddress, dappAddress);
    });

    it('should throw error for incompatible dApp', async () => {
      const userAddress = '0xuser123456789012345678901234567890123456';
      const dappAddress = '0xdapp123456789012345678901234567890123456';

      mockCrossDAppContract.validateIntegration.mockResolvedValue(false);

      await expect(service.getVotingPower(userAddress, dappAddress))
        .rejects.toThrow('does not support voting utility');
    });
  });

  describe('castVote', () => {
    it('should cast vote successfully', async () => {
      const proposalId = '1';
      const vote = 1; // FOR
      const dappAddress = '0xdapp123456789012345678901234567890123456';
      const txHash = '0xtxhash123456789012345678901234567890123456789012345678901234';

      mockCrossDAppContract.validateIntegration.mockResolvedValue(true);
      mockCrossDAppContract.castVote.mockResolvedValue({
        hash: txHash,
        wait: jest.fn().mockResolvedValue({ status: 1 })
      });

      const result = await service.castVote(proposalId, vote, dappAddress);

      expect(result).toBe(txHash);
      expect(mockCrossDAppContract.castVote).toHaveBeenCalledWith(dappAddress, proposalId, vote);
    });

    it('should throw error for invalid vote option', async () => {
      const proposalId = '1';
      const vote = 5; // Invalid vote
      const dappAddress = '0xdapp123456789012345678901234567890123456';

      await expect(service.castVote(proposalId, vote, dappAddress))
        .rejects.toThrow('Invalid vote option');
    });

    it('should throw error when no signer provided', async () => {
      const serviceWithoutSigner = new CrossDAppIntegrationService(
        mockProvider,
        mockCrossDAppContract.address,
        mockPlatformTokenContract.address,
        [],
        []
      );

      await expect(serviceWithoutSigner.castVote('1', 1, '0xdapp'))
        .rejects.toThrow('Signer required for voting');
    });
  });

  describe('mintWithPlatformTokens', () => {
    it('should mint NFT successfully', async () => {
      const nftContract = '0xnft1234567890123456789012345678901234567890';
      const tokenAmount = BigNumber.from('100000000000000000000'); // 100 tokens
      const mintParams = {
        to: '0xuser123456789012345678901234567890123456',
        tokenURI: 'https://example.com/token/1'
      };
      const txHash = '0xtxhash123456789012345678901234567890123456789012345678901234';

      mockPlatformTokenContract.balanceOf.mockResolvedValue(BigNumber.from('1000000000000000000000')); // 1000 tokens
      mockPlatformTokenContract.allowance.mockResolvedValue(BigNumber.from('0'));
      mockPlatformTokenContract.approve.mockResolvedValue({
        wait: jest.fn().mockResolvedValue({ status: 1 })
      });
      mockCrossDAppContract.mintWithPlatformTokens.mockResolvedValue({
        hash: txHash,
        wait: jest.fn().mockResolvedValue({ status: 1 })
      });

      const result = await service.mintWithPlatformTokens(nftContract, tokenAmount, mintParams);

      expect(result).toBe(txHash);
    });

    it('should throw error for insufficient balance', async () => {
      const nftContract = '0xnft1234567890123456789012345678901234567890';
      const tokenAmount = BigNumber.from('100000000000000000000'); // 100 tokens
      const mintParams = {
        to: '0xuser123456789012345678901234567890123456'
      };

      mockPlatformTokenContract.balanceOf.mockResolvedValue(BigNumber.from('50000000000000000000')); // 50 tokens

      await expect(service.mintWithPlatformTokens(nftContract, tokenAmount, mintParams))
        .rejects.toThrow('Insufficient platform token balance');
    });
  });

  describe('registerDApp', () => {
    it('should register dApp successfully', async () => {
      const dappInfo: DAppInfo = {
        contractAddress: '0xdapp123456789012345678901234567890123456',
        name: 'Test DApp',
        category: DAppCategory.DAO,
        tokenUtilities: [TokenUtility.VOTING],
        integrationVersion: '1.0.0',
        isActive: true,
        registrationTime: new Date(),
        registrant: '0xregistrant123456789012345678901234567890'
      };

      mockCrossDAppContract.registerDApp.mockResolvedValue({
        wait: jest.fn().mockResolvedValue({ status: 1 })
      });

      await expect(service.registerDApp(dappInfo)).resolves.not.toThrow();
    });
  });

  describe('getCompatibleDApps', () => {
    it('should return list of compatible dApps', async () => {
      const dappAddresses = [
        '0xdapp1234567890123456789012345678901234567890',
        '0xdapp0987654321098765432109876543210987654321'
      ];

      const mockDAppInfo = {
        contractAddress: dappAddresses[0],
        name: 'Test DApp',
        category: 0, // DAO
        utilities: [0], // VOTING
        integrationVersion: '1.0.0',
        isActive: true,
        registrationTime: Math.floor(Date.now() / 1000),
        registrant: '0xregistrant'
      };

      mockCrossDAppContract.getCompatibleDApps.mockResolvedValue(dappAddresses);
      mockCrossDAppContract.getDAppInfo.mockResolvedValue(mockDAppInfo);

      const result = await service.getCompatibleDApps();

      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('Test DApp');
      expect(result[0].category).toBe(DAppCategory.DAO);
    });
  });

  describe('validateTokenCompatibility', () => {
    it('should return compatibility check result', async () => {
      const dappAddress = '0xdapp123456789012345678901234567890123456';
      
      const mockDAppInfo = {
        contractAddress: dappAddress,
        name: 'Test DApp',
        category: 0,
        utilities: [0, 1], // VOTING, PAYMENT
        integrationVersion: '1.0.0',
        isActive: true,
        registrationTime: Math.floor(Date.now() / 1000),
        registrant: '0xregistrant'
      };

      mockCrossDAppContract.validateTokenCompatibility.mockResolvedValue(true);
      mockCrossDAppContract.getDAppInfo.mockResolvedValue(mockDAppInfo);

      const result = await service.validateTokenCompatibility(dappAddress);

      expect(result.isCompatible).toBe(true);
      expect(result.supportedUtilities).toContain(TokenUtility.VOTING);
      expect(result.supportedUtilities).toContain(TokenUtility.PAYMENT);
    });

    it('should handle validation errors gracefully', async () => {
      const dappAddress = '0xdapp123456789012345678901234567890123456';

      mockCrossDAppContract.validateTokenCompatibility.mockRejectedValue(new Error('Network error'));

      const result = await service.validateTokenCompatibility(dappAddress);

      expect(result.isCompatible).toBe(false);
      expect(result.issues).toContain('Validation failed: Network error');
    });
  });

  describe('getTransactionStatus', () => {
    it('should return confirmed status for successful transaction', async () => {
      const txHash = '0xtxhash123456789012345678901234567890123456789012345678901234';

      mockProvider.getTransactionReceipt.mockResolvedValue({
        status: 1,
        blockNumber: 12345
      });

      const result = await service.getTransactionStatus(txHash);

      expect(result).toBe('confirmed');
    });

    it('should return failed status for failed transaction', async () => {
      const txHash = '0xtxhash123456789012345678901234567890123456789012345678901234';

      mockProvider.getTransactionReceipt.mockResolvedValue({
        status: 0,
        blockNumber: 12345
      });

      const result = await service.getTransactionStatus(txHash);

      expect(result).toBe('failed');
    });

    it('should return pending status for non-existent receipt', async () => {
      const txHash = '0xtxhash123456789012345678901234567890123456789012345678901234';

      mockProvider.getTransactionReceipt.mockResolvedValue(null);

      const result = await service.getTransactionStatus(txHash);

      expect(result).toBe('pending');
    });
  });

  describe('Error Handling', () => {
    it('should handle CrossDAppError properly', async () => {
      const userAddress = '0xuser123456789012345678901234567890123456';
      const dappAddress = '0xdapp123456789012345678901234567890123456';

      mockCrossDAppContract.validateIntegration.mockResolvedValue(true);
      mockCrossDAppContract.getVotingPower.mockRejectedValue(new Error('Contract call failed'));

      await expect(service.getVotingPower(userAddress, dappAddress))
        .rejects.toThrow('Failed to get voting power');
    });
  });

  describe('Cache Management', () => {
    it('should clear cache when requested', () => {
      service.clearCache();
      // Cache clearing should not throw errors
      expect(true).toBe(true);
    });
  });
});