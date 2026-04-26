import React from 'react';
import { LayoutDashboard, Users, FolderOpen, Activity, AlertTriangle, LogOut } from 'lucide-react';

const Sidebar = ({ currentView, setCurrentView, onLogout, userRole, alertCount = 0 }) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'projects', label: 'Projects', icon: FolderOpen },
    { id: 'activity', label: 'Activity Logs', icon: Activity },
  ];

  if (userRole === 'admin') {
    navItems.splice(1, 0, { id: 'users', label: 'Users', icon: Users });
    navItems.push({ id: 'alerts', label: 'Alerts', icon: AlertTriangle, badge: alertCount });
  }

  return (
    <aside className="w-64 bg-card border-r border-gray-800 flex flex-col h-screen fixed left-0 top-0">
      <div className="h-16 flex items-center px-6 border-b border-gray-800">
        <div className="flex items-center gap-2 text-primary font-bold text-xl tracking-tight">
          <Activity size={24} className="text-primary" />
          InsiderDetect
        </div>
      </div>
      
      <div className="flex-1 py-6 px-4 space-y-1 overflow-y-auto">
        <p className="px-2 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">
          Navigation
        </p>
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setCurrentView(item.id)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors text-sm font-medium
              ${currentView === item.id 
                ? 'bg-primary/10 text-primary' 
                : 'text-gray-400 hover:bg-gray-800/50 hover:text-gray-200'}`}
          >
            <item.icon size={18} />
            <span className="flex-1 text-left">{item.label}</span>
            {item.badge > 0 && (
              <span className="min-w-[20px] h-5 flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full px-1.5 animate-pulse">
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="p-4 border-t border-gray-800">
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-400 hover:bg-red-500/10 hover:text-red-400 transition-colors"
        >
          <LogOut size={18} />
          Disconnect
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
