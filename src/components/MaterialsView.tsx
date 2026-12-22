import React, { useState } from 'react';
import { Loader2, PackagePlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { translations } from '../i18n';
import { STANDARD_UNITS, type Language, type Material } from '../types';
import { formatINR } from '../utils/format';

interface MaterialsViewProps {
  materials: Material[];
  language: Language;
  onSaveMaterial: (
    data: { name: string; nameGu: string; defaultUnit: string; defaultRate: number; isActive: boolean },
    existingId?: string,
  ) => Promise<void>;
  onDeleteMaterial: (id: string) => Promise<void>;
  onLoadDefaults: () => Promise<void>;
}

export const MaterialsView: React.FC<MaterialsViewProps> = ({
  materials,
  language,
  onSaveMaterial,
  onDeleteMaterial,
  onLoadDefaults,
}) => {
  const t = translations[language];
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Material | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Material | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadingDefaults, setLoadingDefaults] = useState(false);

  const [name, setName] = useState('');
  const [nameGu, setNameGu] = useState('');
  const [defaultUnit, setDefaultUnit] = useState('Brass');
  const [defaultRate, setDefaultRate] = useState('0');
  const [isActive, setIsActive] = useState(true);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setNameGu('');
    setDefaultUnit('Brass');
    setDefaultRate('0');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (m: Material) => {
    setEditing(m);
    setName(m.name);
    setNameGu(m.nameGu);
    setDefaultUnit(m.defaultUnit);
    setDefaultRate(String(m.defaultRate));
    setIsActive(m.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSaveMaterial(
        { name, nameGu, defaultUnit, defaultRate: Number(defaultRate) || 0, isActive },
        editing?.id,
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (m: Material) => {
    await onSaveMaterial(
      { name: m.name, nameGu: m.nameGu, defaultUnit: m.defaultUnit, defaultRate: m.defaultRate, isActive: !m.isActive },
      m.id,
    );
  };

  const handleLoadDefaultsClick = async () => {
    setLoadingDefaults(true);
    try {
      await onLoadDefaults();
    } finally {
      setLoadingDefaults(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{t.materials.title}</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loadingDefaults}
            onClick={() => void handleLoadDefaultsClick()}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
          >
            {loadingDefaults ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PackagePlus className="w-3.5 h-3.5" />}
            <span>{t.materials.loadDefaults}</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.materials.addMaterial}</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {materials.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">{t.common.noData}</p>
            <button
              type="button"
              onClick={() => void handleLoadDefaultsClick()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <PackagePlus className="w-4 h-4" />
              <span>{t.materials.loadDefaults}</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="text-left font-medium px-5 py-3">{t.invoiceForm.materialName}</th>
                  <th className="text-left font-medium px-4 py-3 hidden sm:table-cell">{t.materials.materialNameGu}</th>
                  <th className="text-left font-medium px-4 py-3">{t.materials.defaultUnit}</th>
                  <th className="text-right font-medium px-4 py-3">{t.materials.defaultRate}</th>
                  <th className="text-left font-medium px-4 py-3">{t.common.status}</th>
                  <th className="text-right font-medium px-5 py-3">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {materials.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/60 transition-colors">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">{m.name}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400 hidden sm:table-cell">{m.nameGu || '—'}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{m.defaultUnit}</td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatINR(m.defaultRate)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void handleToggle(m)}
                        className={`text-xs font-medium underline-offset-2 hover:underline ${
                          m.isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {m.isActive ? t.common.active : t.common.inactive}
                      </button>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(m)}
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 rounded hover:bg-red-50 dark:hover:bg-red-950/50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editing ? t.materials.editMaterial : t.materials.addMaterial}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSave(e)} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.materials.materialNameEn} *</label>
                <input type="text" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.materials.materialNameGu}</label>
                <input type="text" maxLength={120} value={nameGu} onChange={(e) => setNameGu(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.materials.defaultUnit}</label>
                  <input list="mat_units" maxLength={30} value={defaultUnit} onChange={(e) => setDefaultUnit(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
                  <datalist id="mat_units">
                    {STANDARD_UNITS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.materials.defaultRate}</label>
                  <input type="number" min="0" step="0.01" value={defaultRate} onChange={(e) => setDefaultRate(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 pt-1">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="rounded border-slate-300 dark:border-slate-700" />
                <span>{t.common.active}</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                  {t.common.cancel}
                </button>
                <button type="submit" disabled={saving} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{t.common.save}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{deleteTarget.name}</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">{t.materials.deleteConfirm}</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  void onDeleteMaterial(deleteTarget.id).then(() => setDeleteTarget(null));
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
