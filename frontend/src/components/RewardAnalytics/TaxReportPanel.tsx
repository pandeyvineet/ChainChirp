import React, { useState } from 'react';
import { TaxReportData, RewardType } from '../../types/rewardAnalytics';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { Button } from '../UI/Button';

interface TaxReportPanelProps {
  taxData: TaxReportData | null;
  onGenerateReport: (year: number) => Promise<void>;
  onExportReport?: (year: number, format: 'pdf' | 'csv') => void;
  loading: boolean;
  className?: string;
}

export const TaxReportPanel: React.FC<TaxReportPanelProps> = ({
  taxData,
  onGenerateReport,
  onExportReport,
  loading,
  className = ''
}) => {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [showDetails, setShowDetails] = useState(false);

  const handleGenerateReport = async () => {
    try {
      await onGenerateReport(selectedYear);
    } catch (error) {
      console.error('Failed to generate tax report:', error);
    }
  };

  const handleExportReport = (format: 'pdf' | 'csv') => {
    if (onExportReport) {
      onExportReport(selectedYear, format);
    }
  };

  const formatCurrency = (amount: string) => {
    const value = parseFloat(amount) / Math.pow(10, 18);
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(value);
  };

  const formatTokenAmount = (amount: string) => {
    const value = parseFloat(amount) / Math.pow(10, 18);
    return value.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6
    });
  };

  const getRewardTypeColor = (rewardType: RewardType) => {
    const colors = {
      [RewardType.ENGAGEMENT]: 'bg-blue-100 text-blue-800',
      [RewardType.STAKING]: 'bg-green-100 text-green-800',
      [RewardType.CREATOR]: 'bg-purple-100 text-purple-800',
      [RewardType.CURATOR]: 'bg-yellow-100 text-yellow-800',
      [RewardType.REFERRAL]: 'bg-red-100 text-red-800',
      [RewardType.GOVERNANCE]: 'bg-indigo-100 text-indigo-800'
    };
    return colors[rewardType] || 'bg-gray-100 text-gray-800';
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  const calculateTotalTaxableIncome = () => {
    if (!taxData) return '0';
    const totalIncome = parseFloat(taxData.totalIncome) / Math.pow(10, 18);
    const deductibleExpenses = parseFloat(taxData.deductibleExpenses) / Math.pow(10, 18);
    return (totalIncome - deductibleExpenses).toString();
  };

  return (
    <div className={className}>
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-gray-900">Tax Report</h3>
          {taxData && (
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                onClick={() => handleExportReport('csv')}
                className="flex items-center space-x-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Export CSV</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => handleExportReport('pdf')}
                className="flex items-center space-x-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                <span>Export PDF</span>
              </Button>
            </div>
          )}
        </div>
        
        <div className="flex items-center space-x-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tax Year
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {years.map(year => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </div>
          
          <div className="flex items-end">
            <Button
              variant="primary"
              onClick={handleGenerateReport}
              disabled={loading}
              className="flex items-center space-x-2"
            >
              {loading && <LoadingSpinner size="sm" />}
              <span>Generate Report</span>
            </Button>
          </div>
        </div>
      </div>

      {taxData && (
        <div className="space-y-6">
          {/* Tax Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h4 className="text-sm font-medium text-gray-500 mb-2">Total Income</h4>
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(taxData.totalIncome)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {formatTokenAmount(taxData.totalIncome)} tokens
              </p>
            </div>
            
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h4 className="text-sm font-medium text-gray-500 mb-2">Deductible Expenses</h4>
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(taxData.deductibleExpenses)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Gas fees, transaction costs
              </p>
            </div>
            
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h4 className="text-sm font-medium text-gray-500 mb-2">Capital Gains</h4>
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(taxData.capitalGains)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                From token sales
              </p>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
              <h4 className="text-sm font-medium text-blue-700 mb-2">Net Taxable Income</h4>
              <p className="text-2xl font-bold text-blue-900">
                {formatCurrency(calculateTotalTaxableIncome())}
              </p>
              <p className="text-xs text-blue-600 mt-1">
                Income - Expenses
              </p>
            </div>
          </div>

          {/* Monthly Breakdown */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-medium text-gray-900">Monthly Breakdown</h4>
              <Button
                variant="ghost"
                onClick={() => setShowDetails(!showDetails)}
                className="flex items-center space-x-2"
              >
                <span>{showDetails ? 'Hide' : 'Show'} Details</span>
                <svg 
                  className={`w-4 h-4 transform transition-transform ${showDetails ? 'rotate-180' : ''}`}
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </Button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Month
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Token Rewards
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Avg Token Price
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Fiat Value
                    </th>
                    {showDetails && (
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Reward Types
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {taxData.rewardsByMonth.map((monthData, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {new Date(monthData.month + '-01').toLocaleDateString('en-US', { 
                          year: 'numeric', 
                          month: 'long' 
                        })}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatTokenAmount(monthData.totalRewards)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatCurrency(monthData.averageTokenPrice)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {formatCurrency(monthData.fiatValue)}
                      </td>
                      {showDetails && (
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex flex-wrap gap-1">
                            {Object.entries(monthData.rewardTypes).map(([type, amount]) => (
                              <span
                                key={type}
                                className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getRewardTypeColor(type as RewardType)}`}
                                title={`${formatTokenAmount(amount)} tokens`}
                              >
                                {type}
                              </span>
                            ))}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tax Guidance */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
            <div className="flex items-start">
              <svg className="w-5 h-5 text-yellow-600 mr-3 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              <div>
                <h4 className="text-sm font-medium text-yellow-800 mb-2">Tax Guidance</h4>
                <div className="text-sm text-yellow-700 space-y-2">
                  <p>• Cryptocurrency rewards are generally taxable as income at fair market value when received</p>
                  <p>• Keep detailed records of all transactions, including dates, amounts, and market values</p>
                  <p>• Gas fees and transaction costs may be deductible as business expenses</p>
                  <p>• Consult with a tax professional for specific advice regarding your situation</p>
                  <p>• This report is for informational purposes only and should not be considered tax advice</p>
                </div>
              </div>
            </div>
          </div>

          {/* Report Period */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="text-sm font-medium text-blue-800">
                  Report Period: {taxData.reportPeriod.start.toLocaleDateString()} - {taxData.reportPeriod.end.toLocaleDateString()}
                </p>
                <p className="text-xs text-blue-600 mt-1">
                  This report includes all verified reward transactions for the selected period. 
                  All amounts are calculated using historical token prices at the time of receipt.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {!taxData && !loading && (
        <div className="text-center py-12 text-gray-500">
          <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p className="font-medium">No tax report generated</p>
          <p className="text-sm mt-1">Select a year and generate your comprehensive tax report</p>
        </div>
      )}
    </div>
  );
};