import React, { useState, useEffect } from 'react';
import { useSystemHealth } from '../../hooks/useSystemHealth';
import { SystemStatus, ChainId } from '../../types/errorHandling';

interface SystemStatusIndicatorProps {
  showDetails?: boolean;
  className?: string;
}

export const SystemStatusIndicator: React.FC<SystemStatusIndicatorProps> = ({
  showDetails = false,
  className = ''
}) => {
  const { systemStatus, isLoading, error } = useSystemHealth();
  const [isExpanded, setIsExpanded] = useState(false);

  if (isLoading) {
    return (
      <div className={`flex items-center space-x-2 ${className}`}>
        <div className="w-3 h-3 bg-gray-400 rounded-full animate-pulse"></div>
        <span className="text-sm text-gray-600">Checking status...</span>
      </div>
    );
  }

  if (error || !systemStatus) {
    return (
      <div className={`flex items-center space-x-2 ${className}`}>
        <div className="w-3 h-3 bg-red-500 rounded-full"></div>
        <span className="text-sm text-red-600">Status unavailable</span>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'operational':
        return 'bg-green-500';
      case 'degraded':
        return 'bg-yellow-500';
      case 'major_outage':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'operational':
        return 'All systems operational';
      case 'degraded':
        return 'Some services degraded';
      case 'major_outage':
        return 'Major service outage';
      default:
        return 'Status unknown';
    }
  };

  return (
    <div className={className}>
      <div 
        className="flex items-center space-x-2 cursor-pointer"
        onClick={() => showDetails && setIsExpanded(!isExpanded)}
      >
        <div className={`w-3 h-3 rounded-full ${getStatusColor(systemStatus.overall)}`}></div>
        <span className="text-sm text-gray-700">
          {getStatusText(systemStatus.overall)}
        </span>
        {showDetails && (
          <svg 
            className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        )}
      </div>

      {showDetails && isExpanded && (
        <div className="mt-4 p-4 bg-gray-50 rounded-lg border">
          <h4 className="font-medium text-gray-900 mb-3">System Status Details</h4>
          
          {/* Chain Status */}
          <div className="mb-4">
            <h5 className="text-sm font-medium text-gray-700 mb-2">Blockchain Networks</h5>
            <div className="space-y-2">
              {systemStatus.chains.map((chain) => (
                <div key={chain.chainId} className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className={`w-2 h-2 rounded-full ${getStatusColor(chain.status)}`}></div>
                    <span className="text-sm text-gray-600">{chain.name}</span>
                  </div>
                  <div className="flex items-center space-x-2 text-xs text-gray-500">
                    <span>{chain.responseTime}ms</span>
                    <span>{chain.uptime.toFixed(1)}% uptime</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Service Status */}
          <div className="mb-4">
            <h5 className="text-sm font-medium text-gray-700 mb-2">Services</h5>
            <div className="space-y-2">
              {systemStatus.services.map((service) => (
                <div key={service.name} className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className={`w-2 h-2 rounded-full ${getStatusColor(service.status)}`}></div>
                    <span className="text-sm text-gray-600 capitalize">
                      {service.name.replace('-', ' ')}
                    </span>
                  </div>
                  <span className="text-xs text-gray-500">
                    {service.uptime.toFixed(1)}% uptime
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Active Incidents */}
          {systemStatus.incidents.length > 0 && (
            <div>
              <h5 className="text-sm font-medium text-gray-700 mb-2">Active Incidents</h5>
              <div className="space-y-2">
                {systemStatus.incidents.map((incident) => (
                  <div key={incident.id} className="p-2 bg-yellow-50 border border-yellow-200 rounded">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-yellow-800">
                        {incident.title}
                      </span>
                      <span className="text-xs text-yellow-600 capitalize">
                        {incident.status}
                      </span>
                    </div>
                    <p className="text-xs text-yellow-700 mt-1">
                      {incident.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-3 pt-3 border-t border-gray-200">
            <p className="text-xs text-gray-500">
              Last updated: {new Date(systemStatus.timestamp).toLocaleTimeString()}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};