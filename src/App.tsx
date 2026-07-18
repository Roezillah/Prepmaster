/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useAppState } from './hooks/useAppState';
import { Header } from './components/Header';
import { Dashboard } from './views/Dashboard';
import { Planner } from './views/Planner';
import { PrepGuide } from './views/PrepGuide';
import { Config } from './views/Config';

export default function App() {
  const { state, updateState, updateSettings, isLoaded } = useAppState();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('theme') === 'dark' || 
      (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  if (!isLoaded) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center font-bold text-slate-500 text-sm">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col">
      <Header 
        activeTab={activeTab} 
        onTabChange={setActiveTab} 
        storeIdentity={state.settings.storeIdentity} 
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
      />
      
      <main className="max-w-[1500px] w-full mx-auto px-6 py-8 flex-1">
        {activeTab === 'dashboard' && <Dashboard state={state} updateState={updateState} />}
        {activeTab === 'planner' && <Planner state={state} updateState={updateState} />}
        {activeTab === 'prepguide' && <PrepGuide state={state} updateState={updateState} onTabChange={setActiveTab} />}
        {activeTab === 'config' && <Config state={state} updateState={updateState} updateSettings={updateSettings} onTabChange={setActiveTab} />}
      </main>
    </div>
  );
}
