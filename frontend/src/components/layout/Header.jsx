import React from 'react';
import { Search, Bell, User } from 'lucide-react';

const Header = ({ user }) => {
  return (
    <header className="h-16 bg-background/80 backdrop-blur-md border-b border-gray-800 flex items-center justify-between px-8 sticky top-0 z-10">
      <div className="flex-1 max-w-xl">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
          <input
            type="text"
            placeholder="Search across the system..."
            className="w-full bg-card border border-gray-800 rounded-full pl-10 pr-4 py-2 text-sm text-gray-200 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          />
        </div>
      </div>

      <div className="flex items-center gap-6 ml-4">
        <button className="relative text-gray-400 hover:text-gray-200 transition-colors">
          <Bell size={20} />
          <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full"></span>
        </button>
        
        <div className="flex items-center gap-3 pl-6 border-l border-gray-800">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-gray-200">{user?.name || 'System Admin'}</p>
            <p className="text-xs text-gray-500 capitalize">{user?.role || 'Administrator'}</p>
          </div>
          <div className="w-9 h-9 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center text-primary">
            <User size={18} />
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
