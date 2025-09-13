import { Request, Response } from 'express';
import { ethers } from 'ethers';
const { BigNumber } = ethers;
import { CrossDAppIntegrationService } from '../services/CrossDAppIntegrationService';
import {
  DAppRegistrationRequest,
  VoteChoice,
  NFTMintRequest,
  CrossDAppError,
  TokenUtility,
  DAppCategory
} from '../types/crossDApp';

export class CrossDAppController {
  constructor(private crossDAppService: CrossDAppIntegrationService) {}

  // DAO Voting endpoints
  async getVotingPower(req: Request, res: Response): Promise<void> {
    try {
      const { userAddress, dappAddress } = req.params;
      
      if (!userAddress || !dappAddress) {
        res.status(400).json({ error: 'Missing required parameters' });
        return;
      }

      const votingPower = await this.crossDAppService.getVotingPower(userAddress, dappAddress);
      
      res.json({
        userAddress,
        dappAddress,
        votingPower: votingPower.toString(),
        formattedVotingPower: votingPower.div(BigNumber.from(10).pow(18)).toString()
      });
    } catch (error) {
      this.handleError(res, error, 'Failed to get voting power');
    }
  }

  async castVote(req: Request, res: Response): Promise<void> {
    try {
      const { proposalId, vote, dappAddress } = req.body;
      
      if (!proposalId || vote === undefined || !dappAddress) {
        res.status(400).json({ error: 'Missing required parameters' });
        return;
      }

      if (vote < 0 || vote > 2) {
        res.status(400).json({ error: 'Invalid vote option. Must be 0 (against), 1 (for), or 2 (abstain)' });
        return;
      }

      const transactionHash = await this.crossDAppService.castVote(proposalId, vote, dappAddress);
      
      res.json({
        success: true,
        transactionHash,
        proposalId,
        vote,
        dappAddress
      });
    } catch (error) {
      this.handleError(res, error, 'Failed to cast vote');
    }
  }

  // NFT Minting endpoints
  async mintNFTWithTokens(req: Request, res: Response): Promise<void> {
    try {
      const { nftContract, tokenAmount, to, tokenURI, metadata } = req.body;
      
      if (!nftContract || !tokenAmount || !to) {
        res.status(400).json({ error: 'Missing required parameters' });
        return;
      }

      const amount = BigNumber.from(tokenAmount);
      const mintParams = { to, tokenURI, metadata };
      
      const transactionHash = await this.crossDAppService.mintWithPlatformTokens(
        nftContract,
        amount,
        mintParams
      );
      
      res.json({
        success: true,
        transactionHash,
        nftContract,
        tokenAmount: amount.toString(),
        recipient: to
      });
    } catch (error) {
      this.handleError(res, error, 'Failed to mint NFT');
    }
  }

  // Gaming Integration endpoints
  async getGameCurrency(req: Request, res: Response): Promise<void> {
    try {
      const { gameContract, userAddress } = req.params;
      
      if (!gameContract || !userAddress) {
        res.status(400).json({ error: 'Missing required parameters' });
        return;
      }

      const balance = await this.crossDAppService.getGameCurrency(gameContract, userAddress);
      
      res.json({
        gameContract,
        userAddress,
        balance: balance.toString(),
        formattedBalance: balance.div(BigNumber.from(10).pow(18)).toString()
      });
    } catch (error) {
      this.handleError(res, error, 'Failed to get game currency');
    }
  }

  async transferToGame(req: Request, res: Response): Promise<void> {
    try {
      const { gameContract, amount } = req.body;
      
      if (!gameContract || !amount) {
        res.status(400).json({ error: 'Missing required parameters' });
        return;
      }

      const tokenAmount = BigNumber.from(amount);
      const transactionHash = await this.crossDAppService.transferToGame(gameContract, tokenAmount);
      
      res.json({
        success: true,
        transactionHash,
        gameContract,
        amount: tokenAmount.toString()
      });
    } catch (error) {
      this.handleError(res, error, 'Failed to transfer to game');
    }
  }

  // Marketplace Integration endpoints
  async purchaseWithTokens(req: Request, res: Response): Promise<void> {
    try {
      const { marketplaceContract, itemId, amount } = req.body;
      
      if (!marketplaceContract || !itemId || !amount) {
        res.status(400).json({ error: 'Missing required parameters' });
        return;
      }

      const tokenAmount = BigNumber.from(amount);
      const transactionHash = await this.crossDAppService.purchaseWithPlatformTokens(
        marketplaceContract,
        itemId,
        tokenAmount
      );
      
      res.json({
        success: true,
        transactionHash,
        marketplaceContract,
        itemId,
        amount: tokenAmount.toString()
      });
    } catch (error) {
      this.handleError(res, error, 'Failed to purchase from marketplace');
    }
  }

