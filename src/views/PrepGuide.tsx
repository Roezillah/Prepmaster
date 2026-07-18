import React, { useRef, useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { AppState, Drop } from '../types';
import { PAGES_CFG, TEMPLATES } from '../data';
import { getDropWindows, isOnceADay } from '../lib/utils';
import { Printer, Save, CheckCircle, AlertTriangle, X } from 'lucide-react';

export function PrepGuide({ state, updateState, onTabChange }: { state: AppState; updateState: any; onTabChange?: (tab: string) => void }) {
  const [isGenerating, setIsGenerating] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState(88);
  const [scale, setScale] = useState(1);
  const [viewMode, setViewMode] = useState<'full' | 'drop'>('full');
  const [verificationError, setVerificationError] = useState<{
    missing: Array<{ itemName: string; dropLabel: string; dropTime: string }>;
  } | null>(null);

  const [currentTimeMins, setCurrentTimeMins] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setCurrentTimeMins(d.getHours() * 60 + d.getMinutes());
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const parseTime = (timeStr: string): number => {
    if (!timeStr) return 0;
    const [h, m] = timeStr.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const drops = getDropWindows(state.settings);
  const nDrops = drops.length;
  const dateStr = new Date().toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase();

  const getPlan = (id: string) => state.plan.find(p => p.templateId === id) || { target: 0, carryOver: 0, need: 0 };
  const getEntry = (id: string) => state.workbook[id] || { drops: {}, coChecked: false, waste: '', unplanned: '' };

  const getActiveMicInitials = () => {
    const am = state.activeMic;
    if (am === 'opening' && state.openingMic.trim()) return state.openingMic.trim().split(' ').filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 3);
    if (am === 'closing' && state.closingMic.trim()) return state.closingMic.trim().split(' ').filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 3);
    return null;
  };

  const isMicReady = () => {
    const am = state.activeMic;
    return am && ((am === 'opening' && state.openingMic.trim()) || (am === 'closing' && state.closingMic.trim()));
  };

  const toggleMic = (which: 'opening' | 'closing') => {
    updateState((prev: AppState) => ({
      activeMic: prev.activeMic === which ? null : which
    }));
  };

  const toggleDrop = (tid: string, idx: number) => {
    if (!isMicReady()) {
      alert('Select and name a mic first.');
      return;
    }
    updateState((prev: AppState) => {
      const wb = { ...prev.workbook };
      const e = wb[tid] || { drops: {}, coChecked: false, waste: '', unplanned: '' };
      const cur = e.drops[idx]?.checked;
      const dropsObj = { ...e.drops };
      dropsObj[idx] = {
        ...(dropsObj[idx] || { qty: '' }),
        checked: !cur,
        initials: !cur ? (getActiveMicInitials() || '✓') : null
      };
      wb[tid] = { ...e, drops: dropsObj };
      return { workbook: wb };
    });
  };

  const toggleCO = (tid: string) => {
    updateState((prev: AppState) => {
      const wb = { ...prev.workbook };
      const e = wb[tid] || { drops: {}, coChecked: false, waste: '', unplanned: '' };
      wb[tid] = { ...e, coChecked: !e.coChecked };
      return { workbook: wb };
    });
  };

  const updateDrop = (tid: string, idx: number, val: string) => {
    updateState((prev: AppState) => {
      const wb = { ...prev.workbook };
      const e = wb[tid] || { drops: {}, coChecked: false, waste: '', unplanned: '' };
      const dropsObj = { ...e.drops };
      dropsObj[idx] = { ...(dropsObj[idx] || { checked: false, initials: null }), qty: val };
      wb[tid] = { ...e, drops: dropsObj };
      return { workbook: wb };
    });
  };

  const updateLog = (tid: string, field: 'unplanned' | 'waste', val: string) => {
    updateState((prev: AppState) => {
      const wb = { ...prev.workbook };
      const e = wb[tid] || { drops: {}, coChecked: false, waste: '', unplanned: '' };
      wb[tid] = { ...e, [field]: val };
      return { workbook: wb };
    });
  };

  const generatePDF = async () => {
    setIsGenerating(true);
    try {
      const pdf = new jsPDF({ unit: 'px', format: [794, 1123], orientation: 'portrait', compress: true });
      const pages = document.querySelectorAll('.pg-page');
      
      for (let i = 0; i < pages.length; i++) {
        const pg = pages[i] as HTMLElement;
        const origTransform = pg.style.transform;
        const origMargin = pg.style.marginBottom;
        const origShadow = pg.style.boxShadow;
        
        pg.style.transform = 'none';
        pg.style.marginBottom = '0';
        pg.style.boxShadow = 'none';
        pg.style.borderRadius = '0';
        
        const canvas = await html2canvas(pg, { scale: 2, useCORS: true, logging: false, width: 794, height: 1123 });
        
        pg.style.transform = origTransform;
        pg.style.marginBottom = origMargin;
        pg.style.boxShadow = origShadow;
        pg.style.borderRadius = '2rem'; // restore tailwind class
        
        const img = canvas.toDataURL('image/jpeg', 1.0);
        if (i > 0) pdf.addPage([794, 1123], 'portrait');
        pdf.addImage(img, 'JPEG', 0, 0, 794, 1123);
      }
      
      const fileDate = new Date().toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase().replace(/ /g, '_');
      pdf.save(`Prep_Guide_${fileDate}.pdf`);
    } catch (err) {
      console.error(err);
      alert('Error generating PDF');
    }
    setIsGenerating(false);
  };

  const saveToPreset = () => {
    const targets: Record<string, number> = {};
    const pendingDrops: Record<string, Record<string, string>> = {};
    
    state.plan.forEach(p => { if (p.target > 0) targets[p.templateId] = p.target; });
    
    Object.entries(state.workbook).forEach(([tid, data]) => {
      const itemDrops: Record<string, string> = {};
      let has = false;
      if (data.drops) {
        Object.entries(data.drops).forEach(([idx, e]) => {
          if (e.qty && e.qty !== '0') {
            itemDrops[idx] = e.qty;
            has = true;
          }
        });
      }
      if (has) pendingDrops[tid] = itemDrops;
    });
    
    updateState({
      pendingTargets: Object.keys(targets).length ? targets : null,
      pendingDrops: Object.keys(pendingDrops).length ? pendingDrops : null
    });
    
    if (onTabChange) {
      onTabChange('config');
    }
  };

  const verifyDay = () => {
    // Check if all drops are verified
    const missing: Array<{ itemName: string; dropLabel: string; dropTime: string }> = [];
    
    for (const pg of PAGES_CFG) {
      for (const sec of pg.sections) {
        for (const t of TEMPLATES.filter(sec.matcher as any)) {
          const e = getEntry(t.id);
          for (let i = 0; i < drops.length; i++) {
            const d = e.drops[i];
            if (d?.qty && d.qty !== '0' && d.qty !== '' && !d.checked) {
              missing.push({
                itemName: t.name,
                dropLabel: drops[i].label,
                dropTime: drops[i].time
              });
            }
          }
        }
      }
    }

    if (missing.length > 0) {
      setVerificationError({ missing });
      return;
    }
    
    const todayISO = new Date().toISOString().split('T')[0];
    const finalPlan = TEMPLATES.map(t => {
      const p = getPlan(t.id);
      const e = getEntry(t.id);
      let prod = 0;
      if (e.drops) Object.values(e.drops).forEach(d => prod += parseInt(d.qty) || 0);
      return { 
        templateId: t.id, 
        target: p.target, 
        actualProduced: prod, 
        actualWaste: parseInt(e.waste) || 0, 
        unplanned: parseInt(e.unplanned) || 0 
      };
    });
    
    updateState((prev: AppState) => ({
      sheets: [...prev.sheets, {
        id: Date.now().toString(),
        date: todayISO,
        storeIdentity: prev.settings.storeIdentity || 'UNIT #0000',
        plan: finalPlan,
        totalProduced: finalPlan.reduce((a, b) => a + (b.actualProduced || 0), 0),
        totalWaste: finalPlan.reduce((a, b) => a + (b.actualWaste || 0), 0)
      }],
      workbook: {},
      footerNotes: ['', '']
    }));
    
    alert('Audit record stored. Sheet reset for next drop.');
  };

  // Adjust scale dynamically and measure sticky header height
  useEffect(() => {
    const handleResize = () => {
      if (wrapRef.current) {
        const avail = wrapRef.current.parentElement!.clientWidth - 64;
        setScale(avail < 794 ? avail / 794 : 1);
      }
      if (headerRef.current) {
        setHeaderHeight(headerRef.current.offsetHeight);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    const observer = new ResizeObserver(handleResize);
    if (headerRef.current) {
      observer.observe(headerRef.current);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      observer.disconnect();
    };
  }, []);

  const W = 794 - 24;
  const specW = 130, totalW = 72, logW = 110;
  const segs = nDrops + 1;
  const segW = Math.floor((W - specW - totalW - logW) / segs);
  const actualSpecW = W - totalW - logW - segW * segs;

  const activeMicText = state.activeMic === 'opening' ? state.openingMic : state.closingMic;

  const parsedDrops = drops.map((d, idx) => {
    const dropMins = parseTime(d.time);
    const readyMins = parseTime(d.readyTime);
    return {
      index: idx,
      label: d.label,
      time: d.time,
      readyTime: d.readyTime,
      dropMins,
      readyMins
    };
  });

  let activeDropIdx = -1;
  let nextDropIdx = -1;

  for (let i = 0; i < parsedDrops.length; i++) {
    const d = parsedDrops[i];
    if (currentTimeMins >= d.dropMins && currentTimeMins < d.readyMins) {
      activeDropIdx = i;
      break;
    }
  }

  if (activeDropIdx === -1) {
    for (let i = 0; i < parsedDrops.length; i++) {
      if (parsedDrops[i].dropMins > currentTimeMins) {
        nextDropIdx = i;
        break;
      }
    }
  }

  const getShortDropLabel = (label: string) => {
    return label
      .replace('DROP 0', 'D')
      .replace('DROP ', 'D')
      .replace('CYCLE 0', 'C')
      .replace('MORNING', 'AM')
      .replace('FINAL', 'PM');
  };

  const targetDropIdx = activeDropIdx !== -1 ? activeDropIdx : (nextDropIdx !== -1 ? nextDropIdx : (parsedDrops.length > 0 ? parsedDrops.length - 1 : 0));
  const targetDrop = parsedDrops[targetDropIdx] || { label: 'DROP 01', time: '10:00', readyTime: '10:45' };

  let populatedCount = 0;
  let checkedCount = 0;
  for (const pg of PAGES_CFG) {
    for (const sec of pg.sections) {
      for (const t of TEMPLATES.filter(sec.matcher as any)) {
        const e = getEntry(t.id);
        const drop: Partial<Drop> = (e.drops[targetDropIdx] || {}) as any;
        if (drop.qty && drop.qty !== '0' && drop.qty !== '') {
          populatedCount++;
          if (drop.checked) {
            checkedCount++;
          }
        }
      }
    }
  }
  const progressPct = populatedCount > 0 ? Math.round((checkedCount / populatedCount) * 100) : 0;

  return (
    <div className="space-y-5 pb-10" ref={wrapRef}>
      <div ref={headerRef} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 md:px-7 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 sticky top-[64px] z-40">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Prep Guide</h2>
          <p className="text-xs text-slate-500 font-medium mt-1">Production Drop Logs</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto justify-end">
          {/* View Toggle Segmented Control */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-inner">
            <button
              onClick={() => setViewMode('full')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
                viewMode === 'full' 
                  ? 'bg-white text-slate-950 shadow-sm border border-slate-200/50 font-extrabold' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Full Sheet
            </button>
            <button
              onClick={() => setViewMode('drop')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
                viewMode === 'drop' 
                  ? 'bg-white text-slate-950 shadow-sm border border-slate-200/50 font-extrabold' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Drop View
            </button>
          </div>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Active Mic:</span>
            <button 
              onClick={() => toggleMic('opening')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold uppercase transition-all border ${
                state.activeMic === 'opening' 
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm' 
                  : 'bg-white text-slate-500 border-slate-200'
              }`}
            >
              {state.openingMic.trim().split(' ').filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 3) || 'OPEN'} MIC
            </button>
            <button 
              onClick={() => toggleMic('closing')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold uppercase transition-all border ${
                state.activeMic === 'closing' 
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm' 
                  : 'bg-white text-slate-500 border-slate-200'
              }`}
            >
              {state.closingMic.trim().split(' ').filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 3) || 'CLOSE'} MIC
            </button>
            {state.activeMic && (
              <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider animate-pulse ml-1">
                {activeMicText || (state.activeMic === 'opening' ? 'Opening' : 'Closing')} ACTIVE
              </span>
            )}
          </div>
          
          <button 
            onClick={generatePDF} 
            disabled={isGenerating}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md text-xs font-bold uppercase tracking-wider hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            {isGenerating ? 'Generating...' : 'PDF'}
          </button>
          <button 
            onClick={saveToPreset}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-md text-xs font-bold uppercase tracking-wider hover:bg-slate-200 transition-colors border border-slate-200"
          >
            <Save className="w-4 h-4" />
            Save Pattern
          </button>
          <button 
            onClick={verifyDay}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-md text-xs font-bold uppercase tracking-wider hover:bg-emerald-700 transition-colors shadow-sm"
          >
            <CheckCircle className="w-4 h-4" />
            Verify Day
          </button>
        </div>
      </div>

      {/* Floating Aligned Drop Headers */}
      <div 
        className={`sticky z-30 w-full hidden md:flex justify-center pointer-events-none print:hidden ${viewMode === 'drop' ? '!hidden' : ''}`} 
        style={{ 
          top: `${64 + headerHeight}px`,
          justifyContent: scale < 1 ? 'flex-start' : 'center',
          marginBottom: scale < 1 ? `-${48 * (1 - scale)}px` : 0
        }}
      >
        <div 
          className={`w-[794px] bg-slate-900 text-white shadow-xl border border-slate-800 rounded-xl px-3 py-1 flex pointer-events-auto ${scale < 1 ? 'origin-top-left' : 'origin-top'}`}
          style={{ transform: `scale(${scale})` }}
        >
          {/* Specification column spacer */}
          <div style={{ width: actualSpecW }} className="border-r border-slate-800 px-3 py-1 flex items-center">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Specification</span>
          </div>

          {/* PROD Total spacer */}
          <div style={{ width: totalW }} className="border-r border-slate-800 px-1 py-1 flex flex-col items-center justify-center">
            <span className="text-[7px] font-bold uppercase text-slate-400">PROD</span>
            <span className="text-[9px] font-black text-slate-200 mt-0.5">TOTAL</span>
          </div>

          {/* Drops Columns */}
          {parsedDrops.map((d, idx) => {
            const isActive = idx === activeDropIdx;
            const isNext = idx === nextDropIdx;
            let bgClass = "bg-white text-slate-900 border-slate-200 font-bold shadow-sm";
            let indicator = null;

            if (isActive) {
              bgClass = "bg-emerald-500 text-white border-emerald-400 font-bold ring-2 ring-emerald-400/30";
              indicator = <span className="absolute -top-0.5 -right-0.5 flex h-1.5 w-1.5"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span><span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span></span>;
            } else if (isNext) {
              bgClass = "bg-blue-600 text-white border-blue-500 font-bold shadow-sm";
            }

            const shortLabel = getShortDropLabel(d.label);

            return (
              <div 
                key={idx} 
                style={{ width: segW }} 
                className="border-r border-slate-800 px-1 py-1 flex flex-col items-center justify-center relative shrink-0"
                title={`${d.label} - Drop: ${d.time}, Ready: ${d.readyTime}`}
              >
                <div className="text-[7px] text-slate-400 font-bold uppercase truncate max-w-full leading-none mb-0.5">{shortLabel}</div>
                <div className={`text-[8px] font-bold px-1 py-0.5 rounded border ${bgClass} text-center w-full relative leading-none`}>
                  {d.time}
                  {indicator}
                </div>
                <div className="text-[7px] text-slate-500 font-semibold mt-0.5 leading-none">{d.readyTime}</div>
              </div>
            );
          })}

          {/* Carryover Column */}
          <div style={{ width: segW }} className="border-r border-slate-800 px-1 py-1 flex flex-col items-center justify-center shrink-0">
            <span className="text-[7px] font-bold uppercase text-slate-400 leading-none">CARRY</span>
            <span className="text-[7px] font-bold uppercase text-slate-400 leading-none mt-0.5">OVER</span>
          </div>

          {/* Log Column */}
          <div style={{ width: logW }} className="p-1 flex items-center justify-center shrink-0">
            <div className="grid grid-cols-2 w-full text-center text-[7px] font-bold text-slate-400">
              <span className="border-r border-slate-800">EXTRA</span>
              <span>WASTE</span>
            </div>
          </div>
        </div>
      </div>

      {viewMode === 'drop' && (
        <div className="w-full max-w-xl mx-auto space-y-6 px-4 md:px-0 print:hidden pb-12">
          {/* Sticky Drop Header Wrapper */}
          <div 
            id="drop-view-header-sticky"
            className="sticky z-30 space-y-4 bg-slate-50 dark:bg-[#090d16] py-4 -mx-4 px-4 md:mx-0 md:px-0 border-b border-slate-200/50 dark:border-slate-800/30 shadow-sm md:shadow-none transition-all duration-200"
            style={{ top: `${64 + headerHeight}px` }}
          >
            {/* Drop Info Card Header */}
            <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-xl border border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-slate-800/40 to-transparent pointer-events-none" />
              
              <div className="relative z-10 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold bg-blue-500 text-white px-2 py-0.5 rounded-full uppercase tracking-wider">
                    {activeDropIdx !== -1 ? '● Current Drop' : '● Next Drop'}
                  </span>
                  <span className="text-[9px] font-bold bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full uppercase tracking-wider">
                    {targetDropIdx + 1} of {nDrops}
                  </span>
                </div>
                <h2 className="text-xl font-black tracking-tight text-white uppercase">{targetDrop.label}</h2>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                  Active Station Target
                </p>
              </div>

              <div className="relative z-10 flex gap-4 bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 shadow-inner w-full sm:w-auto justify-around">
                <div className="text-center px-1">
                  <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider block">START</span>
                  <span className="text-sm font-bold text-white tracking-tight">{targetDrop.time}</span>
                </div>
                <div className="border-r border-slate-800 my-1" />
                <div className="text-center px-1">
                  <span className="text-[8px] text-emerald-400 font-bold uppercase tracking-wider block">READY</span>
                  <span className="text-sm font-bold text-emerald-400 tracking-tight">{targetDrop.readyTime}</span>
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-4 space-y-2">
              <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <span>Drop Progress</span>
                <span className="text-emerald-600 dark:text-emerald-400">{progressPct}% ({checkedCount}/{populatedCount} VERIFIED)</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-950 rounded-full h-2.5 overflow-hidden">
                <div 
                  className="bg-emerald-500 h-full transition-all duration-500 ease-out" 
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Active Items List grouped by Page and Section */}
          <div className="space-y-6">
            {populatedCount === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-slate-200 p-10 text-center shadow-sm max-w-md mx-auto">
                <div className="w-12 h-12 bg-slate-50 border border-slate-200 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                  📋
                </div>
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-1.5">No Prep Assigned</h3>
                <p className="text-xs text-slate-500 font-medium leading-relaxed uppercase">
                  There are no items scheduled for preparation in the <span className="font-bold text-slate-700">{targetDrop.label}</span> ({targetDrop.time}) drop.
                </p>
                <div className="mt-5 text-[10px] font-bold text-slate-400 border-t border-slate-100 pt-4 uppercase tracking-wider">
                  Fill out quantities in the <button onClick={() => setViewMode('full')} className="text-blue-600 hover:underline">Full Sheet</button> or load a Preset.
                </div>
              </div>
            ) : (
              PAGES_CFG.map((pg, pgIdx) => {
                const sectionsWithItems = pg.sections.filter(sec => {
                  const matchedItems = TEMPLATES.filter(sec.matcher as any);
                  return matchedItems.some(t => {
                    const e = getEntry(t.id);
                    const drop = (e.drops[targetDropIdx] || {}) as any;
                    return drop.qty && drop.qty !== '0' && drop.qty !== '';
                  });
                });
                if (!sectionsWithItems.length) return null;

                return (
                  <div key={pgIdx} className="space-y-3">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">{pg.title}</div>
                    
                    <div className="space-y-4">
                      {sectionsWithItems.map((section, sIdx) => {
                        const items = TEMPLATES.filter(section.matcher as any).filter(t => {
                          const e = getEntry(t.id);
                          const drop = (e.drops[targetDropIdx] || {}) as any;
                          return drop.qty && drop.qty !== '0' && drop.qty !== '';
                        });
                        if (!items.length) return null;

                        return (
                          <div key={sIdx} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                            <div className="bg-slate-50 border-b border-slate-100 px-5 py-3 flex justify-between items-center">
                              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">{section.label}</h4>
                            </div>

                            <div className="divide-y divide-slate-100">
                              {items.map(t => {
                                const p = getPlan(t.id);
                                const e = getEntry(t.id);
                                const drop: Partial<Drop> = e.drops[targetDropIdx] || {};
                                const isRequired = drop.qty && drop.qty !== '0' && drop.qty !== '';

                                return (
                                  <div 
                                    key={t.id} 
                                    className={`p-4 flex items-center justify-between gap-4 transition-colors ${
                                      isRequired ? 'bg-amber-50/10' : 'bg-white'
                                    }`}
                                  >
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-xs font-bold text-slate-900 uppercase">{t.name}</span>
                                        {isRequired && (
                                          <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded text-[8px] font-bold uppercase tracking-wider">
                                            Populated
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[10px] text-slate-500 font-semibold mt-0.5 uppercase tracking-wide">
                                        NEED: <span className="font-bold text-slate-800">{p.need}</span> • {t.holdTimeMinutes / 60}H HOLD
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-3 shrink-0">
                                      {/* Input qty */}
                                      <div className="flex flex-col items-center">
                                        <span className="text-[8px] text-slate-400 font-bold uppercase mb-1">QTY</span>
                                        <input 
                                          type="text"
                                          inputMode="numeric"
                                          pattern="[0-9]*"
                                          className={`w-14 h-10 border rounded-lg text-center font-bold text-sm outline-none transition-all ${
                                            isRequired 
                                              ? 'border-amber-300 bg-amber-50 text-slate-950 focus:border-amber-500 ring-1 ring-amber-200' 
                                              : 'border-slate-200 bg-slate-50 text-slate-600 focus:border-blue-500'
                                          }`}
                                          placeholder="0"
                                          value={drop.qty || ''}
                                          onChange={(ev) => updateDrop(t.id, targetDropIdx, ev.target.value)}
                                        />
                                      </div>

                                      {/* Verification Button */}
                                      <div className="flex flex-col items-center">
                                        <span className="text-[8px] text-slate-400 font-bold uppercase mb-1">VERIFY</span>
                                        <button 
                                          onClick={() => toggleDrop(t.id, targetDropIdx)}
                                          className={`w-14 h-10 rounded-lg flex flex-col items-center justify-center font-bold text-sm transition-all border ${
                                            drop.checked 
                                              ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm ring-2 ring-emerald-100' 
                                              : 'bg-white text-slate-300 border-slate-200 hover:border-slate-300'
                                          }`}
                                        >
                                          {drop.checked ? (
                                            <>
                                              <span className="text-xs">✓</span>
                                              {drop.initials && drop.initials !== '✓' && (
                                                <span className="text-[8px] font-black leading-none">{drop.initials}</span>
                                              )}
                                            </>
                                          ) : (
                                            <span className="text-slate-300 hover:text-slate-400">✓</span>
                                          )}
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      <div className={`w-full flex flex-col items-center gap-8 ${viewMode === 'drop' ? 'hidden print:flex' : 'flex'}`} style={{ alignItems: scale < 1 ? 'flex-start' : 'center' }}>
        {PAGES_CFG.map((pg, pgIdx) => (
          <div 
            key={pgIdx}
            className={`pg-page w-[794px] min-h-[1123px] max-h-[1123px] bg-white shadow-md border border-slate-300 overflow-hidden flex flex-col ${scale < 1 ? 'origin-top-left' : 'origin-top'}`}
            style={{ 
              transform: `scale(${scale})`, 
              marginBottom: scale < 1 ? `-${1123 * (1 - scale) + 32}px` : 0 
            }}
          >
            <div className="bg-slate-900 text-white px-8 py-7 flex justify-between items-center shrink-0">
              <div>
                <h1 className="text-3xl font-bold uppercase tracking-tight leading-none">PREP GUIDE</h1>
                <div className="text-xs uppercase text-slate-400 tracking-widest mt-1.5">{pg.title}</div>
              </div>
              <div className="text-right font-medium uppercase">
                <div className="text-sm">{state.settings.storeIdentity || 'UNIT #0000'}</div>
                <div className="text-sm text-slate-400">{dateStr}</div>
              </div>
            </div>

            <div className="flex-1 p-3 overflow-hidden">
              <table className="w-full border-collapse table-fixed">
                <thead>
                  <tr className="border-b-2 border-slate-200">
                    <th className="text-[10px] font-bold uppercase text-slate-500 align-bottom text-left px-3 py-2.5 border-r border-slate-200" style={{ width: actualSpecW }}>
                      Specification
                    </th>
                    <th className="border-r border-slate-200 p-0" style={{ width: totalW }}>
                      <div className="flex flex-col items-center p-1.5">
                        <div className="text-[8px] text-blue-600 font-bold uppercase mb-1">PROD</div>
                        <div className="bg-slate-900 text-white px-1.5 py-0.5 rounded text-[8px] font-bold w-full text-center mb-1">START</div>
                        <div className="bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded text-[8px] font-bold w-full text-center border border-emerald-200">READY</div>
                        <div className="mt-1 text-[10px] font-bold text-slate-900">TOTAL</div>
                      </div>
                    </th>
                    {drops.map((d, i) => (
                      <th key={i} className="border-r border-slate-200 p-0" style={{ width: segW }}>
                        <div className="flex flex-col items-center p-1">
                          <div className="text-[7px] text-blue-600 font-bold uppercase mb-1 overflow-hidden whitespace-nowrap">{d.label}</div>
                          <div className="bg-slate-900 text-white p-0.5 rounded text-[8px] font-bold w-full text-center mb-0.5">{d.time}</div>
                          <div className="bg-emerald-100 text-emerald-700 p-0.5 rounded text-[8px] font-bold w-full text-center border border-emerald-200 mb-1">{d.readyTime}</div>
                          <div className="grid grid-cols-2 w-full text-[8px] font-semibold text-slate-500 border-t border-slate-200 pt-0.5">
                            <span className="text-center">QTY</span><span className="border-l border-slate-200 text-center">DONE</span>
                          </div>
                        </div>
                      </th>
                    ))}
                    <th className="border-r border-slate-200 p-0" style={{ width: segW }}>
                      <div className="flex flex-col items-center p-1">
                        <div className="bg-blue-100 text-blue-700 px-1 py-1.5 rounded text-[8px] font-bold uppercase w-full text-center mb-1 leading-tight">CARRY<br/>OVER</div>
                        <div className="grid grid-cols-2 w-full text-[8px] font-semibold text-slate-500 border-t border-slate-200 pt-0.5">
                          <span className="text-center">STOCK</span><span className="border-l border-slate-200 text-center">DONE</span>
                        </div>
                      </div>
                    </th>
                    <th className="p-0" style={{ width: logW }}>
                      <div className="grid grid-cols-2 h-full">
                        <div className="flex items-center justify-center text-[10px] font-bold text-slate-600 border-r border-slate-200 p-2">EXTRA</div>
                        <div className="flex items-center justify-center text-[10px] font-bold text-slate-600 p-2">WASTE</div>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pg.sections.map((section, sIdx) => {
                    const items = TEMPLATES.filter(section.matcher as any);
                    if (!items.length) return null;
                    
                    return (
                      <React.Fragment key={sIdx}>
                        <tr>
                          <td colSpan={nDrops + 4} className="bg-slate-100 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200">
                            {section.label}
                          </td>
                        </tr>
                        {items.map(t => {
                          const p = getPlan(t.id);
                          const e = getEntry(t.id);
                          const typeLabel = t.category === 'Shells' || t.name.includes('Chips') || t.name.includes('Twists') ? 'FRY' : 
                                           t.name.includes('Rice') ? 'RICE COOKER' : 
                                           t.name.toUpperCase().includes('GUACAMOLE') ? 'CANTINE' : 
                                           t.name.toUpperCase().includes('JALAP') || t.name.toUpperCase().includes('SOUR CREAM') ? 'BOTTLE' : 
                                           t.category === 'Sauces' || t.category === 'Dairy' ? 'BOTTLE' : 
                                           t.cookTimeMinutes > 0 ? 'RETHERM' : 'INSTANT';

                          return (
                            <tr key={t.id} className="border-b border-slate-200 h-[52px]">
                              <td className="px-3 py-1 align-middle border-r border-slate-200" style={{ width: actualSpecW }}>
                                <div className="text-[11px] font-bold uppercase text-slate-900 leading-tight">{t.name}</div>
                                <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500 mt-0.5">
                                  {t.holdTimeMinutes / 60}H HOLD • {typeLabel}
                                </div>
                              </td>
                              <td className="border-r border-slate-200 p-0 align-middle">
                                <div className="flex items-center justify-center h-[52px] text-xl font-bold text-slate-900">
                                  {p.need}
                                </div>
                              </td>
                              {drops.map((_, dIdx) => {
                                const drop: Partial<Drop> = e.drops[dIdx] || {};
                                return (
                                  <td key={dIdx} className="border-x border-slate-200 p-0 align-middle">
                                    <div className="grid grid-cols-2 h-[52px]">
                                      <input 
                                        type="text" 
                                        inputMode="numeric"
                                        pattern="[0-9]*"
                                        className={`w-full h-full text-center font-bold text-[13px] bg-transparent outline-none transition-colors ${
                                          drop.qty && drop.qty !== '0' 
                                            ? 'text-slate-900 dark:text-white font-black text-sm' 
                                            : 'text-slate-300 dark:text-slate-600 font-medium'
                                        }`}
                                        placeholder="0"
                                        value={drop.qty || ''}
                                        onChange={(ev) => updateDrop(t.id, dIdx, ev.target.value)}
                                      />
                                      <div 
                                        className={`flex flex-col items-center justify-center cursor-pointer border-l border-slate-200 text-base font-bold transition-colors ${
                                          drop.checked ? 'bg-emerald-100 text-emerald-700' : 'text-slate-300 hover:bg-slate-50'
                                        }`}
                                        onClick={() => toggleDrop(t.id, dIdx)}
                                      >
                                        ✓
                                        {drop.checked && drop.initials && drop.initials !== '✓' && (
                                          <span className="text-[9px] font-bold mt-0.5 leading-none">{drop.initials}</span>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                );
                              })}
                              <td className="border-x border-slate-200 p-0 align-middle">
                                <div className="grid grid-cols-2 h-[52px] bg-slate-50">
                                  <div className={`flex items-center justify-center font-bold text-base ${
                                    p.carryOver && p.carryOver !== 0
                                      ? 'text-slate-900 dark:text-white font-black' 
                                      : 'text-slate-300 dark:text-slate-600 font-medium'
                                  }`}>
                                    {p.carryOver}
                                  </div>
                                  <div 
                                    className={`flex items-center justify-center cursor-pointer border-l border-slate-200 text-base font-bold transition-colors ${
                                      e.coChecked ? 'bg-blue-100 text-blue-700' : 'text-slate-300 hover:bg-slate-100'
                                    }`}
                                    onClick={() => toggleCO(t.id)}
                                  >
                                    ✓
                                  </div>
                                </div>
                              </td>
                              <td className="p-0 align-middle">
                                <div className="grid grid-cols-2 h-[52px]">
                                  <input 
                                    type="text" 
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    className={`w-full h-full text-center font-bold text-[13px] bg-transparent outline-none transition-colors placeholder:text-slate-300 dark:placeholder:text-slate-700 ${
                                      e.unplanned && e.unplanned !== '0'
                                        ? 'text-slate-900 dark:text-white font-black'
                                        : 'text-slate-300 dark:text-slate-600 font-medium'
                                    }`}
                                    placeholder="+"
                                    value={e.unplanned || ''}
                                    onChange={(ev) => updateLog(t.id, 'unplanned', ev.target.value)}
                                  />
                                  <input 
                                    type="text" 
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    className={`w-full h-full text-center font-bold text-[13px] bg-transparent outline-none border-l border-slate-200 transition-colors placeholder:text-slate-300 dark:placeholder:text-slate-700 ${
                                      e.waste && e.waste !== '0'
                                        ? 'text-rose-600 dark:text-rose-400 font-black'
                                        : 'text-slate-300 dark:text-slate-600 font-medium'
                                    }`}
                                    placeholder="-"
                                    value={e.waste || ''}
                                    onChange={(ev) => updateLog(t.id, 'waste', ev.target.value)}
                                  />
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="bg-slate-50 border-t-2 border-slate-200 px-6 py-4 grid grid-cols-2 gap-4 shrink-0">
              <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-col shadow-sm">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Shift Manager Notes</span>
                <textarea 
                  className="flex-1 w-full bg-transparent border-none outline-none resize-none font-medium text-[11px] text-slate-900 uppercase placeholder:text-slate-300"
                  placeholder="ENTER SHIFT NOTES..."
                  value={state.footerNotes[pgIdx] || ''}
                  onChange={(e) => {
                    const newNotes = [...state.footerNotes];
                    newNotes[pgIdx] = e.target.value;
                    updateState({ footerNotes: newNotes });
                  }}
                />
              </div>
              <div className="flex flex-col justify-center gap-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">Opening Mic:</span>
                  <input 
                    type="text" 
                    className="flex-1 bg-transparent border-b border-slate-300 outline-none font-bold text-sm text-slate-900 uppercase px-1.5 py-1 focus:border-blue-600 transition-colors"
                    value={state.openingMic}
                    onChange={(e) => updateState({ openingMic: e.target.value })}
                  />
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">Closing Mic:</span>
                  <input 
                    type="text" 
                    className="flex-1 bg-transparent border-b border-slate-300 outline-none font-bold text-sm text-slate-900 uppercase px-1.5 py-1 focus:border-blue-600 transition-colors"
                    value={state.closingMic}
                    onChange={(e) => updateState({ closingMic: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {verificationError && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-rose-100 max-w-lg w-full overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in zoom-in duration-200">
            {/* Header */}
            <div className="bg-rose-50 border-b border-rose-100 px-6 py-5 flex items-start gap-4 shrink-0">
              <div className="p-2.5 bg-rose-100 text-rose-700 rounded-xl shadow-inner">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-slate-900 leading-tight">Verification Required</h3>
                <p className="text-xs text-slate-500 mt-1 font-medium">All populated quantities must be checked and verified before ending the day.</p>
              </div>
              <button 
                onClick={() => setVerificationError(null)}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-1.5 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* List */}
            <div className="flex-1 p-6 overflow-y-auto space-y-4">
              <div className="text-[10px] font-bold text-rose-600 uppercase tracking-widest">
                Missing Verifications ({verificationError.missing.length})
              </div>
              <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden bg-slate-50/50 max-h-[300px] overflow-y-auto">
                {verificationError.missing.map((item, idx) => {
                  const shortLabel = getShortDropLabel(item.dropLabel);
                  return (
                    <div key={idx} className="flex items-center justify-between px-4 py-3 hover:bg-white transition-colors">
                      <span className="text-xs font-bold text-slate-800 uppercase tracking-tight">{item.itemName}</span>
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-rose-50 border border-rose-100 rounded-md text-[10px] font-bold text-rose-700">
                        {shortLabel} ({item.dropTime})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="bg-slate-50 border-t border-slate-100 px-6 py-4 flex justify-end gap-3 shrink-0">
              <button 
                onClick={() => setVerificationError(null)}
                className="px-5 py-2.5 bg-slate-900 text-white hover:bg-slate-800 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-sm"
              >
                Dismiss & Review
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
