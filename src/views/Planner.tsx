import React from 'react';
import { AppState } from '../types';
import { TEMPLATES } from '../data';

export function Planner({ state, updateState }: { state: AppState; updateState: any }) {
  const getPlan = (id: string) => state.plan.find(p => p.templateId === id) || { target: 0, carryOver: 0, need: 0 };

  const updatePlan = (id: string, field: 'target' | 'carryOver', val: string) => {
    const num = parseInt(val) || 0;
    
    updateState((prev: AppState) => {
      const plan = [...prev.plan];
      const idx = plan.findIndex(p => p.templateId === id);
      
      if (idx >= 0) {
        plan[idx] = { ...plan[idx], [field]: num };
        plan[idx].need = Math.max(0, plan[idx].target - plan[idx].carryOver);
      } else {
        const item = { templateId: id, target: 0, carryOver: 0, need: 0, [field]: num };
        item.need = Math.max(0, item.target - item.carryOver);
        plan.push(item as any);
      }
      
      return { plan };
    });
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">Planner</h2>
        <p className="text-xs text-slate-500 font-medium mt-1">Active Production Drops</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="pb-4 px-6 pt-4 text-xs text-slate-400 font-semibold uppercase tracking-wider">Product</th>
                <th className="pb-4 px-6 pt-4 text-xs text-slate-400 font-semibold uppercase tracking-wider text-center">Daily Target</th>
                <th className="pb-4 px-6 pt-4 text-xs text-slate-400 font-semibold uppercase tracking-wider text-center">Carry Over</th>
                <th className="pb-4 px-6 pt-4 text-xs text-slate-400 font-semibold uppercase tracking-wider text-right">Immediate Need</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {TEMPLATES.map(t => {
                const p = getPlan(t.id);
                return (
                  <tr key={t.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                    <td className="py-4 px-6 font-medium text-slate-900">
                      {t.name}
                    </td>
                    <td className="py-4 px-6 text-center">
                      <input 
                        className="w-20 px-3 py-1.5 bg-white border border-slate-200 rounded-md text-center font-medium text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all placeholder:text-slate-300"
                        type="number" 
                        value={p.target || ''} 
                        placeholder="0" 
                        onChange={(e) => updatePlan(t.id, 'target', e.target.value)} 
                      />
                    </td>
                    <td className="py-4 px-6 text-center">
                      <input 
                        className="w-20 px-3 py-1.5 bg-white border border-slate-200 rounded-md text-center font-medium text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all placeholder:text-slate-300"
                        type="number" 
                        value={p.carryOver || ''} 
                        placeholder="0" 
                        onChange={(e) => updatePlan(t.id, 'carryOver', e.target.value)} 
                      />
                    </td>
                    <td className="py-4 px-6 text-right">
                      <span className={`inline-flex items-center justify-center min-w-[3rem] px-2.5 py-1 rounded font-bold text-[11px] uppercase tracking-wide transition-colors ${
                        p.need > 0 
                          ? 'bg-blue-100 text-blue-700' 
                          : 'bg-slate-100 text-slate-400'
                      }`}>
                        {p.need}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
