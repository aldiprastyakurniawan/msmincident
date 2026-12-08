import { useMemo, useState } from 'react';
import { Download, Eye, Pencil, Plus, Trash2, X } from 'lucide-react';
import { downloadBlob, downloadServerDoc } from '../api';
import type { CustomField, Incident } from '../types';
import { StatusLabel } from './StatusLabel';

interface DatabaseViewProps {
  incidents: Incident[];
  customFields: CustomField[];
  token: string;
  selectedIncidentId: string | null;
  onSelectIncident: (id: string | null) => void;
  onBackupJson: () => void;
  onAddIncident: () => void;
  onEditIncident: (incident: Incident) => void;
  onDeleteIncident: (id: string) => Promise<void>;
  onToast: (msg: string) => void;
}

export function DatabaseView({
  incidents,
  customFields,
  token,
  selectedIncidentId,
  onSelectIncident,
  onBackupJson,
  onAddIncident,
  onEditIncident,
  onDeleteIncident,
  onToast,
}: DatabaseViewProps) {
  const [dataCategory, setDataCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [dept, setDept] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const availableDepts = useMemo(
    () => Array.from(new Set(incidents.map((x) => x.dept).filter(Boolean))).sort(),
    [incidents],
  );
  const availableTypes = useMemo(
    () => Array.from(new Set(incidents.map((x) => x.type).filter(Boolean))).sort(),
    [incidents],
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return incidents
      .filter((x) => {
        if (dataCategory !== 'all' && (x.dataCategory || 'Internal') !== dataCategory) return false;
        if (type !== 'all' && x.type !== type) return false;
        if (dept !== 'all' && x.dept !== dept) return false;
        if (q && !JSON.stringify(x).toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [incidents, dataCategory, search, type, dept]);

  const selectedIncident = useMemo(
    () => incidents.find((x) => x.id === selectedIncidentId) || null,
    [incidents, selectedIncidentId],
  );

  const exportCsv = () => {
    const cols: Array<keyof Incident> = [
      'id',
      'incidentNo',
      'dataCategory',
      'site',
      'date',
      'time',
      'shift',
      'type',
      'dept',
      'location',
      'worker',
      'role',
      'tenure',
      'unit',
      'unitNo',
      'activity',
      'injury',
      'lostWorker',
      'lostAsset',
      'cost',
      'bargingOre',
      'bargeCount',
      'potential',
      'status',
      'description',
      'unsafeActs',
      'unsafeConditions',
      'personalFactors',
      'jobFactors',
      'docs',
    ];
    const csv = [
      cols.join(','),
      ...incidents.map((x) =>
        cols
          .map((k) => {
            const val = x[k];
            const str = Array.isArray(val)
              ? k === 'docs'
                ? (x.docs || []).map((d) => d.name).join(' | ')
                : val.join(' | ')
              : String(val ?? '');
            return '"' + str.replace(/"/g, '""') + '"';
          })
          .join(','),
      ),
    ].join('\n');
    downloadBlob(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), 'MSM_Incident_Database.csv');
  };

  const handleDownloadDoc = async (doc: Incident['docs'][number]) => {
    try {
      await downloadServerDoc(token, doc);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengunduh dokumentasi.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#17243a]">
            Database Insiden
          </h1>
          <p className="text-xs text-[#6b7890] mt-1">
            Kelola seluruh catatan insiden yang tersimpan di server dan tersinkron ke semua komputer.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#edf3fb] text-[#214e89] hover:bg-[#dfeaf8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onBackupJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#edf3fb] text-[#214e89] hover:bg-[#dfeaf8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Backup JSON</span>
          </button>
          <button
            type="button"
            onClick={onAddIncident}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#2463b5] text-white hover:bg-[#1e549b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Data</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5 bg-white border border-[#e2e8f0] p-3.5 rounded-xl">
        <select
          value={dataCategory}
          onChange={(e) => setDataCategory(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[170px]"
        >
          <option value="all">Semua Data (Internal & Eksternal)</option>
          <option value="Internal">Internal</option>
          <option value="Eksternal">Eksternal</option>
          <option value="Belum dikategorikan">Belum dikategorikan</option>
        </select>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari ID, tanggal, departemen, unit, lokasi…"
          className="flex-1 min-w-[190px] border border-[#e2e8f0] rounded-lg px-3 py-2 bg-white text-xs text-[#17243a]"
        />

        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[160px]"
        >
          <option value="all">Semua klasifikasi</option>
          {availableTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={dept}
          onChange={(e) => setDept(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[155px]"
        >
          <option value="all">Semua departemen</option>
          {availableDepts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#e2e8f0] rounded-xl p-4">
        <div className="overflow-x-auto border border-[#e2e8f0] rounded-lg">
          <table className="w-full text-xs whitespace-nowrap border-collapse">
            <thead>
              <tr className="bg-[#f5f8fc] text-[#58667d] text-[10px] uppercase tracking-wider text-left">
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Jenis Data</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Nomor Insiden</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">ID Sistem</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Tanggal</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Klasifikasi</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Departemen</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Unit</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Lokasi</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Shift</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Status</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((x) => (
                <tr
                  key={x.id}
                  className="hover:bg-[#f9fbfe] border-b border-[#edf1f6] last:border-b-0"
                >
                  <td className="py-2.5 px-3.5">{x.dataCategory || 'Belum dikategorikan'}</td>
                  <td className="py-2.5 px-3.5 font-semibold font-mono">{x.incidentNo || x.id}</td>
                  <td className="py-2.5 px-3.5 font-mono text-[#6b7890]">{x.id}</td>
                  <td className="py-2.5 px-3.5 font-mono tabular-nums">{x.date}</td>
                  <td className="py-2.5 px-3.5">{x.type}</td>
                  <td className="py-2.5 px-3.5">{x.dept}</td>
                  <td className="py-2.5 px-3.5 font-mono">{x.unitNo || x.unit || '-'}</td>
                  <td className="py-2.5 px-3.5">{x.location}</td>
                  <td className="py-2.5 px-3.5">{x.shift}</td>
                  <td className="py-2.5 px-3.5">
                    <StatusLabel status={x.status} />
                  </td>
                  <td className="py-2.5 px-3.5">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectIncident(x.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-[#edf3fb] text-[#214e89] hover:bg-[#dfeaf8] cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Detail</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditIncident(x)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-[#f1f4f8] text-[#44536b] hover:bg-[#e5eaf1] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(x.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-[#fff0f1] text-[#b52f40] hover:bg-[#ffe1e4] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="text-center py-9 text-xs text-[#6b7890]">
            Belum ada data insiden yang sesuai filter. Klik “Tambah Data” untuk mulai mengisi.
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedIncident && (
        <div className="fixed inset-0 bg-[#0c1c32]/65 grid place-items-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-[780px] max-h-[90vh] overflow-y-auto border border-[#e2e8f0]">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#17243a]">Detail Insiden</h2>
                <p className="text-xs font-mono text-[#6b7890]">{selectedIncident.id}</p>
              </div>
              <button
                type="button"
                onClick={() => onSelectIncident(null)}
                className="p-2 rounded-lg bg-[#f0f3f7] text-[#526078] hover:bg-[#e2e8f0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {[
                ['Nomor Insiden', selectedIncident.incidentNo],
                ['Jenis Data', selectedIncident.dataCategory],
                ['Site', selectedIncident.site],
                ['Tanggal', selectedIncident.date],
                ['Waktu', selectedIncident.time],
                ['Shift', selectedIncident.shift],
                ['Klasifikasi', selectedIncident.type],
                ['Departemen / Manajemen', selectedIncident.dept],
                ['Lokasi', selectedIncident.location],
                ['Pekerja', selectedIncident.worker],
                ['Jabatan', selectedIncident.role],
                ['Lama Kerja', selectedIncident.tenure],
                ['Jenis Unit', selectedIncident.unit],
                ['Nomor Unit', selectedIncident.unitNo],
                ['Aktivitas', selectedIncident.activity],
                ['Dampak', selectedIncident.injury],
                ['Hari Hilang Pekerja', String(selectedIncident.lostWorker ?? 0)],
                ['Hari Hilang Alat', String(selectedIncident.lostAsset ?? 0)],
                ['Biaya Kerusakan', 'Rp ' + (Number(selectedIncident.cost) || 0).toLocaleString('id-ID')],
                ['Potensi Keparahan', selectedIncident.potential],
                ['Status', selectedIncident.status],
              ].map(([label, val]) => (
                <div key={label} className="border-b border-[#edf1f6] pb-2">
                  <div className="text-[10px] font-bold text-[#6b7890] uppercase mb-1">{label}</div>
                  <div className="text-[#17243a] font-medium">{val || '-'}</div>
                </div>
              ))}

              <div className="md:col-span-3 border-b border-[#edf1f6] pb-2">
                <div className="text-[10px] font-bold text-[#6b7890] uppercase mb-1">
                  Kronologi Kejadian
                </div>
                <div className="text-[#17243a] whitespace-pre-wrap leading-relaxed">
                  {selectedIncident.description || '-'}
                </div>
              </div>

              {customFields.length > 0 &&
                customFields.map((cf) => (
                  <div key={cf.id} className="border-b border-[#edf1f6] pb-2">
                    <div className="text-[10px] font-bold text-[#6b7890] uppercase mb-1">
                      {cf.label}
                    </div>
                    <div className="text-[#17243a]">
                      {selectedIncident.custom?.[cf.id] || '-'}
                    </div>
                  </div>
                ))}

              {(
                [
                  ['Tindakan Tidak Aman', selectedIncident.unsafeActs],
                  ['Kondisi Tidak Aman', selectedIncident.unsafeConditions],
                  ['Faktor Pribadi', selectedIncident.personalFactors],
                  ['Faktor Pekerjaan', selectedIncident.jobFactors],
                ] as const
              ).map(([label, arr]) => (
                <div key={label} className="md:col-span-3 border-b border-[#edf1f6] pb-2">
                  <div className="text-[10px] font-bold text-[#6b7890] uppercase mb-1">{label}</div>
                  <div className="text-[#17243a]">
                    {arr && arr.length > 0 ? (
                      <ul className="list-disc pl-4 space-y-0.5">
                        {arr.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      '-'
                    )}
                  </div>
                </div>
              ))}

              <div className="md:col-span-3">
                <div className="text-[10px] font-bold text-[#6b7890] uppercase mb-1.5">
                  Dokumentasi Insiden
                </div>
                {selectedIncident.docs && selectedIncident.docs.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {selectedIncident.docs.map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => handleDownloadDoc(doc)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#edf3fb] text-[#214e89] hover:bg-[#dfeaf8] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{doc.name}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-[#6b7890]">Belum ada dokumentasi.</span>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => {
                  const target = selectedIncident;
                  onSelectIncident(null);
                  onEditIncident(target);
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#2463b5] text-white hover:bg-[#1e549b] cursor-pointer"
              >
                Edit Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 bg-[#0c1c32]/65 grid place-items-center p-4 z-50">
          <div className="bg-white rounded-xl p-5 w-full max-w-[400px] border border-[#e2e8f0]">
            <h3 className="text-base font-bold text-[#17243a]">Hapus Data Insiden?</h3>
            <p className="text-xs text-[#6b7890] mt-1.5 leading-relaxed">
              Yakin ingin menghapus catatan <b className="font-mono">{confirmDeleteId}</b>? Perubahan
              akan langsung disinkronkan ke semua komputer.
            </p>
            <div className="flex justify-end gap-2 mt-4">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#f1f4f8] text-[#44536b] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = confirmDeleteId;
                  setConfirmDeleteId(null);
                  await onDeleteIncident(id);
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#c83e4d] text-white hover:bg-[#b03240] cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
