import React, { useState } from 'react';
import { ExportOptions, RewardType, DateRange } from '../../types/rewards';
import { Modal } from '../UI/Modal';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';

interface RewardExportModalProps {
  onClose: () => void;
  onExport: (options: ExportOptions) => Promise<string>;
}

export const RewardExportModal: React.FC<RewardExportModalProps> = ({
  onClose,
  onExport
}) => {
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    format: 'csv',
    dateRange: {
      startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
      endDate: new Date()
    },
    rewardTypes: Object.values(RewardType),
    includeTransactionHashes: true,
    includeTaxInfo: false
  });
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = async () => {
    setIsExporting(true);
    setExportError(null);

    try {
      await onExport(exportOptions);
      onClose();
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Export failed');
    } finally {
      setIsExporting(false);
    }
  };

  const handleRewardTypeToggle = (rewardType: RewardType) => {
    setExportOptions(prev => ({
      ...prev,
      rewardTypes: prev.rewardTypes.includes(rewardType)
        ? prev.rewardTypes.filter(type => type !== rewardType)
        : [...prev.rewardTypes, rewardType]
    }));
  };

  const formatDateForInput = (date: Date): string => {
    return date.toISOString().split('T')[0];
  };

  const parseInputDate = (dateString: string): Date => {
    return new Date(dateString + 'T00:00:00.000Z');
  };

  return (
    <Modal isOpen={true} onClose={onClose} title="Export Reward Data">
      <div className="space-y-6">
        {/* Format Selection */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Export Format
          </label>
          <div className="grid grid-cols-3 gap-3">
            {(['csv', 'json', 'pdf'] as const).map((format) => (
              <button
                key={format}
                onClick={() => setExportOptions(prev => ({ ...prev, format }))}
                className={`p-3 text-center border rounded-lg transition-colors ${
                  exportOptions.format === format
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                    : 'border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500'
                }`}
              >
                <div className="font-medium uppercase">{format}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {format === 'csv' && 'Spreadsheet compatible'}
                  {format === 'json' && 'Machine readable'}
                  {format === 'pdf' && 'Print friendly'}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Date Range */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Date Range
          </label>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={formatDateForInput(exportOptions.dateRange.startDate)}
                onChange={(e) => setExportOptions(prev => ({
                  ...prev,
                  dateRange: {
                    ...prev.dateRange,
                    startDate: parseInputDate(e.target.value)
                  }
                }))}
                className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={formatDateForInput(exportOptions.dateRange.endDate)}
                onChange={(e) => setExportOptions(prev => ({
                  ...prev,
                  dateRange: {
                    ...prev.dateRange,
                    endDate: parseInputDate(e.target.value)
                  }
                }))}
                className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
              />
            </div>
          </div>
        </div>

        {/* Reward Types */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Reward Types to Include
          </label>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {Object.values(RewardType).map((rewardType) => (
              <label key={rewardType} className="flex items-center">
                <input
                  type="checkbox"
                  checked={exportOptions.rewardTypes.includes(rewardType)}
                  onChange={() => handleRewardTypeToggle(rewardType)}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600 rounded"
                />
                <span className="ml-2 text-sm text-gray-700 dark:text-gray-300 capitalize">
                  {rewardType.replace('_', ' ')}
                </span>
              </label>
            ))}
          </div>
          <div className="mt-2 flex space-x-2">
            <button
              onClick={() => setExportOptions(prev => ({ ...prev, rewardTypes: Object.values(RewardType) }))}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
            >
              Select All
            </button>
            <button
              onClick={() => setExportOptions(prev => ({ ...prev, rewardTypes: [] }))}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
            >
              Select None
            </button>
          </div>
        </div>

        {/* Additional Options */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Additional Options
          </label>
          <div className="space-y-2">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={exportOptions.includeTransactionHashes}
                onChange={(e) => setExportOptions(prev => ({ ...prev, includeTransactionHashes: e.target.checked }))}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600 rounded"
              />
              <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                Include transaction hashes
              </span>
            </label>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={exportOptions.includeTaxInfo}
                onChange={(e) => setExportOptions(prev => ({ ...prev, includeTaxInfo: e.target.checked }))}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600 rounded"
              />
              <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                Include tax reporting information
              </span>
            </label>
          </div>
        </div>

        {/* Error Message */}
        {exportError && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md p-4">
            <div className="flex">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800 dark:text-red-200">
                  Export Failed
                </h3>
                <div className="mt-2 text-sm text-red-700 dark:text-red-300">
                  {exportError}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Summary */}
        <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
          <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
            Export Summary
          </h4>
          <div className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
            <div>Format: {exportOptions.format.toUpperCase()}</div>
            <div>
              Date Range: {exportOptions.dateRange.startDate.toLocaleDateString()} - {exportOptions.dateRange.endDate.toLocaleDateString()}
            </div>
            <div>Reward Types: {exportOptions.rewardTypes.length} selected</div>
            <div>Transaction Hashes: {exportOptions.includeTransactionHashes ? 'Included' : 'Excluded'}</div>
            <div>Tax Information: {exportOptions.includeTaxInfo ? 'Included' : 'Excluded'}</div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end space-x-3">
          <Button variant="outline" onClick={onClose} disabled={isExporting}>
            Cancel
          </Button>
          <Button
            onClick={handleExport}
            disabled={isExporting || exportOptions.rewardTypes.length === 0}
          >
            {isExporting ? (
              <>
                <LoadingSpinner size="sm" />
                <span className="ml-2">Exporting...</span>
              </>
            ) : (
              'Export Data'
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
};