  // DApp Management endpoints
  async registerDApp(req: Request, res: Response): Promise<void> {
    try {
      const registrationData: DAppRegistrationRequest = req.body;
      
      if (!registrationData.contractAddress || !registrationData.name || !registrationData.category) {
        res.status(400).json({ error: 'Missing required registration data' });
        return;
      }

      // Validate category and utilities
      if (!Object.values(DAppCategory).includes(registrationData.category)) {
        res.status(400).json({ error: 'Invalid DApp category' });
        return;
      }

      const invalidUtilities = registrationData.tokenUtilities.filter(
        utility => !Object.values(TokenUtility).includes(utility)
      );
      
      if (invalidUtilities.length > 0) {
        res.status(400).json({ 
          error: 'Invalid token utilities', 
          invalidUtilities 
        });
        return;
      }

      const dappInfo = {
        ...registrationData,
        isActive: true,
        registrationTime: new Date(),
        registrant: req.body.registrant || 'unknown'
      };

      await this.crossDAppService.registerDApp(dappInfo);
      
      res.json({
        success: true,
        message: 'DApp registered successfully',
        dappInfo
      });
    } catch (error) {
      this.handleError(res, error, 'Failed to register DApp');
    }
  }

  async getCompatibleDApps(req: Request, res: Response): Promise<void> {
    try {
      const dapps = await this.crossDAppService.getCompatibleDApps();
      
      res.json({
        success: true,
        count: dapps.length,
        dapps: dapps.map(dapp => ({
          ...dapp,
          registrationTime: dapp.registrationTime.toISOString()
        }))
      });
    } catch (error) {
      this.handleError(res, error, 'Failed to get compatible DApps');
    }
  }

  async validateCompatibility(req: Request, res: Response): Promise<void> {
    try {
      const { dappAddress } = req.params;
      
      if (!dappAddress) {
        res.status(400).json({ error: 'DApp address is required' });
        return;
      }

      const compatibility = await this.crossDAppService.validateTokenCompatibility(dappAddress);
      
      res.json({
        success: true,
        compatibility: {
          ...compatibility,
          lastValidated: compatibility.lastValidated.toISOString()
        }
      });
    } catch (error) {
      this.handleError(res, error, 'Failed to validate compatibility');
    }
  }

  // Transaction tracking endpoints
  async getTransactionHistory(req: Request, res: Response): Promise<void> {
    try {
      const { userAddress } = req.params;
      const { limit = 50, offset = 0 } = req.query;
      
      if (!userAddress) {
        res.status(400).json({ error: 'User address is required' });
        return;
      }

      const transactions = await this.crossDAppService.getTransactionHistory(userAddress);
      
      // Apply pagination
      const startIndex = parseInt(offset as string);
      const endIndex = startIndex + parseInt(limit as string);
      const paginatedTransactions = transactions.slice(startIndex, endIndex);
      
      res.json({
        success: true,
        userAddress,
        total: transactions.length,
        limit: parseInt(limit as string),
        offset: startIndex,
        transactions: paginatedTransactions.map(tx => ({
          ...tx,
          amount: tx.amount.toString(),
          timestamp: tx.timestamp.toISOString()
        }))
      });
    } catch (error) {
      this.handleError(res, error, 'Failed to get transaction history');
    }
  }

  async getTransactionStatus(req: Request, res: Response): Promise<void> {
    try {
      const { transactionHash } = req.params;
      
      if (!transactionHash) {
        res.status(400).json({ error: 'Transaction hash is required' });
        return;
      }

      const status = await this.crossDAppService.getTransactionStatus(transactionHash);
      
      res.json({
        success: true,
        transactionHash,
        status
      });
    } catch (error) {
      this.handleError(res, error, 'Failed to get transaction status');
    }
  }

  // Health check endpoint
  async healthCheck(req: Request, res: Response): Promise<void> {
    try {
      const dapps = await this.crossDAppService.getCompatibleDApps();
      
      res.json({
        success: true,
        timestamp: new Date().toISOString(),
        service: 'CrossDAppIntegration',
        status: 'healthy',
        registeredDApps: dapps.length,
        supportedUtilities: Object.values(TokenUtility),
        supportedCategories: Object.values(DAppCategory)
      });
    } catch (error) {
      res.status(503).json({
        success: false,
        timestamp: new Date().toISOString(),
        service: 'CrossDAppIntegration',
        status: 'unhealthy',
        error: error.message
      });
    }
  }

  private handleError(res: Response, error: any, defaultMessage: string): void {
    console.error(`CrossDApp Controller Error: ${defaultMessage}`, error);
    
    if (error instanceof CrossDAppError) {
      res.status(400).json({
        success: false,
        error: error.message,
        code: error.code,
        details: error.details
      });
    } else {
      res.status(500).json({
        success: false,
        error: defaultMessage,
        message: error.message
      });
    }
  }
}