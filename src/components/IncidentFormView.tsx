import { useEffect, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { downloadServerDoc, uploadDocsApi } from '../api';
import { DEFAULT_DROPDOWN_OPTIONS, TENURE_OPTIONS } from '../constants';
import type { CustomField, DocAttachment, DropdownOptions, Incident } from '../types';

interface IncidentFormViewProps {
  token: string;
  editingIncident: Incident | null;
  customFields: CustomField[];
  dropdownOptions: DropdownOptions;
  onSaveIncident: (payload: Partial<Incident>, editId?: string) => Promise<void>;
  onCancel: () => void;
  onToast: (msg: string) => void;
}

type FactorKey = 'unsafeActs' | 'unsafeConditions' | 'personalFactors' | 'jobFactors';

const FACTOR_SECTIONS: Array<{ key: FactorKey; label: string; addLabel: string }> = [
  { key: 'unsafeActs', label: 'Tindakan Tidak Aman', addLabel: 'Tambah Tindakan Tidak Aman' },
  {
    key: 'unsafeConditions',
    label: 'Kondisi Tidak Aman',
    addLabel: 'Tambah Kondisi Tidak Aman',
  },
  { key: 'personalFactors', label: 'Faktor Pribadi', addLabel: 'Tambah Faktor Pribadi' },
  { key: 'jobFactors', label: 'Faktor Pekerjaan', addLabel: 'Tambah Faktor Pekerjaan' },
];

export function IncidentFormView({
  token,
  editingIncident,
  customFields,
  dropdownOptions,
  onSaveIncident,
  onCancel,
  onToast,
}: IncidentFormViewProps) {
  const [incidentNo, setIncidentNo] = useState('');
  const [dataCategory, setDataCategory] = useState('');
  const [site, setSite] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [shift, setShift] = useState('');
  const [type, setType] = useState('');
  const [dept, setDept] = useState('');
  const [location, setLocation] = useState('');

  const [worker, setWorker] = useState('');
  const [role, setRole] = useState('');
  const [tenure, setTenure] = useState('');
  const [unit, setUnit] = useState('');
  const [unitNo, setUnitNo] = useState('');
  const [activity, setActivity] = useState('');

  const [injury, setInjury] = useState('');
  const [lostWorker, setLostWorker] = useState('0');
  const [lostAsset, setLostAsset] = useState('0');
  const [cost, setCost] = useState('0');
  const [bargingOre, setBargingOre] = useState('0');
  const [bargeCount, setBargeCount] = useState('0');
  const [potential, setPotential] = useState('');
  const [status, setStatus] = useState('Open');
  const [description, setDescription] = useState('');

  const [factors, setFactors] = useState<Record<FactorKey, string[]>>({
    unsafeActs: [''],
    unsafeConditions: [''],
    personalFactors: [''],
    jobFactors: [''],
  });

  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [existingDocs, setExistingDocs] = useState<DocAttachment[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingIncident) {
      setIncidentNo(editingIncident.incidentNo || '');
      setDataCategory(editingIncident.dataCategory || 'Internal');
      setSite(editingIncident.site || '');
      setDate(editingIncident.date || '');
      setTime(editingIncident.time || '');
      setShift(editingIncident.shift || '');
      setType(editingIncident.type || '');
      setDept(editingIncident.dept || '');
      setLocation(editingIncident.location || '');
      setWorker(editingIncident.worker || '');
      setRole(editingIncident.role || '');
      setTenure(editingIncident.tenure || '');
      setUnit(editingIncident.unit || '');
      setUnitNo(editingIncident.unitNo || '');
      setActivity(editingIncident.activity || '');
      setInjury(editingIncident.injury || '');
      setLostWorker(String(editingIncident.lostWorker ?? 0));
      setLostAsset(String(editingIncident.lostAsset ?? 0));
      setCost(String(editingIncident.cost ?? 0));
      setBargingOre(String(editingIncident.bargingOre ?? 0));
      setBargeCount(String(editingIncident.bargeCount ?? 0));
      setPotential(editingIncident.potential || '');
      setStatus(editingIncident.status || 'Open');
      setDescription(editingIncident.description || '');
      setFactors({
        unsafeActs: editingIncident.unsafeActs?.length ? editingIncident.unsafeActs : [''],
        unsafeConditions: editingIncident.unsafeConditions?.length
          ? editingIncident.unsafeConditions
          : [''],
        personalFactors: editingIncident.personalFactors?.length
          ? editingIncident.personalFactors
          : [''],
        jobFactors: editingIncident.jobFactors?.length ? editingIncident.jobFactors : [''],
      });
      setCustomValues(editingIncident.custom || {});
      setExistingDocs(editingIncident.docs || []);
      setSelectedFiles([]);
    } else {
      setIncidentNo('');
      setDataCategory('');
      setSite('');
      setDate('');
      setTime('');
      setShift('');
      setType('');
      setDept('');
      setLocation('');
      setWorker('');
      setRole('');
      setTenure('');
      setUnit('');
      setUnitNo('');
      setActivity('');
      setInjury('');
      setLostWorker('0');
      setLostAsset('0');
      setCost('0');
      setBargingOre('0');
      setBargeCount('0');
      setPotential('');
      setStatus('Open');
      setDescription('');
      setFactors({
        unsafeActs: [''],
        unsafeConditions: [''],
        personalFactors: [''],
        jobFactors: [''],
      });
      setCustomValues({});
      setExistingDocs([]);
      setSelectedFiles([]);
    }
  }, [editingIncident]);

  const opts = {
    site: dropdownOptions.site?.length ? dropdownOptions.site : DEFAULT_DROPDOWN_OPTIONS.site,
    dept: dropdownOptions.dept?.length ? dropdownOptions.dept : DEFAULT_DROPDOWN_OPTIONS.dept,
    role: dropdownOptions.role?.length ? dropdownOptions.role : DEFAULT_DROPDOWN_OPTIONS.role,
    unit: dropdownOptions.unit?.length ? dropdownOptions.unit : DEFAULT_DROPDOWN_OPTIONS.unit,
    activity: dropdownOptions.activity?.length
      ? dropdownOptions.activity
      : DEFAULT_DROPDOWN_OPTIONS.activity,
    type: dropdownOptions.type?.length ? dropdownOptions.type : DEFAULT_DROPDOWN_OPTIONS.type,
  };

  const addFactorRow = (key: FactorKey) => {
    setFactors((prev) => ({ ...prev, [key]: [...prev[key], ''] }));
  };

  const updateFactorRow = (key: FactorKey, idx: number, value: string) => {
    setFactors((prev) => ({
      ...prev,
      [key]: prev[key].map((v, i) => (i === idx ? value : v)),
    }));
  };

  const removeFactorRow = (key: FactorKey, idx: number) => {
    setFactors((prev) => {
      const next = prev[key].filter((_, i) => i !== idx);
      return { ...prev, [key]: next.length ? next : [''] };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!site) {
      onToast('Pilih Site terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const uploaded = selectedFiles.length ? await uploadDocsApi(token, selectedFiles, 10) : [];
      const payload: Partial<Incident> = {
        id: editingIncident?.id,
        incidentNo,
        dataCategory,
        site,
        date,
        time,
        shift,
        type,
        dept,
        location,
        worker,
        role,
        tenure,
        unit,
        unitNo,
        activity,
        injury,
        lostWorker: Number(lostWorker) || 0,
        lostAsset: Number(lostAsset) || 0,
        cost: Number(cost) || 0,
        bargingOre: Number(bargingOre) || 0,
        bargeCount: Number(bargeCount) || 0,
        potential,
        status,
        description,
        unsafeActs: factors.unsafeActs.map((s) => s.trim()).filter(Boolean),
        unsafeConditions: factors.unsafeConditions.map((s) => s.trim()).filter(Boolean),
        personalFactors: factors.personalFactors.map((s) => s.trim()).filter(Boolean),
        jobFactors: factors.jobFactors.map((s) => s.trim()).filter(Boolean),
        custom: customValues,
        docs: [...existingDocs, ...uploaded],
      };
      await onSaveIncident(payload, editingIncident?.id);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan data insiden.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full border border-[#d8e0eb] rounded-lg px-3 py-2.5 text-xs bg-white text-[#17243a] outline-none focus:border-[#5b8ed2] focus:ring-2 focus:ring-[#2463b5]/15';
  const labelCls = 'block text-[11px] font-bold text-[#46546b] mb-1.5';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#17243a]">
          {editingIncident ? `Edit Data Insiden · ${editingIncident.id}` : 'Input Insiden Baru'}
        </h1>
        <p className="text-xs text-[#6b7890] mt-1">
          Isi informasi kejadian secara lengkap dan akurat. Lengkapi kolom bertanda * sebelum
          menyimpan; data akan langsung terupdate di seluruh komputer.
        </p>
      </div>

      <div className="bg-white border border-[#e2e8f0] rounded-xl p-5">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-3 border-b border-[#e2e8f0] pb-1.5 text-[11px] font-extrabold text-[#285a98] uppercase tracking-wider">
              A. Informasi Kejadian
            </div>

            <div>
              <label className={labelCls}>Nomor Insiden *</label>
              <input
                className={inputCls}
                required
                placeholder="Contoh: INC-BPN-2026-001"
                value={incidentNo}
                onChange={(e) => setIncidentNo(e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Jenis Data *</label>
              <select
                className={inputCls}
                required
                value={dataCategory}
                onChange={(e) => setDataCategory(e.target.value)}
              >
                <option value="">Pilih jenis data</option>
                <option value="Internal">Internal</option>
                <option value="Eksternal">Eksternal</option>
              </select>
            </div>

            <div>
              <label className={labelCls}>Site *</label>
              <select
                className={inputCls}
                required
                value={site}
                onChange={(e) => setSite(e.target.value)}
              >
                <option value="">Pilih site</option>
                {opts.site.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Tanggal Kejadian *</label>
              <input
                type="date"
                className={inputCls}
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Waktu Kejadian *</label>
              <input
                type="time"
                className={inputCls}
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Shift *</label>
              <select
                className={inputCls}
                required
                value={shift}
                onChange={(e) => setShift(e.target.value)}
              >
                <option value="">Pilih shift</option>
                <option value="Day Shift">Day Shift</option>
                <option value="Night Shift">Night Shift</option>
              </select>
            </div>

            <div>
              <label className={labelCls}>Klasifikasi Insiden *</label>
              <select
                className={inputCls}
                required
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                <option value="">Pilih klasifikasi</option>
                {opts.type.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Departemen / Manajemen *</label>
              <select
                className={inputCls}
                required
                value={dept}
                onChange={(e) => setDept(e.target.value)}
              >
                <option value="">Pilih departemen</option>
                {opts.dept.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Lokasi Kejadian *</label>
              <input
                className={inputCls}
                required
                placeholder="Contoh: Hauling Road PIT 2"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            <div className="md:col-span-3 border-b border-[#e2e8f0] pb-1.5 pt-2 text-[11px] font-extrabold text-[#285a98] uppercase tracking-wider">
              B. Pekerja dan Unit
            </div>

            <div>
              <label className={labelCls}>Nama / ID Pekerja</label>
              <input
                className={inputCls}
                placeholder="Nama atau nomor pekerja"
                value={worker}
                onChange={(e) => setWorker(e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Jabatan</label>
              <select
                className={inputCls}
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="">Pilih jabatan</option>
                {opts.role.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Lama Kerja</label>
              <select
                className={inputCls}
                value={tenure}
                onChange={(e) => setTenure(e.target.value)}
              >
                <option value="">Pilih masa kerja</option>
                {TENURE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Jenis Unit</label>
              <select
                className={inputCls}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              >
                <option value="">Pilih jenis unit</option>
                {opts.unit.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Nomor Unit</label>
              <input
                className={inputCls}
                placeholder="Contoh: DT-016"
                value={unitNo}
                onChange={(e) => setUnitNo(e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Aktivitas Saat Kejadian</label>
              <select
                className={inputCls}
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
              >
                <option value="">Pilih aktivitas</option>
                {opts.activity.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 border-b border-[#e2e8f0] pb-1.5 pt-2 text-[11px] font-extrabold text-[#285a98] uppercase tracking-wider">
              C. Dampak dan Analisis
            </div>

            <div>
              <label className={labelCls}>Jenis Cedera / Dampak</label>
              <select
                className={inputCls}
                value={injury}
                onChange={(e) => setInjury(e.target.value)}
              >
                <option value="">Pilih jenis dampak</option>
                <option value="Tidak ada cedera">Tidak ada cedera</option>
                <option value="Luka ringan">Luka ringan</option>
                <option value="Memerlukan perawatan medis">Memerlukan perawatan medis</option>
                <option value="Kehilangan waktu kerja">Kehilangan waktu kerja</option>
                <option value="Kerusakan aset">Kerusakan aset</option>
                <option value="Dampak lingkungan">Dampak lingkungan</option>
              </select>
            </div>

            <div>
              <label className={labelCls}>Hari Hilang Pekerja</label>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={lostWorker}
                onChange={(e) => setLostWorker(e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Hari Hilang Alat</label>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={lostAsset}
                onChange={(e) => setLostAsset(e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Biaya Kerusakan (Rp)</label>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={cost}
                onChange={(e) => setCost(e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Jumlah Barging Ore</label>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={bargingOre}
                onChange={(e) => setBargingOre(e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Jumlah Tongkang</label>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={bargeCount}
                onChange={(e) => setBargeCount(e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Potensi Keparahan</label>
              <select
                className={inputCls}
                value={potential}
                onChange={(e) => setPotential(e.target.value)}
              >
                <option value="">Pilih potensi</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>

            <div>
              <label className={labelCls}>Status Tindak Lanjut</label>
              <select
                className={inputCls}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="Open">Open</option>
                <option value="On Progress">On Progress</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            <div className="md:col-span-3 border-b border-[#e2e8f0] pb-1.5 pt-2 text-[11px] font-extrabold text-[#285a98] uppercase tracking-wider">
              D. Faktor Penyebab (Opsional)
            </div>

            {FACTOR_SECTIONS.map((section) => (
              <div key={section.key} className="md:col-span-3">
                <label className={labelCls}>{section.label}</label>
                <div className="space-y-2 mb-2">
                  {factors[section.key].map((val, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <input
                        type="text"
                        className={inputCls}
                        placeholder={`Isi ${section.label.toLowerCase()} (opsional)`}
                        value={val}
                        onChange={(e) => updateFactorRow(section.key, idx, e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => removeFactorRow(section.key, idx)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-[#fff0f1] text-[#b52f40] hover:bg-[#ffe1e4] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => addFactorRow(section.key)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#edf3fb] text-[#214e89] hover:bg-[#dfeaf8] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{section.addLabel}</span>
                </button>
              </div>
            ))}

            <div className="md:col-span-3">
              <label className={labelCls}>Dokumentasi Insiden (Opsional)</label>
              <input
                type="file"
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.mp4"
                multiple
                onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
                className={inputCls}
              />
              <p className="text-[11px] text-[#6b7890] mt-1">
                Dokumentasi disimpan di server agar dapat diakses dari komputer lain. Maksimal 10 MB
                per file.
              </p>
              {existingDocs.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {existingDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#f1f4f8] text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => downloadServerDoc(token, doc)}
                        className="inline-flex items-center gap-1 text-[#214e89] font-semibold cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>{doc.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExistingDocs((prev) => prev.filter((d) => d.id !== doc.id))
                        }
                        className="text-[#b52f40] hover:underline ml-1 cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {customFields.map((f) => (
              <div key={f.id}>
                <label className={labelCls}>
                  {f.label}
                  {f.required ? ' *' : ''}
                </label>
                {f.type === 'select' ? (
                  <select
                    className={inputCls}
                    required={f.required}
                    value={customValues[f.id] || ''}
                    onChange={(e) =>
                      setCustomValues((prev) => ({ ...prev, [f.id]: e.target.value }))
                    }
                  >
                    <option value="">Pilih {f.label}</option>
                    {f.options.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={f.type}
                    className={inputCls}
                    required={f.required}
                    value={customValues[f.id] || ''}
                    onChange={(e) =>
                      setCustomValues((prev) => ({ ...prev, [f.id]: e.target.value }))
                    }
                  />
                )}
              </div>
            ))}

            <div className="md:col-span-3">
              <label className={labelCls}>Deskripsi Kronologi *</label>
              <textarea
                className={`${inputCls} min-h-[90px] resize-y`}
                required
                placeholder="Jelaskan kronologi kejadian secara singkat, faktual, dan berurutan…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#f1f4f8] text-[#44536b] hover:bg-[#e4e9f0] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#2463b5] text-white hover:bg-[#1e549b] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Data Insiden'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
