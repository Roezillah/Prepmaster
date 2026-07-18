import React, { useMemo, useState } from 'react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { AppState } from '../types';
import { TEMPLATES } from '../data';

export function Dashboard({ state, updateState }: { state: AppState; updateState: any }) {
  const [timeRange, setTimeRange] = useState<'daily' | 'weekly' | 'monthly' | 'all'>('weekly');
  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(null);
  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [passwordModal, setPasswordModal] = useState<{
    isOpen: boolean;
    actionType: 'purge' | 'delete';
    targetId?: string;
    errorMessage?: string;
  }>({ isOpen: false, actionType: 'purge' });
  const [passwordInput, setPasswordInput] = useState('');

  const sheets = state.sheets;
  
  const analytics = useMemo(() => {
    const stats = {
      totalWaste: 0,
      totalUnplanned: 0,
      totalPlanned: 0,
      totalActual: 0,
      accuracy: 0,
      history: [] as any[],
      latest: { planned: 0, unplanned: 0, waste: 0, score: 0 },
      insights: { peakWasteDay: 'N/A', peakUnplannedDay: 'N/A', topWastedItems: [] as any[], topUnplannedItems: [] as any[] }
    };
    
    if (!sheets.length) return stats;
    
    const sorted = [...sheets].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const n = timeRange === 'daily' ? 1 : timeRange === 'weekly' ? 7 : timeRange === 'monthly' ? 30 : sorted.length;
    const filtered = sorted.slice(0, n);
    
    const dayAgg: Record<string, any> = {};
    const itemAgg: Record<string, any> = {};
    
    filtered.forEach(s => {
      const d = new Date(s.date);
      const dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
      
      if (!dayAgg[dayName]) dayAgg[dayName] = { waste: 0, unplanned: 0 };
      dayAgg[dayName].waste += (s.totalWaste || 0);
      
      const planned = s.plan?.reduce((a, b) => a + (b.target || 0), 0) || 0;
      const unplanned = s.plan?.reduce((a, b) => a + (b.unplanned || 0), 0) || 0;
      
      dayAgg[dayName].unplanned += unplanned;
      stats.totalPlanned += planned;
      stats.totalUnplanned += unplanned;
      stats.totalWaste += (s.totalWaste || 0);
      stats.totalActual += (s.totalProduced || 0);
      
      stats.history.push({
        label: d.toLocaleDateString([], { weekday: 'short' }),
        efficiency: planned > 0 ? ((s.totalProduced - (s.totalWaste || 0) - unplanned) / planned - 1) * 20 : 0
      });
      
      s.plan?.forEach(p => {
        if (!itemAgg[p.templateId]) itemAgg[p.templateId] = { waste: 0, unplanned: 0 };
        itemAgg[p.templateId].waste += (p.actualWaste || 0);
        itemAgg[p.templateId].unplanned += (p.unplanned || 0);
      });
    });
    
    stats.history.reverse();
    stats.accuracy = stats.totalPlanned > 0 ? Math.round(((stats.totalActual - stats.totalWaste - stats.totalUnplanned) / stats.totalPlanned) * 100) : 0;
    
    let mW = -1, mU = -1;
    Object.entries(dayAgg).forEach(([d, v]) => {
      if (v.waste > mW) { mW = v.waste; stats.insights.peakWasteDay = d; }
      if (v.unplanned > mU) { mU = v.unplanned; stats.insights.peakUnplannedDay = d; }
    });
    
    stats.insights.topWastedItems = Object.entries(itemAgg)
      .map(([id, v]) => ({ name: TEMPLATES.find(t => t.id === id)?.name || id, value: v.waste }))
      .sort((a, b) => b.value - a.value).slice(0, 3).filter(x => x.value > 0);
      
    stats.insights.topUnplannedItems = Object.entries(itemAgg)
      .map(([id, v]) => ({ name: TEMPLATES.find(t => t.id === id)?.name || id, value: v.unplanned }))
      .sort((a, b) => b.value - a.value).slice(0, 3).filter(x => x.value > 0);
      
    const latest = sorted[0];
    if (latest) {
      const lp = latest.plan?.reduce((a, b) => a + (b.target || 0), 0) || 0;
      stats.latest.planned = lp;
      stats.latest.unplanned = latest.plan?.reduce((a, b) => a + (b.unplanned || 0), 0) || 0;
      stats.latest.waste = latest.totalWaste || 0;
      stats.latest.score = lp > 0 ? Math.round(((latest.totalProduced - latest.totalWaste - stats.latest.unplanned) / lp) * 100) : 0;
    }
    
    return stats;
  }, [sheets, timeRange]);

  const wastePercent = Math.round((analytics.latest.waste / ((analytics.latest.planned + analytics.latest.unplanned) || 1)) * 100);

  const clearHistory = () => {
    setPasswordModal({
      isOpen: true,
      actionType: 'purge',
      errorMessage: ''
    });
    setPasswordInput('');
  };

  const deleteSheet = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPasswordModal({
      isOpen: true,
      actionType: 'delete',
      targetId: id,
      errorMessage: ''
    });
    setPasswordInput('');
  };

  const handlePasswordConfirm = () => {
    if (passwordInput !== 'Livemas') {
      setPasswordModal(prev => ({
        ...prev,
        errorMessage: 'Invalid authorization password.'
      }));
      return;
    }

    if (passwordModal.actionType === 'purge') {
      updateState({ sheets: [] });
      setSelectedSheetId(null);
    } else if (passwordModal.actionType === 'delete' && passwordModal.targetId) {
      const idToDelete = passwordModal.targetId;
      updateState((prev: AppState) => ({
        sheets: prev.sheets.filter(s => s.id !== idToDelete)
      }));
      if (selectedSheetId === idToDelete) setSelectedSheetId(null);
    }

    setPasswordModal({ isOpen: false, actionType: 'purge' });
    setPasswordInput('');
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Dashboard</h2>
          <p className="text-xs text-slate-500 font-medium mt-1">Performance Analytics & Audit Registry</p>
        </div>
        <div className="flex gap-6 mt-4 md:mt-0">
          <div>
            <span className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Total Shifts</span>
            <span className="block text-2xl font-bold text-slate-900">{sheets.length}</span>
          </div>
          <div>
            <span className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Total Produced</span>
            <span className="block text-2xl font-bold text-slate-900">{sheets.reduce((a, s) => a + (s.totalProduced || 0), 0)}</span>
          </div>
          <div>
            <span className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Total Waste</span>
            <span className="block text-2xl font-bold text-slate-900">{sheets.reduce((a, s) => a + (s.totalWaste || 0), 0)}</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-3">
          <div>
            <h2 className="font-bold text-slate-800 text-sm">Performance Metrics</h2>
            <p className="text-xs text-slate-500 mt-1">Efficiency Analysis Dashboard</p>
          </div>
          <div className="flex bg-slate-100 p-1 rounded-lg gap-1">
            {['daily', 'weekly', 'monthly', 'all'].map(r => (
              <button
                key={r}
                onClick={() => setTimeRange(r as any)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium uppercase tracking-wider transition-all ${
                  timeRange === r ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        
        <div className="grid md:grid-cols-[180px_1fr] items-center gap-8">
          <div className="flex justify-center">
             <div className="relative w-40 h-40 flex items-center justify-center">
               {/* Simple CSS Donut */}
               <svg width="160" height="160" className="-rotate-90">
                 <circle cx="80" cy="80" r="71" fill="none" stroke="#f1f5f9" strokeWidth="18" />
                 <circle cx="80" cy="80" r="71" fill="none" stroke="var(--color-blue-600)" strokeWidth="18" strokeLinecap="round" 
                         strokeDasharray={2 * Math.PI * 71} 
                         strokeDashoffset={(2 * Math.PI * 71) * (1 - Math.min(100, Math.max(0, analytics.accuracy)) / 100)} />
               </svg>
               <div className="absolute text-center flex flex-col items-center">
                 <div className="text-2xl font-bold text-slate-900 leading-none">{analytics.accuracy}%</div>
                 <div className="text-xs text-slate-500 font-medium mt-1">Shift Score</div>
               </div>
             </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <span className="text-2xl font-black text-slate-900 block leading-tight">{analytics.totalActual}</span>
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block mt-1">Total Prepared</span>
              </div>
              <p className="text-[10px] text-slate-500 font-medium leading-relaxed mt-2 uppercase tracking-wide">
                Total units prepped across selected shifts.
              </p>
            </div>

            <div className="bg-amber-50/40 border border-amber-100 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <span className="text-2xl font-black text-amber-700 block leading-tight">+{analytics.totalUnplanned}</span>
                <span className="text-xs font-bold text-amber-800 uppercase tracking-wider block mt-1">Underestimated (Emergency Prep)</span>
              </div>
              <p className="text-[10px] text-amber-600 font-medium leading-relaxed mt-2 uppercase tracking-wide">
                Extra unplanned units prepped on the fly.
              </p>
            </div>

            <div className="bg-rose-50/40 border border-rose-100 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <span className="text-2xl font-black text-rose-600 block leading-tight">{analytics.totalWaste}</span>
                <span className="text-xs font-bold text-rose-800 uppercase tracking-wider block mt-1">Overestimated (Discarded Waste)</span>
              </div>
              <p className="text-[10px] text-rose-600 font-medium leading-relaxed mt-2 uppercase tracking-wide">
                Discarded excess units because initial plans were too high.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[400px_1fr] gap-6">
        <div className="flex flex-col gap-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex-1 flex flex-col justify-center">
            <div>
              <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-4">Latest Shift Performance</h3>
              <div className="flex items-center justify-between gap-2 sm:gap-4">
                {/* Prep Accuracy section */}
                <div className="flex items-center gap-2.5">
                  <div className="relative w-[64px] h-[64px] flex items-center justify-center shrink-0">
                    <svg width="64" height="64" className="-rotate-90">
                      <circle cx="32" cy="32" r="27" fill="none" stroke="#f1f5f9" strokeWidth="8" className="dark:stroke-slate-800" />
                      <circle cx="32" cy="32" r="27" fill="none" stroke="var(--color-blue-600)" strokeWidth="8" strokeLinecap="round" 
                              strokeDasharray={2 * Math.PI * 27} 
                              strokeDashoffset={(2 * Math.PI * 27) * (1 - Math.min(100, Math.max(0, analytics.latest.score)) / 100)} />
                    </svg>
                    <div className="absolute text-center">
                      <div className="text-xs font-black text-slate-900 leading-none">{analytics.latest.score}%</div>
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-[9px] font-black text-slate-400 uppercase tracking-wider leading-none">Accuracy</div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-sm font-extrabold text-slate-900">{analytics.latest.planned}</span>
                      <span className="text-[8px] font-bold text-slate-500 uppercase">Target</span>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-sm font-extrabold text-amber-600">+{analytics.latest.unplanned}</span>
                      <span className="text-[8px] font-bold text-amber-500 uppercase">Extra</span>
                    </div>
                  </div>
                </div>

                {/* Divider line */}
                <div className="w-px h-10 bg-slate-100 dark:bg-slate-800/80 shrink-0" />

                {/* Over-Prep (Waste) section */}
                <div className="flex items-center gap-2.5">
                  <div className="relative w-[64px] h-[64px] flex items-center justify-center shrink-0">
                    <svg width="64" height="64" className="-rotate-90">
                      <circle cx="32" cy="32" r="27" fill="none" stroke="#f1f5f9" strokeWidth="8" className="dark:stroke-slate-800" />
                      <circle cx="32" cy="32" r="27" fill="none" stroke="var(--color-rose-500)" strokeWidth="8" strokeLinecap="round" 
                              strokeDasharray={2 * Math.PI * 27} 
                              strokeDashoffset={(2 * Math.PI * 27) * (1 - Math.min(100, Math.max(0, wastePercent)) / 100)} />
                    </svg>
                    <div className="absolute text-center">
                      <div className="text-xs font-black text-slate-900 leading-none">{wastePercent}%</div>
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-[9px] font-black text-slate-400 uppercase tracking-wider leading-none">Waste Ratio</div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-sm font-extrabold text-rose-600">{analytics.latest.waste}</span>
                      <span className="text-[8px] font-bold text-rose-500 uppercase">Wasted</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <h3 className="font-bold text-slate-800 text-sm mb-5">Historical Efficiency Trend</h3>
          <div className="h-[200px] w-full">
            {analytics.history.length < 2 ? (
              <div className="w-full h-full bg-slate-50 flex items-center justify-center rounded-xl text-slate-400 text-[10px] font-bold">NOT ENOUGH DATA</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.history} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorEff" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-blue-600)" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="var(--color-blue-600)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: '500' }} />
                  <YAxis hide domain={['dataMin - 5', 'dataMax + 5']} />
                  <Tooltip contentStyle={{ borderRadius: '0.75rem', border: '1px solid #e2e8f0', boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)' }} />
                  <Area type="monotone" dataKey="efficiency" stroke="var(--color-blue-600)" strokeWidth={2} fillOpacity={1} fill="url(#colorEff)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-4">Operational Peaks</p>
          <div className="mb-4">
            <div className="text-xs text-slate-500 font-medium">Peak Waste (Highest Overestimate)</div>
            <div className="text-xl font-bold text-rose-600">{analytics.insights.peakWasteDay}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Peak Surge (Highest Underestimate)</div>
            <div className="text-xl font-bold text-amber-600">{analytics.insights.peakUnplannedDay}</div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">Waste Criticality</p>
          <p className="text-[10px] text-rose-500 font-bold uppercase mt-0.5 mb-4">Overestimated Items (Prepped too much)</p>
          {analytics.insights.topWastedItems.length ? (
            <div className="space-y-3">
              {analytics.insights.topWastedItems.map((item, i) => (
                <div key={i} className="flex justify-between items-baseline border-b border-slate-50 pb-2 last:border-none last:pb-0">
                  <span className="text-xs font-semibold text-slate-800 uppercase tracking-tight">{item.name}</span>
                  <span className="text-xs font-black text-rose-600">{item.value} U Wasted</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-slate-400">No waste data</div>
          )}
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">Demand Volatility</p>
          <p className="text-[10px] text-amber-600 font-bold uppercase mt-0.5 mb-4">Underestimated Items (Had to prep extra)</p>
          {analytics.insights.topUnplannedItems.length ? (
            <div className="space-y-3">
              {analytics.insights.topUnplannedItems.map((item, i) => (
                <div key={i} className="flex justify-between items-baseline border-b border-slate-50 pb-2 last:border-none last:pb-0">
                  <span className="text-xs font-semibold text-slate-800 uppercase tracking-tight">{item.name}</span>
                  <span className="text-xs font-black text-amber-600">+{item.value} U Extra</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-slate-400">No data</div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col transition-all duration-300">
        <div 
          onClick={() => setIsAuditOpen(!isAuditOpen)}
          className="px-6 py-4 flex items-center justify-between cursor-pointer select-none hover:bg-slate-50/50 dark:hover:bg-slate-800/10 transition-colors"
        >
          <div className="flex items-center gap-3">
            <h4 className="font-bold text-slate-800 text-sm">Audit Registry</h4>
            <span className="px-2 py-0.5 text-[10px] font-black bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-full">
              {sheets.length} {sheets.length === 1 ? 'Shift' : 'Shifts'} Recorded
            </span>
          </div>
          <div className="flex items-center gap-4">
            {isAuditOpen && (
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  clearHistory();
                }} 
                className="text-xs text-blue-600 font-bold hover:underline print:hidden transition-colors"
              >
                Purge Database
              </button>
            )}
            <svg 
              className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${isAuditOpen ? 'rotate-180' : ''}`} 
              fill="none" 
              viewBox="0 0 24 24" 
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isAuditOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className="overflow-hidden border-t border-slate-100 dark:border-slate-800/50"
            >
              <div className="overflow-x-auto">
                {sheets.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 font-bold text-sm">No shift history yet.</div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="pb-4 px-6 pt-4 text-xs text-slate-400 font-semibold uppercase tracking-wider text-left">Date & Drops</th>
                        <th className="pb-4 px-6 pt-4 text-xs text-slate-400 font-semibold uppercase tracking-wider text-center">Score</th>
                        <th className="pb-4 px-6 pt-4 text-xs text-slate-400 font-semibold uppercase tracking-wider text-center">Yield</th>
                        <th className="pb-4 px-6 pt-4 text-xs text-slate-400 font-semibold uppercase tracking-wider text-center">Waste</th>
                        <th className="pb-4 px-6 pt-4 text-xs text-slate-400 font-semibold uppercase tracking-wider text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm">
                      {[...sheets].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(s => {
                        const planTotal = s.plan?.reduce((a, b) => a + (b.target || 0), 0) || 1;
                        const acc = Math.round(((s.totalProduced - (s.totalWaste || 0)) / planTotal) * 100);
                        const isSel = selectedSheetId === s.id;
                        
                        return (
                          <React.Fragment key={s.id}>
                            <tr 
                              onClick={() => setSelectedSheetId(isSel ? null : s.id)}
                              className={`border-b border-slate-50 cursor-pointer transition-colors ${isSel ? 'bg-slate-50' : 'hover:bg-slate-50'}`}
                            >
                              <td className="py-4 px-6 font-medium">
                                <span className="block text-slate-900">{s.date}</span>
                                <span className="text-xs text-slate-500 font-normal">{s.storeIdentity || ''}</span>
                              </td>
                              <td className="py-4 px-6 text-center">
                                <span className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide ${acc >= 90 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                  {acc}%
                                </span>
                              </td>
                              <td className="py-4 px-6 text-center font-medium text-slate-900">{s.totalProduced}</td>
                              <td className="py-4 px-6 text-center font-medium text-slate-900">{s.totalWaste || 0}</td>
                              <td className="py-4 px-6 text-right">
                                <button 
                                  onClick={(e) => deleteSheet(s.id, e)}
                                  className="text-slate-300 hover:text-rose-500 transition-colors px-2"
                                >
                                  ✕
                                </button>
                              </td>
                            </tr>
                            {isSel && (
                              <tr>
                                <td colSpan={5} className="p-0 border-b border-slate-100">
                                  <div className="bg-slate-50 p-6">
                                    <div className="bg-white rounded-xl overflow-hidden border border-slate-200 shadow-sm">
                                      <table className="w-full text-left">
                                        <thead className="text-xs text-slate-400 font-semibold uppercase tracking-wider border-b border-slate-100">
                                          <tr>
                                            <th className="px-4 py-3">Product</th>
                                            <th className="px-4 py-3 text-center">Produced</th>
                                            <th className="px-4 py-3 text-center">Waste</th>
                                          </tr>
                                        </thead>
                                        <tbody className="text-sm">
                                          {s.plan?.filter(p => p.actualProduced && p.actualProduced > 0).length ? (
                                            s.plan.filter(p => p.actualProduced && p.actualProduced > 0).map(p => (
                                              <tr key={p.templateId} className="border-b border-slate-50 last:border-0">
                                                <td className="px-4 py-3 font-medium text-slate-900">
                                                  {TEMPLATES.find(t => t.id === p.templateId)?.name || p.templateId}
                                                </td>
                                                <td className="px-4 py-3 text-center text-slate-600">
                                                  {p.actualProduced}
                                                </td>
                                                <td className="px-4 py-3 text-center text-slate-600">
                                                  {p.actualWaste || 0}
                                                </td>
                                              </tr>
                                            ))
                                          ) : (
                                            <tr><td colSpan={3} className="px-4 py-6 text-center text-sm text-slate-400">No production data</td></tr>
                                          )}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {passwordModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPasswordModal({ isOpen: false, actionType: 'purge' })}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            
            {/* Modal Box */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: 'spring', duration: 0.3 }}
              className="relative w-full max-w-md overflow-hidden rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl z-10"
            >
              <div className="flex items-start gap-4 text-left">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wide">
                    Authorization Required
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    This action will permanently delete items from your audit history. Please enter the master password to authorize this action.
                  </p>
                  
                  <div className="mt-4">
                    <input
                      type="password"
                      autoFocus
                      placeholder="Enter master password"
                      value={passwordInput}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        if (passwordModal.errorMessage) {
                          setPasswordModal(prev => ({ ...prev, errorMessage: '' }));
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handlePasswordConfirm();
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                    />
                    {passwordModal.errorMessage && (
                      <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                        {passwordModal.errorMessage}
                      </p>
                    )}
                  </div>
                  
                  <div className="mt-6 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setPasswordModal({ isOpen: false, actionType: 'purge' })}
                      className="px-4 py-2 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handlePasswordConfirm}
                      className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 border border-rose-600 shadow-sm transition-colors"
                    >
                      Authorize & Delete
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
