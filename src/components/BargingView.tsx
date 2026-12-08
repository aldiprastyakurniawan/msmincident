import { useMemo, useState } from 'react';
import { Anchor, BarChart3, Download, Layers, Pencil, Plus, Ship, Trash2, X } from 'lucide-react';
import { downloadBlob } from '../api';
import type { BargingRecord, DropdownOptions } from '../types';

interface BargingViewProps {
  barging: BargingRecord[];
  dropdownOptions: DropdownOptions;
  onSaveBarging: (payload: Partial<BargingRecord>, editId?: string) => Promise<void>;
  onDeleteBarging: (id: string) => Promise<void>;
}

export function BargingView({
  barging,
  dropdownOptions,
  onSaveBarging,
  onDeleteBarging,
}: BargingViewProps) {
  const [siteFilter, setSiteFilter] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [date, setDate] = useState('');
  const [site, setSite] = useState('');
  const [ore, setOre] = useState('0');
  const [barges, setBarges] = useState('0');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const siteChoices = dropdownOptions.site?.length ? dropdownOptions.site : ['BPN', 'KPI'];

  const filtered = useMemo(
    () =>
      barging.filter((x) => {
        if (siteFilter !== 'all' && x.site !== siteFilter) return false;
        if (from && x.date < from) return false;
        if (to && x.date > to) return false;
        return true;
      }),
    [barging, siteFilter, from, to],
  );

  const totalOre = useMemo(() => filtered.reduce((acc, x) => acc + (Number(x.ore) || 0), 0), [filtered]);
  const totalBarges = useMemo(
    () => filtered.reduce((acc, x) => acc + (Number(x.barges) || 0), 0),
    [filtered],
  );
  const ratio = totalBarges ? totalOre / totalBarges : 0;

  const openCreateModal = () => {
    setEditId(null);
    setDate(new Date().toISOString().slice(0, 10));
    setSite('');
    setOre('0');
    setBarges('0');
    setModalOpen(true);
  };

  const openEditModal = (x: BargingRecord) => {
    setEditId(x.id);
    setDate(x.date || '');
    setSite(x.site || '');
    setOre(String(x.ore ?? 0));
    setBarges(String(x.barges ?? 0));
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSaveBarging(
        {
          id: editId || undefined,
          date,
          site,
          ore: Number(ore) || 0,
          barges: Number(barges) || 0,
        },
        editId || undefined,
      );
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const exportCsv = () => {
    const rows = [
      ['Tanggal', 'Site', 'Jumlah Barging Ore', 'Jumlah Tongkang', 'Rasio'],
      ...filtered.map((x) => [x.date, x.site, x.ore, x.barges, x.barges ? x.ore / x.barges : 0]),
    ];
    const csv = rows
      .map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(','))
      .join('\n');
    downloadBlob(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), 'MSM_Rasio_Tongkang.csv');
  };

  const backupJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      type: 'MSM_BARGING_BACKUP',
      version: 1,
      records: barging,
    };
    downloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      'MSM_Tongkang_Backup.json',
    );
  };

  const inputCls =
    'w-full border border-[#d8e0eb] rounded-lg px-3 py-2.5 text-xs bg-white text-[#17243a] outline-none focus:border-[#5b8ed2]';
  const labelCls = 'block text-[11px] font-bold text-[#46546b] mb-1.5';

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#17243a]">
            Monitoring Rasio Tongkang
          </h1>
          <p className="text-xs text-[#6b7890] mt-1">
            Rekapitulasi kegiatan barging ore berdasarkan site dan periode.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#edf3fb] text-[#214e89] hover:bg-[#dfeaf8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV Tongkang</span>
          </button>
          <button
            type="button"
            onClick={backupJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#edf3fb] text-[#214e89] hover:bg-[#dfeaf8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Backup Tongkang JSON</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#2463b5] text-white hover:bg-[#1e549b] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Input Data Barging</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5 bg-white border border-[#e2e8f0] p-3.5 rounded-xl">
        <select
          value={siteFilter}
          onChange={(e) => setSiteFilter(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[130px]"
        >
          <option value="all">Semua Site</option>
          {siteChoices.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a]"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a]"
        />
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-[#e2e8f0] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6b7890] uppercase">
              Total Barging Ore
            </span>
            <Layers className="w-4 h-4 text-[#2463b5]" />
          </div>
          <div className="text-[28px] font-extrabold text-[#17243a] mt-2 mb-1 tabular-nums font-mono">
            {totalOre.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-[#8792a5]">Akumulasi barging ore</div>
        </div>

        <div className="bg-white border border-[#e2e8f0] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6b7890] uppercase">Total Tongkang</span>
            <Ship className="w-4 h-4 text-[#16865b]" />
          </div>
          <div className="text-[28px] font-extrabold text-[#17243a] mt-2 mb-1 tabular-nums font-mono">
            {totalBarges.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-[#8792a5]">Akumulasi tongkang</div>
        </div>

        <div className="bg-white border border-[#e2e8f0] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6b7890] uppercase">Rasio Tongkang</span>
            <Anchor className="w-4 h-4 text-[#d8891c]" />
          </div>
          <div className="text-[28px] font-extrabold text-[#17243a] mt-2 mb-1 tabular-nums font-mono">
            {ratio.toFixed(2)}
          </div>
          <div className="text-[11px] text-[#8792a5]">Barging ore ÷ jumlah tongkang</div>
        </div>

        <div className="bg-white border border-[#e2e8f0] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6b7890] uppercase">Jumlah Catatan</span>
            <BarChart3 className="w-4 h-4 text-[#5a78c6]" />
          </div>
          <div className="text-[28px] font-extrabold text-[#17243a] mt-2 mb-1 tabular-nums font-mono">
            {filtered.length}
          </div>
          <div className="text-[11px] text-[#8792a5]">Data operasional tercatat</div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#e2e8f0] rounded-xl p-4">
        <h3 className="text-[13px] font-bold text-[#17243a]">Data Barging</h3>
        <p className="text-[11px] text-[#6b7890] mb-3">
          Rasio tongkang dihitung dari total barging ore dibagi jumlah tongkang.
        </p>
        <div className="overflow-x-auto border border-[#e2e8f0] rounded-lg">
          <table className="w-full text-xs whitespace-nowrap border-collapse">
            <thead>
              <tr className="bg-[#f5f8fc] text-[#58667d] text-[10px] uppercase tracking-wider text-left">
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Tanggal</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Site</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Jumlah Barging Ore</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Jumlah Tongkang</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Rasio</th>
                <th className="py-3 px-3.5 border-b border-[#edf1f6]">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {[...filtered]
                .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                .map((x) => (
                  <tr
                    key={x.id}
                    className="hover:bg-[#f9fbfe] border-b border-[#edf1f6] last:border-b-0"
                  >
                    <td className="py-2.5 px-3.5 font-mono tabular-nums">{x.date}</td>
                    <td className="py-2.5 px-3.5">{x.site}</td>
                    <td className="py-2.5 px-3.5 font-mono tabular-nums">
                      {x.ore.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono tabular-nums">
                      {x.barges.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono font-bold tabular-nums">
                      {x.barges ? (x.ore / x.barges).toFixed(2) : '0.00'}
                    </td>
                    <td className="py-2.5 px-3.5">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(x)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-[#f1f4f8] text-[#44536b] hover:bg-[#e4e9f0] cursor-pointer"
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
          <div className="text-center py-8 text-xs text-[#6b7890]">
            Belum ada data kegiatan barging.
          </div>
        )}
      </div>

      {/* Barging Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-[#0c1c32]/65 grid place-items-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-[520px] border border-[#e2e8f0]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-[#17243a]">
                {editId ? 'Edit Data Barging' : 'Input Data Barging'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg bg-[#f0f3f7] text-[#526078] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className={labelCls}>Tanggal *</label>
                <input
                  type="date"
                  className={inputCls}
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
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
                  {siteChoices.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Jumlah Barging Ore *</label>
                <input
                  type="number"
                  min={0}
                  className={inputCls}
                  required
                  value={ore}
                  onChange={(e) => setOre(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Jumlah Tongkang *</label>
                <input
                  type="number"
                  min={0}
                  className={inputCls}
                  required
                  value={barges}
                  onChange={(e) => setBarges(e.target.value)}
                />
              </div>
              <div className="bg-[#fff8e9] border border-[#f3dfb5] text-[#805916] p-3 rounded-lg text-[11px] leading-relaxed">
                Rasio tongkang = jumlah barging ore ÷ jumlah tongkang. Jika jumlah tongkang 0,
                rasio ditampilkan sebagai 0.
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#f1f4f8] text-[#44536b] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#2463b5] text-white hover:bg-[#1e549b] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDeleteId && (
        <div className="fixed inset-0 bg-[#0c1c32]/65 grid place-items-center p-4 z-50">
          <div className="bg-white rounded-xl p-5 w-full max-w-[400px] border border-[#e2e8f0]">
            <h3 className="text-base font-bold text-[#17243a]">Hapus Data Barging?</h3>
            <p className="text-xs text-[#6b7890] mt-1.5">
              Yakin menghapus catatan barging ini dari server?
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
                  await onDeleteBarging(id);
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#c83e4d] text-white cursor-pointer"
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
