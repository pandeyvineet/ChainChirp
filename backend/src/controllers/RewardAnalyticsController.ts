import { Controller, Get, Post, Query, Param, Body, Res, HttpException, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { RewardAnalyticsService, RewardType } from '../services/RewardAnalyticsService';

@Controller('api/rewards/analytics')
export class RewardAnalyticsController {
  constructor(private rewardAnalyticsService: RewardAnalyticsService) {}

  @Get(':userAddress')
  async getRewardAnalytics(@Param('userAddress') userAddress: string) {
    try {
      const analytics = await this.rewardAnalyticsService.getRewardAnalytics(userAddress);
      return {
        success: true,
        data: {
          ...analytics,
          totalEarned: analytics.totalEarned.toString(),
          engagementRewards: analytics.engagementRewards.toString(),
          stakingRewards: analytics.stakingRewards.toString(),
          creatorRewards: analytics.creatorRewards.toString(),
          curatorRewards: analytics.curatorRewards.toString(),
          projectedMonthlyEarnings: analytics.projectedMonthlyEarnings.toString(),
          rewardSources: analytics.rewardSources.map(source => ({
            ...source,
            amount: source.amount.toString(),
            averageAmount: source.averageAmount.toString()
          })),
          performanceMetrics: {
            ...analytics.performanceMetrics,
            dailyAverageRewards: analytics.performanceMetrics.dailyAverageRewards.toString()
          },
          taxReportData: {
            ...analytics.taxReportData,
            totalIncome: analytics.taxReportData.totalIncome.toString(),
            deductibleExpenses: analytics.taxReportData.deductibleExpenses.toString(),
            capitalGains: analytics.taxReportData.capitalGains.toString(),
            rewardsByMonth: analytics.taxReportData.rewardsByMonth.map(month => ({
              ...month,
              totalRewards: month.totalRewards.toString(),
              averageTokenPrice: month.averageTokenPrice.toString(),
              fiatValue: month.fiatValue.toString(),
              rewardTypes: Object.fromEntries(
                Object.entries(month.rewardTypes).map(([type, amount]) => [type, amount.toString()])
              )
            }))
          }
        }
      };
    } catch (error) {
      throw new HttpException(
        `Failed to get reward analytics: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get(':userAddress/transactions')
  async getRewardTransactions(
    @Param('userAddress') userAddress: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('rewardType') rewardType?: RewardType,
    @Query('chainId') chainId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string
  ) {
    try {
      const options = {
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        rewardType,
        chainId: chainId ? parseInt(chainId) : undefined,
        limit: limit ? parseInt(limit) : undefined,
        offset: offset ? parseInt(offset) : undefined
      };

      const transactions = await this.rewardAnalyticsService.getRewardTransactionHistory(
        userAddress,
        options
      );

      return {
        success: true,
        data: transactions.map(tx => ({
          ...tx,
          amount: tx.amount.toString(),
          gasUsed: tx.gasUsed?.toString(),
          gasPrice: tx.gasPrice?.toString(),
          blockchainLink: this.getBlockchainExplorerLink(tx.transactionHash, tx.chainId)
        })),
        pagination: {
          limit: options.limit || 100,
          offset: options.offset || 0,
          hasMore: transactions.length === (options.limit || 100)
        }
      };
    } catch (error) {
      throw new HttpException(
        `Failed to get reward transactions: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Post(':userAddress/verify-transaction')
  async verifyRewardTransaction(
    @Param('userAddress') userAddress: string,
    @Body() body: { transactionHash: string; chainId: number }
  ) {
    try {
      const verification = await this.rewardAnalyticsService.verifyRewardTransaction(
        body.transactionHash,
        body.chainId
      );

      return {
        success: true,
        data: verification
      };
    } catch (error) {
      throw new HttpException(
        `Failed to verify transaction: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get(':userAddress/projections')
  async getRewardProjections(@Param('userAddress') userAddress: string) {
    try {
      const projections = await this.rewardAnalyticsService.calculateProjectedEarnings(userAddress);

      return {
        success: true,
        data: {
          daily: projections.daily.toString(),
          weekly: projections.weekly.toString(),
          monthly: projections.monthly.toString(),
          yearly: projections.yearly.toString()
        }
      };
    } catch (error) {
      throw new HttpException(
        `Failed to get reward projections: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get(':userAddress/performance')
  async getPerformanceMetrics(@Param('userAddress') userAddress: string) {
    try {
      const metrics = await this.rewardAnalyticsService.calculatePerformanceMetrics(userAddress);

      return {
        success: true,
        data: {
          ...metrics,
          dailyAverageRewards: metrics.dailyAverageRewards.toString()
        }
      };
    } catch (error) {
      throw new HttpException(
        `Failed to get performance metrics: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get(':userAddress/tax-report')
  async getTaxReportData(
    @Param('userAddress') userAddress: string,
    @Query('year') year?: string
  ) {
    try {
      const reportYear = year ? parseInt(year) : undefined;
      const taxData = await this.rewardAnalyticsService.generateTaxReportData(
        userAddress,
        reportYear
      );

      return {
        success: true,
        data: {
          ...taxData,
          totalIncome: taxData.totalIncome.toString(),
          deductibleExpenses: taxData.deductibleExpenses.toString(),
          capitalGains: taxData.capitalGains.toString(),
          rewardsByMonth: taxData.rewardsByMonth.map(month => ({
            ...month,
            totalRewards: month.totalRewards.toString(),
            averageTokenPrice: month.averageTokenPrice.toString(),
            fiatValue: month.fiatValue.toString(),
            rewardTypes: Object.fromEntries(
              Object.entries(month.rewardTypes).map(([type, amount]) => [type, amount.toString()])
            )
          }))
        }
      };
    } catch (error) {
      throw new HttpException(
        `Failed to generate tax report: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get(':userAddress/export')
  async exportRewardData(
    @Param('userAddress') userAddress: string,
    @Query('format') format: 'json' | 'csv' = 'json',
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('includeVerification') includeVerification?: string,
    @Res() res?: Response
  ) {
    try {
      const options = {
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        includeVerification: includeVerification === 'true'
      };

      const exportData = await this.rewardAnalyticsService.exportRewardData(
        userAddress,
        format,
        options
      );

      if (res) {
        const filename = `rewards_${userAddress}_${new Date().toISOString().split('T')[0]}.${format}`;
        const contentType = format === 'json' ? 'application/json' : 'text/csv';
        
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(exportData);
      } else {
        return {
          success: true,
          data: exportData,
          filename: `rewards_${userAddress}_${new Date().toISOString().split('T')[0]}.${format}`
        };
      }
    } catch (error) {
      throw new HttpException(
        `Failed to export reward data: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  private getBlockchainExplorerLink(transactionHash: string, chainId: number): string {
    const explorers: Record<number, string> = {
      1: 'https://etherscan.io/tx/',
      137: 'https://polygonscan.com/tx/',
      56: 'https://bscscan.com/tx/'
    };

    const baseUrl = explorers[chainId] || 'https://etherscan.io/tx/';
    return `${baseUrl}${transactionHash}`;
  }
}