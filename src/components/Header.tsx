import React from 'react';
import { ChefHat, Sun, Moon } from 'lucide-react';
import { AppState } from '../types';

export function Header({
  activeTab,
  onTabChange,
  storeIdentity,
  darkMode,
  onToggleDarkMode
}: {
  activeTab: string;
  onTabChange: (tab: string) => void;
  storeIdentity: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}) {
  const tabs = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'planner', label: 'Planner' },
    { id: 'prepguide', label: 'Prep Guide' },
    { id: 'config', label: 'Config' }
  ];

  const dateStr = new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase();

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shadow-sm sticky top-0 z-50">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 bg-blue-600 rounded-md flex items-center justify-center text-white">
          <ChefHat className="w-5 h-5" />
        </div>
        <div className="flex flex-col">
          <span className="text-slate-900 font-bold text-lg tracking-tight uppercase">Prep Master</span>
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{dateStr}</span>
        </div>
      </div>
      <nav className="flex space-x-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      <div className="flex items-center gap-4">
        <button
          onClick={onToggleDarkMode}
          className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-all focus:outline-none cursor-pointer"
          title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {darkMode ? <Sun className="w-5 h-5 text-amber-500" /> : <Moon className="w-5 h-5 text-slate-500" />}
        </button>
        <div className="text-sm font-medium text-slate-500">
          {storeIdentity || 'UNIT #0000'}
        </div>
      </div>
    </header>
  );
}
