import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AppState, Preset } from '../types';
import { TEMPLATES } from '../data';
import { getDropWindows } from '../lib/utils';
import { Settings as SettingsIcon, AlertCircle, Save, Upload, Trash2, CheckCircle2, Factory } from 'lucide-react';

export function Config({ state, updateState, updateSettings, onTabChange }: { state: AppState; updateState: any; updateSettings: any; onTabChange?: (tab: string) => void }) {
  const [presetName, setPresetName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const drops = state.settings.numDrops || 6;
  const scheduleTimes = getDropWindows(state.settings);

  const savePreset = () => {
    const name = presetName.trim();
    if (!name) {
      alert('Enter a preset name.');
      return;
    }
    
    const newPreset: Preset = {
      id: Math.random().toString(36).slice(2),
      name,
      openTime: state.settings.openTime,
      closeTime: state.settings.closeTime,
      storeIdentity: state.settings.storeIdentity || '',
      numDrops: state.settings.numDrops,
      customDropTimes: state.settings.customDropTimes,
      targets: state.pendingTargets || {},
      prefilledDrops: state.pendingDrops || undefined
    };
    
    updateSettings({
      profiles: [...(state.settings.profiles || []), newPreset],
      activeProfileId: newPreset.id
    });
    
    updateState({ pendingTargets: null, pendingDrops: null });
    setPresetName('');
    alert(`Preset "${name}" saved.`);
  };

  const deletePreset = (id: string) => {
    if (confirmDeleteId === id) {
      updateSettings({
        profiles: (state.settings.profiles || []).filter(p => p.id !== id),
        activeProfileId: state.settings.activeProfileId === id ? null : state.settings.activeProfileId
      });
      setConfirmDeleteId(null);
    } else {
      setConfirmDeleteId(id);
    }
  };

  const loadPreset = (id: string) => {
    const p = (state.settings.profiles || []).find(x => x.id === id);
    if (!p) return;
    
    updateSettings({
      openTime: p.openTime,
      closeTime: p.closeTime,
      storeIdentity: p.storeIdentity || state.settings.storeIdentity,
      activeProfileId: p.id,
      numDrops: p.numDrops || 6,
      customDropTimes: p.customDropTimes || []
    });
    
    updateState((prev: AppState) => {
      const newPlan = [...prev.plan];
      if (p.targets && Object.keys(p.targets).length) {
        Object.entries(p.targets).forEach(([tid, target]) => {
          const exIdx = newPlan.findIndex(x => x.templateId === tid);
          if (exIdx >= 0) {
            newPlan[exIdx] = { ...newPlan[exIdx], target, need: Math.max(0, target - newPlan[exIdx].carryOver) };
          } else {
            newPlan.push({ templateId: tid, target, carryOver: 0, need: target });
          }
        });
      }
      
      const newWorkbook = { ...prev.workbook };
      if (p.prefilledDrops) {
        Object.entries(p.prefilledDrops).forEach(([tid, dropsObj]) => {
          const drops: any = {};
          Object.entries(dropsObj).forEach(([idx, qty]) => {
            drops[parseInt(idx)] = { qty: String(qty), checked: false };
          });
          newWorkbook[tid] = { drops, coChecked: false, waste: '', unplanned: '' };
        });
      }
      
      return { plan: newPlan, workbook: newWorkbook };
    });
    
    alert(`Preset "${p.name}" loaded.`);
    if (onTabChange) {
      onTabChange('prepguide');
    }
  };

  const updateDropTime = (idx: number, val: string) => {
    const n = state.settings.numDrops || 6;
    const base = getDropWindows({ ...state.settings, customDropTimes: [] }).map(d => d.time);
    const custom = state.settings.customDropTimes && state.settings.customDropTimes.length === n 
      ? [...state.settings.customDropTimes] 
      : [...base];
      
    custom[idx] = val;
    updateSettings({ customDropTimes: custom });
  };

  const onDropsChange = (val: string) => {
    updateSettings({ numDrops: parseInt(val), customDropTimes: [] });
  };

  const clearHistory = () => {
    setPasswordModalOpen(true);
    setPasswordInput('');
    setPasswordError('');
  };

  const handlePasswordConfirm = () => {
    if (passwordInput !== 'Livemas') {
      setPasswordError('Invalid authorization password.');
      return;
    }
    updateState({ sheets: [] });
    setPasswordModalOpen(false);
    setPasswordInput('');
    alert('History purged.');
  };



  return (
    <div className="space-y-5 pb-10">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">System Configuration</h2>
          <p className="text-xs text-slate-500 font-medium mt-1">Global Operational & Preset Standards</p>
        </div>
        <div className="flex gap-6 mt-4 md:mt-0">
          <div>
            <span className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Stored Presets</span>
            <span className="block text-2xl font-bold text-slate-900">{(state.settings.profiles || []).length}</span>
          </div>
          <div>
            <span className="block text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Shift Window</span>
            <span className="block text-2xl font-bold text-slate-900">{state.settings.openTime || '—'} - {state.settings.closeTime || '—'}</span>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_380px] gap-6">
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <h3 className="font-bold text-slate-800 text-sm mb-5 flex items-center gap-2">
              <Factory className="w-4 h-4 text-blue-600" />
              Restaurant Identity
            </h3>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Store Number / Shift Label</label>
            <input 
              className="w-full bg-white border border-slate-200 rounded-md px-4 py-3 font-medium text-lg text-slate-900 outline-none uppercase transition-all focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-slate-300"
              type="text" 
              value={state.settings.storeIdentity} 
              placeholder="E.G. UNIT #0000" 
              onChange={(e) => updateSettings({ storeIdentity: e.target.value })} 
            />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <h3 className="font-bold text-slate-800 text-sm mb-5 flex items-center gap-2">
              <SettingsIcon className="w-4 h-4 text-blue-600" />
              Operational Parameters
            </h3>
            
            <div className="grid grid-cols-2 gap-5 mb-7">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Opening Time</label>
                <input 
                  className="w-full bg-white border border-slate-200 rounded-md px-4 py-3 font-medium text-slate-900 outline-none transition-all focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  type="time" 
                  value={state.settings.openTime} 
                  onChange={(e) => updateSettings({ openTime: e.target.value })} 
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Closing Threshold</label>
                <input 
                  className="w-full bg-white border border-slate-200 rounded-md px-4 py-3 font-medium text-slate-900 outline-none transition-all focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  type="time" 
                  value={state.settings.closeTime} 
                  onChange={(e) => updateSettings({ closeTime: e.target.value })} 
                />
              </div>
            </div>

            <div className="flex justify-between items-end mb-3">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Daily Prep Frequency</label>
                <div className="text-2xl font-bold text-slate-900">{drops} Drops</div>
              </div>
              <span className="text-xs font-bold bg-slate-100 text-slate-500 px-3 py-1 rounded-md tracking-wide">
                Recommended: 6 Drops
              </span>
            </div>
            
            <input 
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 outline-none mb-6"
              type="range" 
              min="2" max="10" step="1" 
              value={drops}
              onChange={(e) => onDropsChange(e.target.value)} 
            />

            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Precision Schedule Editor</div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-3">
              {scheduleTimes.map((t, i) => (
                <div key={i} className="bg-white border border-slate-200 rounded-md p-2.5 text-center shadow-sm focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-transparent transition-all">
                  <div className="text-[10px] font-bold uppercase text-slate-500 tracking-wider mb-1">{t.label}</div>
                  <input 
                    type="time" 
                    className="w-full bg-transparent border-none outline-none font-medium text-sm text-slate-900 text-center cursor-pointer"
                    value={t.time} 
                    onChange={(e) => updateDropTime(i, e.target.value)} 
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 h-full">
          <div className="flex justify-between items-center mb-5">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <Save className="w-4 h-4 text-blue-600" />
              Kitchen Presets
            </h3>
            {(state.pendingTargets || state.pendingDrops) && (
              <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2 py-0.5 rounded uppercase flex items-center gap-1 tracking-wide">
                <CheckCircle2 className="w-3 h-3" />
                Pending Data
              </span>
            )}
          </div>
          
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">New Configuration Name</label>
          <input 
            className="w-full bg-white border border-slate-200 rounded-md px-4 py-2 font-medium text-sm text-slate-900 outline-none transition-all focus:ring-2 focus:ring-blue-500 focus:border-transparent uppercase mb-3 placeholder:text-slate-300"
            type="text" 
            placeholder="ENTER NAME..." 
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
          />
          <button 
            onClick={savePreset}
            className="w-full bg-blue-600 text-white rounded-md py-2 font-bold uppercase tracking-wider text-xs mb-5 hover:bg-blue-700 transition-colors shadow-sm flex justify-center items-center gap-2"
          >
            <Save className="w-4 h-4" />
            Store New Preset
          </button>
          
          <div className="h-px bg-slate-100 mb-4" />
          
          <div className="max-h-[400px] overflow-y-auto space-y-2 pr-2">
            {!(state.settings.profiles?.length) ? (
              <div className="text-center p-8 text-xs font-bold uppercase tracking-wider text-slate-400 border border-dashed border-slate-200 rounded-md">
                No Saved Presets
              </div>
            ) : (
              state.settings.profiles.map(p => (
                <div key={p.id} className={`flex justify-between items-center p-3 rounded-md border transition-all ${
                  state.settings.activeProfileId === p.id 
                    ? 'border-blue-500 bg-blue-50' 
                    : 'border-slate-200 bg-white'
                }`}>
                  <div>
                    <div className="text-sm font-bold text-slate-900 leading-tight uppercase">{p.name}</div>
                    <div className="text-xs font-medium text-slate-500 mt-0.5">{p.numDrops || 6} Drop Configuration</div>
                  </div>
                  <div className="flex gap-1">
                    {confirmDeleteId === p.id ? (
                      <div className="flex gap-1">
                        <button onClick={() => setConfirmDeleteId(null)} className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-bold uppercase hover:bg-slate-200">Cancel</button>
                        <button onClick={() => deletePreset(p.id)} className="px-2 py-1 bg-rose-600 text-white rounded text-xs font-bold uppercase hover:bg-rose-700 shadow-sm">Confirm</button>
                      </div>
                    ) : (
                      <>
                        <button onClick={() => loadPreset(p.id)} className="w-7 h-7 flex items-center justify-center bg-white border border-slate-200 rounded text-slate-500 hover:text-blue-600 hover:border-blue-200 transition-colors shadow-sm" title="Load">
                          <Upload className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => deletePreset(p.id)} className="w-7 h-7 flex items-center justify-center bg-white border border-slate-200 rounded text-slate-500 hover:text-rose-600 hover:border-rose-200 transition-colors shadow-sm" title="Delete">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>



      <div className="bg-white rounded-xl border border-rose-200 shadow-sm p-6 text-center mt-6 flex flex-col items-center">
        <h3 className="font-bold text-rose-600 text-sm mb-1 flex items-center justify-center gap-2">
          <AlertCircle className="w-4 h-4" />
          Danger Zone
        </h3>
        <p className="text-xs text-slate-500 font-medium mb-4">Irreversible Actions</p>
        <button 
          onClick={clearHistory}
          className="bg-rose-50 text-rose-600 border border-rose-200 rounded-md px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-rose-100 transition-colors"
        >
          Purge Entire System History
        </button>
      </div>

      <AnimatePresence>
        {passwordModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPasswordModalOpen(false)}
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
                    This action will permanently purge the entire system history. Please enter the master password to authorize this action.
                  </p>
                  
                  <div className="mt-4">
                    <input
                      type="password"
                      autoFocus
                      placeholder="Enter master password"
                      value={passwordInput}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        if (passwordError) {
                          setPasswordError('');
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handlePasswordConfirm();
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                    />
                    {passwordError && (
                      <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                        {passwordError}
                      </p>
                    )}
                  </div>
                  
                  <div className="mt-6 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setPasswordModalOpen(false)}
                      className="px-4 py-2 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handlePasswordConfirm}
                      className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 border border-rose-600 shadow-sm transition-colors"
                    >
                      Authorize & Purge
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
