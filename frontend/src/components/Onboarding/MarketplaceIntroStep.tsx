import React, { useState, useEffect } from 'react';
import { OnboardingStep } from '../../types/onboarding';

interface MarketplaceIntroStepProps {
  step: OnboardingStep;
  onValidationDataChange: (data: any) => void;
  validationData?: any;
}

interface MockListing {
  id: string;
  title: string;
  creator: string;
  price: number;
  licenseType: string;
  image: string;
  description: string;
  royalty: number;
}

export const MarketplaceIntroStep: React.FC<MarketplaceIntroStepProps> = ({
  step,
  onValidationDataChange,
  validationData
}) => {
  const [selectedTab, setSelectedTab] = useState<'browse' | 'create'>('browse');
  const [selectedListing, setSelectedListing] = useState<string | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [showLicenseModal, setShowLicenseModal] = useState(false);

  const mockListings: MockListing[] = [
    {
      id: '1',
      title: 'Digital Art Collection #1',
      creator: 'ArtistPro',
      price: 50,
      licenseType: 'Commercial',
      image: '🎨',
      description: 'Beautiful digital artwork perfect for commercial use',
      royalty: 10
    },
    {
      id: '2',
      title: 'Photography Bundle',
      creator: 'PhotoMaster',
      price: 25,
      licenseType: 'Editorial',
      image: '📸',
      description: 'High-quality photos for editorial and blog use',
      royalty: 5
    },
    {
      id: '3',
      title: 'Music Track - Upbeat',
      creator: 'SoundWave',
      price: 75,
      licenseType: 'Exclusive',
      image: '🎵',
      description: 'Exclusive rights to this energetic background music',
      royalty: 15
    }
  ];

  const licenseTypes = [
    {
      type: 'Commercial',
      description: 'Use for commercial projects and monetization',
      price: 'Higher pricing',
      usage: 'Unlimited commercial use'
    },
    {
      type: 'Editorial',
      description: 'Use for blogs, articles, and educational content',
      price: 'Moderate pricing',
      usage: 'Non-commercial use only'
    },
    {
      type: 'Exclusive',
      description: 'You get exclusive rights to the content',
      price: 'Premium pricing',
      usage: 'Complete ownership transfer'
    },
    {
      type: 'Royalty-Free',
      description: 'One-time payment for unlimited use',
      price: 'One-time fee',
      usage: 'No ongoing royalties'
    }
  ];

  useEffect(() => {
    onValidationDataChange({
      marketplaceUnderstood: hasInteracted,
      selectedListing,
      tabViewed: selectedTab
    });
  }, [hasInteracted, selectedListing, selectedTab, onValidationDataChange]);

  const handleListingClick = (listingId: string) => {
    setSelectedListing(listingId);
    setHasInteracted(true);
    setShowLicenseModal(true);
  };

  const handlePurchase = (listingId: string) => {
    setHasInteracted(true);
    setShowLicenseModal(false);
    // Simulate purchase
    alert('Purchase simulation complete! In the real platform, this would process the transaction.');
  };

  return (
    <div className="space-y-6">
      {/* Marketplace Explanation */}
      <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-indigo-900">Content Marketplace</h3>
            <p className="mt-2 text-sm text-indigo-800">
              Buy and sell content licenses using smart contracts. Creators earn royalties automatically, 
              and buyers get clear usage rights backed by blockchain technology.
            </p>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setSelectedTab('browse')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              selectedTab === 'browse'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Browse Marketplace
          </button>
          <button
            onClick={() => setSelectedTab('create')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              selectedTab === 'create'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Create Listing
          </button>
        </nav>
      </div>

      {/* Browse Tab */}
      {selectedTab === 'browse' && (
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Featured Content</h3>
            <p className="text-sm text-gray-600 mb-4">
              Click on any listing to learn about licensing and see how purchases work.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {mockListings.map((listing) => (
              <div
                key={listing.id}
                className="bg-white border border-gray-200 rounded-lg p-4 cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => handleListingClick(listing.id)}
              >
                <div className="text-center mb-3">
                  <div className="text-4xl mb-2">{listing.image}</div>
                  <h4 className="font-semibold text-gray-900">{listing.title}</h4>
                  <p className="text-sm text-gray-600">by {listing.creator}</p>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Price:</span>
                    <span className="font-medium">{listing.price} tokens</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">License:</span>
                    <span className="font-medium">{listing.licenseType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Royalty:</span>
                    <span className="font-medium">{listing.royalty}%</span>
                  </div>
                </div>

                <p className="text-xs text-gray-600 mt-3">{listing.description}</p>

                <div className="mt-3 pt-3 border-t border-gray-200">
                  <button className="w-full bg-blue-600 text-white py-2 px-4 rounded text-sm hover:bg-blue-700">
                    View Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create Tab */}
      {selectedTab === 'create' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">List Your Content</h3>
            <p className="text-sm text-gray-600 mb-4">
              Turn your NFTs into income by licensing them to others. Set your own prices and terms.
            </p>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Content to List
                </label>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                  <div className="text-gray-400 mb-2">
                    <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                  </div>
                  <p className="text-sm text-gray-600">
                    Choose from your NFT collection or upload new content
                  </p>
                  <button 
                    className="mt-2 text-blue-600 hover:text-blue-800 text-sm font-medium"
                    onClick={() => setHasInteracted(true)}
                  >
                    Browse My NFTs
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    License Type
                  </label>
                  <select 
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    onChange={() => setHasInteracted(true)}
                  >
                    <option value="">Select license type</option>
                    <option value="commercial">Commercial Use</option>
                    <option value="editorial">Editorial Use</option>
                    <option value="exclusive">Exclusive Rights</option>
                    <option value="royalty-free">Royalty-Free</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Price (tokens)
                  </label>
                  <input
                    type="number"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter price"
                    onChange={() => setHasInteracted(true)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Royalty Percentage
                </label>
                <input
                  type="range"
                  min="0"
                  max="20"
                  defaultValue="10"
                  className="w-full"
                  onChange={() => setHasInteracted(true)}
                />
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>0%</span>
                  <span>10%</span>
                  <span>20%</span>
                </div>
              </div>

              <button 
                className="w-full bg-green-600 text-white py-3 px-4 rounded-lg hover:bg-green-700"
                onClick={() => setHasInteracted(true)}
              >
                Create Listing (Demo)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* License Types Education */}
      <div className="bg-gray-50 rounded-lg p-4">
        <h4 className="font-medium text-gray-900 mb-3">Understanding License Types</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {licenseTypes.map((license) => (
            <div key={license.type} className="bg-white rounded p-3 border border-gray-200">
              <h5 className="font-medium text-gray-900 mb-1">{license.type}</h5>
              <p className="text-xs text-gray-600 mb-2">{license.description}</p>
              <div className="text-xs text-gray-500 space-y-1">
                <p><strong>Pricing:</strong> {license.price}</p>
                <p><strong>Usage:</strong> {license.usage}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Benefits */}
      <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-4">
        <h4 className="font-medium text-gray-900 mb-2">💎 Marketplace Benefits</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-gray-700">
          <div className="flex items-start">
            <span className="text-purple-500 mr-2">💰</span>
            <span>Earn ongoing royalties from your content</span>
          </div>
          <div className="flex items-start">
            <span className="text-blue-500 mr-2">🔒</span>
            <span>Smart contracts ensure automatic payments</span>
          </div>
          <div className="flex items-start">
            <span className="text-green-500 mr-2">📈</span>
            <span>Set your own prices and licensing terms</span>
          </div>
          <div className="flex items-start">
            <span className="text-orange-500 mr-2">🌍</span>
            <span>Global marketplace with instant transactions</span>
          </div>
        </div>
      </div>

      {/* License Modal */}
      {showLicenseModal && selectedListing && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">License Agreement</h3>
                <button
                  onClick={() => setShowLicenseModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {(() => {
                const listing = mockListings.find(l => l.id === selectedListing);
                return listing ? (
                  <div className="space-y-4">
                    <div className="text-center">
                      <div className="text-4xl mb-2">{listing.image}</div>
                      <h4 className="font-semibold text-gray-900">{listing.title}</h4>
                      <p className="text-sm text-gray-600">by {listing.creator}</p>
                    </div>

                    <div className="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">License Type:</span>
                        <span className="font-medium">{listing.licenseType}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Price:</span>
                        <span className="font-medium">{listing.price} tokens</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Creator Royalty:</span>
                        <span className="font-medium">{listing.royalty}%</span>
                      </div>
                    </div>

                    <div className="text-xs text-gray-600">
                      <p className="mb-2"><strong>Usage Rights:</strong></p>
                      <ul className="space-y-1 ml-4">
                        <li>• Use in commercial projects</li>
                        <li>• Modify and adapt the content</li>
                        <li>• Distribute in your products</li>
                        <li>• Creator retains original ownership</li>
                      </ul>
                    </div>

                    <div className="flex space-x-3">
                      <button
                        onClick={() => setShowLicenseModal(false)}
                        className="flex-1 bg-gray-200 text-gray-800 py-2 px-4 rounded text-sm hover:bg-gray-300"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handlePurchase(listing.id)}
                        className="flex-1 bg-blue-600 text-white py-2 px-4 rounded text-sm hover:bg-blue-700"
                      >
                        Purchase License
                      </button>
                    </div>
                  </div>
                ) : null;
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};