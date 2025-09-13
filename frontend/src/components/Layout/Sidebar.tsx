import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Home, 
  User, 
  Coins, 
  ShoppingBag, 
  ArrowLeftRight, 
  Trophy,
  TrendingUp,
  Settings
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAccount } from 'wagmi';

const navigation = [
  { name: 'Home', href: '/', icon: Home },
  { name: 'Profile', href: '/profile', icon: User },
  { name: 'Staking', href: '/staking', icon: Coins },
  { name: 'Marketplace', href: '/marketplace', icon: ShoppingBag },
  { name: 'Bridge', href: '/bridge', icon: ArrowLeftRight },
  { name: 'Rewards', href: '/rewards', icon: Trophy },
];

export const Sidebar: React.FC = () => {
  const { address } = useAccount();

  return (
    <motion.aside
      initial={{ x: -250 }}
      animate={{ x: 0 }}
      transition={{ duration: 0.5 }}
      className="w-64 bg-white dark:bg-gray-800 shadow-sm border-r border-gray-200 dark:border-gray-700 hidden md:block"
    >
      <nav className="mt-8 px-4">
        <ul className="space-y-2">
          {navigation.map((item) => (
            <li key={item.name}>
              <NavLink
                to={item.href === '/profile' && address ? `/profile/${address}` : item.href}
                className={({ isActive }) =>
                  `group flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors duration-200 ${
                    isActive
                      ? 'bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`
                }
              >
                <item.icon
                  className="mr-3 h-5 w-5 flex-shrink-0"
                  aria-hidden="true"
                />
                {item.name}
              </NavLink>
            </li>
          ))}
        </ul>

        {/* Stats Section */}
        <div className="mt-8 pt-8 border-t border-gray-200 dark:border-gray-700">
          <h3 className="px-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            Platform Stats
          </h3>
          <div className="mt-4 space-y-3">
            <div className="px-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-400">Total Posts</span>
                <span className="text-sm font-medium text-gray-900 dark:text-white">1.2M</span>
              </div>
            </div>
            <div className="px-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-400">Active Users</span>
                <span className="text-sm font-medium text-gray-900 dark:text-white">45K</span>
              </div>
            </div>
            <div className="px-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-400">TVL</span>
                <span className="text-sm font-medium text-gray-900 dark:text-white">$2.1M</span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-8 pt-8 border-t border-gray-200 dark:border-gray-700">
          <h3 className="px-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            Quick Actions
          </h3>
          <div className="mt-4 space-y-2">
            <button className="w-full flex items-center px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md transition-colors duration-200">
              <TrendingUp className="mr-3 h-4 w-4" />
              View Analytics
            </button>
            <button className="w-full flex items-center px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md transition-colors duration-200">
              <Settings className="mr-3 h-4 w-4" />
              Settings
            </button>
          </div>
        </div>
      </nav>
    </motion.aside>
  );
};