import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { downloadBlob, downloadServerDoc, uploadDocsApi } from '../api';
import type { DocAttachment, DropdownOptions, RtpRecord } from '../types';
import { DonutChart, VerticalBarChart } from './Charts';
import { StatusLabel } from './StatusLabel';

interface RtpViewProps {
  token: string;
  rtps: RtpRecord[];
  dropdownOptions: DropdownOptions;
  onSaveRtp: (payload: Partial<RtpRecord>, editId?: string) => Promise<void>;
  onToggleRtp: (id: string) => Promise<void>;
  onDeleteRtp: (id: string) => Promise<void>;
  onToast: (msg: string) => void;
}

function isRtpOverdue(x: RtpRecord): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return x.status === 'Open' && Boolean(x.due) && x.due < today;
}

export function RtpView({
  token,
  rtps,
  dropdownOptions,
  onSaveRtp,
  onToggleRtp,
  onDeleteRtp,
  onToast,
}: RtpViewProps) {
  const [siteFilter, setSiteFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [registrationNo, setRegistrationNo] = useState('');
  const [unitNo, setUnitNo] = useState('');
  const [site, setSite] = useState('');
  const [date, setDate] = useState('');
  const [due, setDue] = useState('');
  const [title, setTitle] = useState('');
  const [dept, setDept] = useState('');
  const [pic, setPic] = useState('');
  const [status, setStatus] = useState('Open');
  const [existingDocs, setExistingDocs] = useState<DocAttachment[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const availableDepts = useMemo(
    () => Array.from(new Set(rtps.map((x) => x.dept).filter(Boolean))).sort(),
    [rtps],
  );

  const siteChoices = dropdownOptions.site?.length ? dropdownOptions.site : ['BPN', 'KPI'];
  const deptChoices = dropdownOptions.dept?.length
    ? dropdownOptions.dept
    : ['Produksi', 'Plant', 'HSE', 'Engineering', 'Logistik', 'HCGS', 'Manajemen'];

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return rtps.filter((x) => {
      if (siteFilter !== 'all' && x.site !== siteFilter) return false;
      if (deptFilter !== 'all' && x.dept !== deptFilter) return false;
      if (statusFilter !== 'all' && x.status !== statusFilter) return false;
      if (from && x.date < from) return false;
      if (to && x.date > to) return false;
      if (q && !JSON.stringify(x).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rtps, siteFilter, deptFilter, statusFilter, from, to, search]);

  const openCount = useMemo(() => filtered.filter((x) => x.status === 'Open').length, [filtered]);
  const closeCount = useMemo(() => filtered.filter((x) => x.status === 'Close').length, [filtered]);
  const overdueCount = useMemo(() => filtered.filter(isRtpOverdue).length, [filtered]);

  const deptChartData = useMemo(() => {
    const deps = Array.from(new Set(filtered.map((x) => x.dept).filter(Boolean)));
    return {
      labels: deps,
      values: deps.map((d) => filtered.filter((x) => x.dept === d).length),
    };
  }, [filtered]);

  const siteChartData = useMemo(
    () => ({
      labels: siteChoices,
      values: siteChoices.map((s) => filtered.filter((x) => x.site === s).length),
    }),
    [filtered, siteChoices],
  );

  const openCreateModal = () => {
    setEditId(null);
    setRegistrationNo('');
    setUnitNo('');
    setSite('');
    setDate(new Date().toISOString().slice(0, 10));
    setDue('');
    setTitle('');
    setDept('');
    setPic('');
    setStatus('Open');
    setExistingDocs([]);
    setSelectedFiles([]);
    setModalOpen(true);
  };

  const openEditModal = (x: RtpRecord) => {
    setEditId(x.id);
    setRegistrationNo(x.registrationNo || '');
    setUnitNo(x.unitNo || '');
    setSite(x.site || '');
    setDate(x.date || '');
    setDue(x.due || '');
    setTitle(x.title || x.finding || '');
    setDept(x.dept || '');
    setPic(x.pic || '');
    setStatus(x.status || 'Open');
    setExistingDocs(x.docs || []);
    setSelectedFiles([]);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const uploaded = selectedFiles.length ? await uploadDocsApi(token, selectedFiles, 10) : [];
      await onSaveRtp(
        {
          id: editId || undefined,
          registrationNo,
          unitNo,
          site,
          date,
          due,
          title,
          dept,
          pic,
          status,
          docs: [...existingDocs, ...uploaded],
        },
        editId || undefined,
      );
      setModalOpen(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan data RTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const exportCsv = () => {
    const rows = [
      [
        'ID RTP',
        'Nomor Registrasi',
        'Nomor Unit',
        'Site',
        'Tanggal RTP',
        'Nama RTP',
        'Departemen / Manajemen PIC',
        'PIC',
        'Due Date',
        'Status',
        'Dokumentasi',
      ],
      ...filtered.map((x) => [
        x.id,
        x.registrationNo || '',
        x.unitNo || '',
        x.site || '',
        x.date || '',
        x.title || x.finding || '',
        x.dept || '',
        x.pic || '',
        x.due || '',
        x.status || '',
        (x.docs || []).map((d) => d.name).join(' | '),
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(','))
      .join('\n');
    downloadBlob(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), 'MSM_RTP_Monitoring.csv');
  };

  const backupJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      type: 'MSM_RTP_BACKUP',
      version: 1,
      records: rtps,
    };
    downloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      'MSM_RTP_Backup.json',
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
            Dashboard Monitoring RTP
          </h1>
          <p className="text-xs text-[#6b7890] mt-1">
            Satu nomor registrasi atau insiden dapat memiliki beberapa RTP. Setiap RTP dipantau
            terpisah berdasarkan PIC, due date, dan status.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#edf3fb] text-[#214e89] hover:bg-[#dfeaf8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV RTP</span>
          </button>
          <button
            type="button"
            onClick={backupJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#edf3fb] text-[#214e89] hover:bg-[#dfeaf8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Backup RTP JSON</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#2463b5] text-white hover:bg-[#1e549b] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah RTP</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5 bg-white border border-[#e2e8f0] p-3.5 rounded-xl">
        <select
          value={siteFilter}
          onChange={(e) => setSiteFilter(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[125px]"
        >
          <option value="all">Semua Site</option>
          {siteChoices.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[155px]"
        >
          <option value="all">Semua Departemen</option>
          {availableDepts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[130px]"
        >
          <option value="all">Semua Status</option>
          <option value="Open">Open</option>
          <option value="Close">Close</option>
        </select>

        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          title="Tanggal mulai"
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a]"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          title="Tanggal akhir"
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a]"
        />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nomor registrasi, insiden, unit, temuan, PIC…"
          className="flex-1 min-w-[180px] border border-[#e2e8f0] rounded-lg px-3 py-2 bg-white text-xs text-[#17243a]"
        />
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-[#e2e8f0] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6b7890] uppercase">Total RTP</span>
            <ClipboardList className="w-4 h-4 text-[#2463b5]" />
          </div>
          <div className="text-[28px] font-extrabold text-[#17243a] mt-2 mb-1 tabular-nums font-mono">
            {filtered.length}
          </div>
          <div className="text-[11px] text-[#8792a5]">Seluruh rencana tindak perbaikan</div>
        </div>

        <div className="bg-white border border-[#e2e8f0] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6b7890] uppercase">RTP Open</span>
            <Clock className="w-4 h-4 text-[#c83e4d]" />
          </div>
          <div className="text-[28px] font-extrabold text-[#17243a] mt-2 mb-1 tabular-nums font-mono">
            {openCount}
          </div>
          <div className="text-[11px] text-[#8792a5]">Menunggu penyelesaian</div>
        </div>

        <div className="bg-white border border-[#e2e8f0] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6b7890] uppercase">RTP Close</span>
            <CheckCircle2 className="w-4 h-4 text-[#16865b]" />
          </div>
          <div className="text-[28px] font-extrabold text-[#17243a] mt-2 mb-1 tabular-nums font-mono">
            {closeCount}
          </div>
          <div className="text-[11px] text-[#8792a5]">Telah ditutup / diverifikasi</div>
        </div>

        <div className="bg-white border border-[#e2e8f0] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6b7890] uppercase">RTP Overdue</span>
            <AlertTriangle className="w-4 h-4 text-[#d8891c]" />
          </div>
          <div className="text-[28px] font-extrabold text-[#17243a] mt-2 mb-1 tabular-nums font-mono">
            {overdueCount}
          </div>
          <div className="text-[11px] text-[#8792a5]">Open melewati due date</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">RTP per Departemen</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Jumlah RTP berdasarkan departemen</p>
          <VerticalBarChart
            labels={deptChartData.labels}
            values={deptChartData.values}
            color="#6eaa4b"
          />
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Persentase Penyelesaian RTP</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Proporsi RTP Close dan Open</p>
          <DonutChart
            values={[closeCount, openCount]}
            colors={['#18a65c', '#e32727']}
            centerLabel="Total RTP"
          />
          <div className="flex gap-4 text-[11px] text-[#6b7890] mt-2">
            <span className="inline-flex items-center gap-1.5">
              <i className="w-2 h-2 rounded-xs bg-[#18a65c] inline-block" />
              Close: <b className="font-mono text-[#17243a]">{closeCount}</b>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="w-2 h-2 rounded-xs bg-[#e32727] inline-block" />
              Open: <b className="font-mono text-[#17243a]">{openCount}</b>
            </span>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">RTP Berdasarkan Site</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Perbandingan jumlah RTP antar site</p>
          <VerticalBarChart
            labels={siteChartData.labels}
            values={siteChartData.values}
            color="#e0a800"
          />
        </div>

        {/* Table */}
        <div className="col-span-12 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Daftar Monitoring RTP</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">
            Ubah status RTP setelah tindakan diverifikasi. RTP yang melewati due date otomatis
            ditandai overdue.
          </p>
          <div className="overflow-x-auto border border-[#e2e8f0] rounded-lg">
            <table className="w-full text-xs whitespace-nowrap border-collapse">
              <thead>
                <tr className="bg-[#f5f8fc] text-[#58667d] text-[10px] uppercase tracking-wider text-left">
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Nomor Registrasi</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Nomor Unit</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">ID RTP</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Site</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Tanggal</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Nama RTP</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Departemen PIC</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">PIC</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Due Date</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Status</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Dokumentasi</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {[...filtered]
                  .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                  .map((x) => {
                    const overdue = isRtpOverdue(x);
                    return (
                      <tr
                        key={x.id}
                        className="hover:bg-[#f9fbfe] border-b border-[#edf1f6] last:border-b-0"
                      >
                        <td className="py-2.5 px-3.5 font-semibold font-mono">
                          {x.registrationNo || '-'}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono">{x.unitNo || '-'}</td>
                        <td className="py-2.5 px-3.5 font-mono text-[#6b7890]">{x.id}</td>
                        <td className="py-2.5 px-3.5">{x.site}</td>
                        <td className="py-2.5 px-3.5 font-mono tabular-nums">{x.date}</td>
                        <td className="py-2.5 px-3.5 max-w-[260px] truncate" title={x.title || x.finding}>
                          {x.title || x.finding}
                        </td>
                        <td className="py-2.5 px-3.5">{x.dept}</td>
                        <td className="py-2.5 px-3.5">{x.pic}</td>
                        <td className="py-2.5 px-3.5 font-mono tabular-nums">{x.due}</td>
                        <td className="py-2.5 px-3.5">
                          <StatusLabel status={x.status} overdue={overdue} />
                        </td>
                        <td className="py-2.5 px-3.5">
                          {x.docs && x.docs.length > 0 ? (
                            <div className="flex flex-col gap-1">
                              {x.docs.map((doc) => (
                                <button
                                  key={doc.id}
                                  type="button"
                                  onClick={() => downloadServerDoc(token, doc)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#214e89] hover:underline cursor-pointer text-left"
                                >
                                  <Download className="w-3 h-3 shrink-0" />
                                  <span className="truncate max-w-[140px]">{doc.name}</span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[#6b7890]">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onToggleRtp(x.id)}
                              className="px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-[#edf3fb] text-[#214e89] hover:bg-[#dfeaf8] cursor-pointer"
                            >
                              {x.status === 'Open' ? 'Close RTP' : 'Reopen'}
                            </button>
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
                    );
                  })}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="text-center py-8 text-xs text-[#6b7890]">
              Belum ada RTP. Tambahkan data untuk memulai monitoring.
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit RTP Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-[#0c1c32]/65 grid place-items-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-[760px] max-h-[90vh] overflow-y-auto border border-[#e2e8f0]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-[#17243a]">
                {editId ? `Edit RTP · ${editId}` : 'Tambah RTP'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg bg-[#f0f3f7] text-[#526078] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Nomor Registrasi *</label>
                <input
                  className={inputCls}
                  required
                  placeholder="Contoh: REG-HSE-2026-001"
                  value={registrationNo}
                  onChange={(e) => setRegistrationNo(e.target.value)}
                />
                <p className="text-[10px] text-[#6b7890] mt-1">
                  Nomor registrasi yang sama boleh dipakai untuk beberapa RTP.
                </p>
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
                <label className={labelCls}>Tanggal RTP *</label>
                <input
                  type="date"
                  className={inputCls}
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>

              <div>
                <label className={labelCls}>Due Date *</label>
                <input
                  type="date"
                  className={inputCls}
                  required
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                />
              </div>

              <div>
                <label className={labelCls}>Status</label>
                <select
                  className={inputCls}
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="Open">Open</option>
                  <option value="Close">Close</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label className={labelCls}>Nama RTP / Rencana Tindak Perbaikan *</label>
                <input
                  className={inputCls}
                  required
                  placeholder="Contoh: Perbaikan rambu dan pengendalian kecepatan hauling road"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label className={labelCls}>Departemen / Manajemen PIC *</label>
                <select
                  className={inputCls}
                  required
                  value={dept}
                  onChange={(e) => setDept(e.target.value)}
                >
                  <option value="">Pilih departemen</option>
                  {deptChoices.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className={labelCls}>PIC / Penanggung Jawab *</label>
                <input
                  className={inputCls}
                  required
                  value={pic}
                  onChange={(e) => setPic(e.target.value)}
                />
              </div>

              <div className="md:col-span-3">
                <label className={labelCls}>Dokumentasi RTP (Opsional)</label>
                <input
                  type="file"
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                  multiple
                  onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
                  className={inputCls}
                />
                <p className="text-[11px] text-[#6b7890] mt-1">
                  Dokumentasi tersimpan di server (maksimal 10 MB per file).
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
                          className="text-[#214e89] font-semibold cursor-pointer"
                        >
                          {doc.name}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExistingDocs((prev) => prev.filter((d) => d.id !== doc.id))
                          }
                          className="text-[#b52f40] cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="md:col-span-3 flex justify-end gap-2 pt-2">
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
                  {submitting ? 'Menyimpan...' : 'Simpan RTP'}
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
            <h3 className="text-base font-bold text-[#17243a]">Hapus Data RTP?</h3>
            <p className="text-xs text-[#6b7890] mt-1.5">
              Yakin menghapus RTP <b className="font-mono">{confirmDeleteId}</b>?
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
                  await onDeleteRtp(id);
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
