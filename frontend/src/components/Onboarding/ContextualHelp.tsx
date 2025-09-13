import React, { useState, useEffect } from 'react';
import { ContextualHelp as ContextualHelpType, EducationalResource } from '../../types/onboarding';
import { onboardingService } from '../../services/OnboardingService';

interface ContextualHelpProps {
  stepId: string;
  onClose: () => void;
}

export const ContextualHelp: React.FC<ContextualHelpProps> = ({
  stepId,
  onClose
}) => {
  const [helpContent, setHelpContent] = useState<ContextualHelpType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'help' | 'resources'>('help');

  useEffect(() => {
    loadHelpContent();
  }, [stepId]);

  const loadHelpContent = async () => {
    setIsLoading(true);
    try {
      const help = await onboardingService.getContextualHelp('user-id', stepId);
      setHelpContent(help);
    } catch (error) {
      console.error('Error loading help content:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const commonConcepts = [
    {
      term: 'Wallet',
      explanation: 'Think of a wallet as your digital account that holds your tokens and proves you own your content.'
    },
    {
      term: 'NFT',
      explanation: 'NFTs are like digital certificates that prove you own a piece of content, similar to owning a painting.'
    },
    {
      term: 'Token',
      explanation: 'Tokens are like points or rewards you earn for creating and engaging with content on the platform.'
    },
    {
      term: 'Blockchain',
      explanation: 'Blockchain is like a public ledger that keeps track of who owns what, ensuring everything is fair and transparent.'
    },
    {
      term: 'Staking',
      explanation: 'Staking is like putting your tokens in a savings account to earn more rewards over time.'
    },
    {
      term: 'Gas Fees',
      explanation: 'Gas fees are small transaction costs, like paying a tiny fee to send money or make changes on the blockchain.'
    },
    {
      term: 'Smart Contract',
      explanation: 'Smart contracts are like automated agreements that execute themselves when conditions are met.'
    },
    {
      term: 'Decentralized',
      explanation: 'Decentralized means no single company or person controls the platform - it\'s owned by the community.'
    }
  ];

  const getAnalogy = (term: string): string => {
    const analogies: Record<string, string> = {
      'Wallet': 'Like a physical wallet, but for digital money and assets. You keep it in your pocket (browser) and only you have the key.',
      'NFT': 'Like a certificate of authenticity for a painting, but for digital content. It proves you\'re the real owner.',
      'Token': 'Like arcade tokens or airline miles - they have value and can be used for specific purposes within the system.',
      'Blockchain': 'Like a shared Google Doc that everyone can see but no one can secretly edit or delete entries from.',
      'Staking': 'Like putting money in a time deposit at a bank - you lock it up for a while and earn interest.',
      'Gas Fees': 'Like postage stamps for sending mail - you pay a small fee to process your transaction.',
      'Smart Contract': 'Like a vending machine - put in the right coins, press a button, and it automatically gives you what you paid for.',
      'Decentralized': 'Like Wikipedia - no single company owns it, but everyone contributes and benefits from it.'
    };
    return analogies[term] || 'Think of it as a helpful tool that makes the platform work better for everyone.';
  };

  const educationalResources: EducationalResource[] = [
    {
      id: 'web3-basics',
      title: 'Web3 Basics for Beginners',
      type: 'article',
      url: '#',
      description: 'Learn the fundamentals of Web3 and blockchain technology',
      difficulty: 'beginner',
      tags: ['web3', 'blockchain', 'basics']
    },
    {
      id: 'wallet-security',
      title: 'Keeping Your Wallet Safe',
      type: 'video',
      url: '#',
      description: 'Best practices for wallet security and safety',
      difficulty: 'beginner',
      tags: ['security', 'wallet', 'safety']
    },
    {
      id: 'nft-guide',
      title: 'Understanding NFTs',
      type: 'infographic',
      url: '#',
      description: 'Visual guide to NFTs and digital ownership',
      difficulty: 'beginner',
      tags: ['nft', 'ownership', 'digital']
    }
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Help & Resources</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b">
          <button
            onClick={() => setActiveTab('help')}
            className={`flex-1 py-3 px-4 text-sm font-medium ${
              activeTab === 'help'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Step Help
          </button>
          <button
            onClick={() => setActiveTab('resources')}
            className={`flex-1 py-3 px-4 text-sm font-medium ${
              activeTab === 'resources'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Learning Resources
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {activeTab === 'help' && (
            <div className="space-y-6">
              {isLoading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                  <p className="text-gray-500 mt-2">Loading help content...</p>
                </div>
              ) : (
                <>
                  {/* Contextual Help */}
                  {helpContent.length > 0 && (
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 mb-4">Step-Specific Help</h3>
                      <div className="space-y-4">
                        {helpContent.map((help) => (
                          <div key={help.id} className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <h4 className="font-medium text-blue-900 mb-2">{help.content.title}</h4>
                            <p className="text-blue-800 mb-3">{help.content.description}</p>
                            {help.content.steps && (
                              <ol className="list-decimal list-inside space-y-1 text-sm text-blue-700">
                                {help.content.steps.map((step, index) => (
                                  <li key={index}>{step}</li>
                                ))}
                              </ol>
                            )}
                            {help.content.videoUrl && (
                              <div className="mt-3">
                                <a
                                  href={help.content.videoUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800"
                                >
                                  <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                                  </svg>
                                  Watch Video Tutorial
                                </a>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Tips for Current Step */}
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">💡 Quick Tips</h3>
                    <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-4">
                      <div className="space-y-2 text-sm">
                        <p className="font-medium text-green-900">Pro Tips for This Step:</p>
                        <ul className="text-green-800 space-y-1">
                          <li>• Take your time - there's no rush to complete everything at once</li>
                          <li>• Don't worry about understanding every technical detail</li>
                          <li>• You can always come back to review concepts later</li>
                          <li>• Ask for help if you get stuck - the community is friendly!</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Common Concepts with Enhanced Explanations */}
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">🎓 Web3 Made Simple</h3>
                    <div className="space-y-3">
                      {commonConcepts.map((concept) => (
                        <details key={concept.term} className="bg-gray-50 rounded-lg p-4">
                          <summary className="font-medium text-gray-900 cursor-pointer flex items-center">
                            <span className="mr-2">📖</span>
                            {concept.term}
                          </summary>
                          <div className="mt-3 text-gray-700 text-sm">
                            <p className="mb-2">{concept.explanation}</p>
                            <div className="bg-white rounded p-3 border-l-4 border-blue-400">
                              <p className="text-xs text-gray-600 font-medium mb-1">Real-world analogy:</p>
                              <p className="text-xs text-gray-600">
                                {getAnalogy(concept.term)}
                              </p>
                            </div>
                          </div>
                        </details>
                      ))}
                    </div>
                  </div>

                  {/* Confidence Building Section */}
                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                    <h4 className="font-medium text-purple-900 mb-2">🌟 You're Doing Great!</h4>
                    <p className="text-sm text-purple-800 mb-2">
                      Learning Web3 can feel overwhelming, but remember:
                    </p>
                    <ul className="text-sm text-purple-700 space-y-1">
                      <li>• Millions of people have successfully made this transition</li>
                      <li>• You don't need to be a tech expert to participate</li>
                      <li>• Every expert was once a beginner</li>
                      <li>• The Web3 community is known for being helpful and welcoming</li>
                    </ul>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'resources' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Educational Resources</h3>
                <div className="grid gap-4">
                  {educationalResources.map((resource) => (
                    <a
                      key={resource.id}
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start">
                        <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mr-4">
                          {resource.type === 'video' && '🎥'}
                          {resource.type === 'article' && '📄'}
                          {resource.type === 'infographic' && '📊'}
                          {resource.type === 'glossary' && '📚'}
                        </div>
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900 mb-1">{resource.title}</h4>
                          <p className="text-sm text-gray-600 mb-2">{resource.description}</p>
                          <div className="flex items-center space-x-2">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              resource.difficulty === 'beginner' ? 'bg-green-100 text-green-800' :
                              resource.difficulty === 'intermediate' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {resource.difficulty}
                            </span>
                            <span className="text-xs text-gray-500 capitalize">{resource.type}</span>
                          </div>
                        </div>
                        <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </div>
                    </a>
                  ))}
                </div>
              </div>

              {/* FAQ Section */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">❓ Frequently Asked Questions</h3>
                <div className="space-y-3">
                  <details className="bg-gray-50 rounded-lg p-4">
                    <summary className="font-medium text-gray-900 cursor-pointer flex items-center">
                      <span className="mr-2">🔒</span>
                      Is my wallet safe to connect?
                    </summary>
                    <div className="text-gray-700 text-sm mt-3 space-y-2">
                      <p>
                        <strong>Yes, it's completely safe!</strong> Here's why:
                      </p>
                      <ul className="list-disc list-inside space-y-1 ml-4">
                        <li>We never store your private keys or seed phrase</li>
                        <li>You maintain full control of your wallet at all times</li>
                        <li>You can disconnect anytime with one click</li>
                        <li>We only request permission for specific actions</li>
                      </ul>
                      <p className="bg-blue-50 p-2 rounded text-blue-800">
                        💡 <strong>Tip:</strong> Always verify you're on the correct website (check the URL) before connecting any wallet.
                      </p>
                    </div>
                  </details>

                  <details className="bg-gray-50 rounded-lg p-4">
                    <summary className="font-medium text-gray-900 cursor-pointer flex items-center">
                      <span className="mr-2">⛽</span>
                      What are gas fees and why do I need to pay them?
                    </summary>
                    <div className="text-gray-700 text-sm mt-3 space-y-2">
                      <p>
                        Gas fees are tiny payments (usually just a few cents) that keep the blockchain network running.
                      </p>
                      <div className="bg-yellow-50 p-3 rounded">
                        <p className="font-medium text-yellow-900 mb-1">Think of it like:</p>
                        <p className="text-yellow-800">Paying for postage to send a letter - it covers the cost of processing and delivering your transaction safely.</p>
                      </div>
                      <p>
                        <strong>Good news:</strong> We use Layer 2 technology, so gas fees are usually under $0.01!
                      </p>
                    </div>
                  </details>

                  <details className="bg-gray-50 rounded-lg p-4">
                    <summary className="font-medium text-gray-900 cursor-pointer flex items-center">
                      <span className="mr-2">🎓</span>
                      Can I use the platform without understanding blockchain?
                    </summary>
                    <div className="text-gray-700 text-sm mt-3 space-y-2">
                      <p>
                        <strong>Absolutely!</strong> You don't need to be a blockchain expert to get started.
                      </p>
                      <ul className="list-disc list-inside space-y-1 ml-4">
                        <li>The interface works like any social media platform</li>
                        <li>Complex operations happen automatically in the background</li>
                        <li>You'll learn naturally as you use the platform</li>
                        <li>Help is always available when you need it</li>
                      </ul>
                      <p className="bg-green-50 p-2 rounded text-green-800">
                        🌱 <strong>Remember:</strong> Every blockchain expert started as a complete beginner!
                      </p>
                    </div>
                  </details>

                  <details className="bg-gray-50 rounded-lg p-4">
                    <summary className="font-medium text-gray-900 cursor-pointer flex items-center">
                      <span className="mr-2">💰</span>
                      How do I earn tokens and what can I do with them?
                    </summary>
                    <div className="text-gray-700 text-sm mt-3 space-y-2">
                      <p><strong>Earning tokens is automatic:</strong></p>
                      <ul className="list-disc list-inside space-y-1 ml-4">
                        <li>Create posts → earn tokens</li>
                        <li>Get likes, shares, comments → earn more tokens</li>
                        <li>Engage with others' content → earn tokens</li>
                        <li>Stake your tokens → earn passive income</li>
                      </ul>
                      <p><strong>Use your tokens to:</strong></p>
                      <ul className="list-disc list-inside space-y-1 ml-4">
                        <li>Vote on platform decisions</li>
                        <li>Buy content licenses</li>
                        <li>Stake for more rewards</li>
                        <li>Use in other Web3 apps</li>
                      </ul>
                    </div>
                  </details>

                  <details className="bg-gray-50 rounded-lg p-4">
                    <summary className="font-medium text-gray-900 cursor-pointer flex items-center">
                      <span className="mr-2">🖼️</span>
                      What happens when my post becomes an NFT?
                    </summary>
                    <div className="text-gray-700 text-sm mt-3 space-y-2">
                      <p>
                        When you create a post, it automatically becomes an NFT (Non-Fungible Token). This means:
                      </p>
                      <ul className="list-disc list-inside space-y-1 ml-4">
                        <li><strong>You own it forever</strong> - it's like having a digital deed</li>
                        <li><strong>You can sell or license it</strong> - monetize your creativity</li>
                        <li><strong>It's provably yours</strong> - blockchain proves ownership</li>
                        <li><strong>It can't be deleted</strong> - your content is permanent</li>
                      </ul>
                      <p className="bg-purple-50 p-2 rounded text-purple-800">
                        ✨ <strong>Best part:</strong> This all happens automatically - you don't need to do anything special!
                      </p>
                    </div>
                  </details>

                  <details className="bg-gray-50 rounded-lg p-4">
                    <summary className="font-medium text-gray-900 cursor-pointer flex items-center">
                      <span className="mr-2">🔄</span>
                      What if I make a mistake or want to change something?
                    </summary>
                    <div className="text-gray-700 text-sm mt-3 space-y-2">
                      <p><strong>Don't worry - we've got you covered:</strong></p>
                      <ul className="list-disc list-inside space-y-1 ml-4">
                        <li>You can edit your profile anytime</li>
                        <li>Post settings can be updated</li>
                        <li>Wallet connections can be changed</li>
                        <li>Most actions have confirmation steps</li>
                      </ul>
                      <p className="bg-orange-50 p-2 rounded text-orange-800">
                        ⚠️ <strong>Note:</strong> Some blockchain actions (like transfers) can't be undone, but the platform will always warn you first.
                      </p>
                    </div>
                  </details>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t p-4 bg-gray-50">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-600">
              Need more help? Contact our support team.
            </p>
            <button className="text-sm text-blue-600 hover:text-blue-800">
              Contact Support
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};