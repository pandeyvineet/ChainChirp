import React, { useState } from 'react';
import { RewardExportOptions } from '../../types/rewardAnalytics';
import { Modal } from '../UI/Modal';
import { Button } from '../UI/Button';
import { LoadingSpinner } from '../UI/LoadingSpinner';

interface RewardExportModalProps {
  userAddress: string;
  onClose: () => void;
  onExport: (address: string, options: RewardExportOptions) => Promise<void>;
}

export const RewardExportModal: React.FC<RewardExportModalProps> = ({
  userAddress,
  onClose,
  onExport
}) => {
  const [options, setOptions] = useState<RewardExportOptions>({
    format: 'csv',
    includeVerification: true
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExport = async () => {
    setLoading(true);
    setError(null);
    
    try {
      await onExport(userAddress, options);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (field: 'startDate' | 'endDate', value: string) => {
    setOptions(prev => ({
      ...prev,
      [field]: value ? new Date(value) : undefined
    }));
  };

  return (
    <Modal isOpen onClose={onClose} title="Export Reward Data">
      <div className="space-y-6">
        {/* Format Selection */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Export Format
          </label>
          <div className="flex space-x-4">
            <label className="flex items-center">
              <input
                type="radio"
                name="format"
                value="csv"
                checked={options.format === 'csv'}
                onChange={(e) => setOptions(prev => ({ ...prev, format: e.target.value as 'csv' }))}
                className="mr-2"
              />
              <span>CSV (Excel compatible)</span>
            </label>
            <label className="flex items-center">
              <input
                type="radio"
                name="format"
                value="json"
                checked={options.format === 'json'}
                onChange={(e) => setOptions(prev => ({ ...prev, format: e.target.value as 'json' }))}
                className="mr-2"
              />
              <span>JSON (Raw data)</span>
            </label>
          </div>
        </div>

        {/* Date Range */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Start Date (Optional)
            </label>
            <input
              type="date"
              value={options.startDate ? options.startDate.toISOString().split('T')[0] : ''}
              onChange={(e) => handleDateChange('startDate', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              End Date (Optional)
            </label>
            <input
              type="date"
              value={options.endDate ? options.endDate.toISOString().split('T')[0] : ''}
              onChange={(e) => handleDateChange('endDate', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Options */}
        <div>
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={options.includeVerification || false}
              onChange={(e) => setOptions(prev => ({ ...prev, includeVerification: e.target.checked }))}
              className="mr-2"
            />
            <span className="text-sm text-gray-700">
              Include blockchain verification links
            </span>
          </label>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-md p-3">
            <div className="flex">
              <svg className="w-5 h-5 text-red-400 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <span className="text-sm text-red-700">{error}</span>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end space-x-3">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleExport}
            disabled={loading}
            className="flex items-center space-x-2"
          >
            {loading && <LoadingSpinner size="sm" />}
            <span>Export Data</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
};