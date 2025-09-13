import { CrossDAppIntegrationService } from '../../services/CrossDAppIntegrationService.simple';
import { DAppCategory, TokenUtility } from '../../types/crossDApp.simple';

describe('CrossDAppIntegrationService - Simple Tests', () => {
  let service: CrossDAppIntegrationService;
  let mockProvider: any;
  let mockCrossDAppContract: any;
  let mockPlatformTokenContract: any;

  beforeEach(() => {
    // Create mock provider
    mockProvider = {
      getTransactionReceipt: jest.fn(),
      getNetwork: jest.fn().mockResolvedValue({ chainId: 1 })
    };

    // Create mock contracts
    mockCrossDAppContract = {
      address: '0x1234567890123456789012345678901234567890',
      getCompatibleDApps: jest.fn(),
      getDAppInfo: jest.fn(),
      validateTokenCompatibility: jest.fn()
    };

    mockPlatformTokenContract = {
      address: '0x0987654321098765432109876543210987654321'
    };

    service = new CrossDAppIntegrationService(
      mockProvider,
      mockCrossDAppContract.address,
      mockPlatformTokenContract.address,
      [], // ABI not needed for mocked tests
      [], // ABI not needed for mocked tests
    );

    // Replace contract instances with mocks
    (service as any).crossDAppContract = mockCrossDAppContract;
    (service as any).platformTokenContract = mockPlatformTokenContract;
  });

  describe('Service Initialization', () => {
    it('should initialize service correctly', () => {
      expect(service).toBeDefined();
      expect((service as any).crossDAppContract.address).toBe('0x1234567890123456789012345678901234567890');
    });
  });

  describe('getCompatibleDApps', () => {
    it('should return empty array when no dApps registered', async () => {
      mockCrossDAppContract.getCompatibleDApps.mockResolvedValue([]);

      const result = await service.getCompatibleDApps();

      expect(result).toEqual([]);
      expect(mockCrossDAppContract.getCompatibleDApps).toHaveBeenCalled();
    });

    it('should return list of compatible dApps', async () => {
      const dappAddresses = [
        '0xdapp1234567890123456789012345678901234567890'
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

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Test DApp');
      expect(result[0].category).toBe(DAppCategory.DAO);
      expect(result[0].tokenUtilities).toContain(TokenUtility.VOTING);
    });
  });

  describe('validateTokenCompatibility', () => {
    it('should return compatibility check for valid dApp', async () => {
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
      expect(result.dappAddress).toBe(dappAddress);
    });

    it('should handle validation errors gracefully', async () => {
      const dappAddress = '0xdapp123456789012345678901234567890123456';

      mockCrossDAppContract.validateTokenCompatibility.mockRejectedValue(new Error('Network error'));

      const result = await service.validateTokenCompatibility(dappAddress);

      expect(result.isCompatible).toBe(false);
      expect(result.issues).toContain('Validation failed: Network error');
      expect(result.recommendations).toContain('Check DApp address and network connectivity');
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

  describe('Cache Management', () => {
    it('should clear cache without errors', () => {
      expect(() => service.clearCache()).not.toThrow();
    });
  });

  describe('Error Handling', () => {
    it('should handle service errors properly', async () => {
      mockCrossDAppContract.getCompatibleDApps.mockRejectedValue(new Error('Contract error'));

      await expect(service.getCompatibleDApps()).rejects.toThrow('Failed to get compatible DApps');
    });
  });
});