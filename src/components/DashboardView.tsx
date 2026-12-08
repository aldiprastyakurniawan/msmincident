import { useMemo, useState } from 'react';
import {
  Activity,
  Anchor,
  Car,
  Clock,
  Cog,
  Compass,
  DollarSign,
  Download,
  HardHat,
  Layers,
  Plus,
  Truck,
  Wrench,
} from 'lucide-react';
import {
  INCIDENT_TYPES_WITH_COLORS,
  MONTHS_SHORT,
  SEVERITY_LEVELS,
  TENURE_OPTIONS,
  UNIT_RESUME_CATEGORIES,
} from '../constants';
import type { DropdownOptions, Incident } from '../types';
import { DonutChart, HorizontalBarChart, VerticalBarChart } from './Charts';
import { StatusLabel } from './StatusLabel';

interface DashboardViewProps {
  incidents: Incident[];
  dropdownOptions: DropdownOptions;
  onBackupJson: () => void;
  onNewIncident: () => void;
  onSelectIncident: (id: string) => void;
}

function getUnitIcon(unitName: string) {
  switch (unitName) {
    case 'Excavator':
      return <Wrench className="w-5 h-5 text-[#123d83]" />;
    case 'Dump Truck':
      return <Truck className="w-5 h-5 text-[#123d83]" />;
    case 'Grader':
      return <Layers className="w-5 h-5 text-[#123d83]" />;
    case 'Compactor':
      return <Cog className="w-5 h-5 text-[#123d83]" />;
    case 'Bulldozer':
      return <HardHat className="w-5 h-5 text-[#123d83]" />;
    case 'Unit Support':
      return <Compass className="w-5 h-5 text-[#123d83]" />;
    case 'Light Vehicle':
      return <Car className="w-5 h-5 text-[#123d83]" />;
    case 'Non-unit':
      return <Anchor className="w-5 h-5 text-[#123d83]" />;
    default:
      return <Activity className="w-5 h-5 text-[#123d83]" />;
  }
}

export function DashboardView({
  incidents,
  dropdownOptions,
  onBackupJson,
  onNewIncident,
  onSelectIncident,
}: DashboardViewProps) {
  const [dataCategory, setDataCategory] = useState('all');
  const [site, setSite] = useState('all');
  const [year, setYear] = useState('all');
  const [dept, setDept] = useState('all');
  const [type, setType] = useState('all');
  const [shift, setShift] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');

  const availableDepts = useMemo(
    () => Array.from(new Set(incidents.map((x) => x.dept).filter(Boolean))).sort(),
    [incidents],
  );
  const availableTypes = useMemo(
    () => Array.from(new Set(incidents.map((x) => x.type).filter(Boolean))).sort(),
    [incidents],
  );
  const availableSites = useMemo(() => {
    const base = dropdownOptions.site?.length ? dropdownOptions.site : ['BPN', 'KPI'];
    const fromData = incidents.map((x) => x.site).filter(Boolean);
    return Array.from(new Set([...base, ...fromData]));
  }, [dropdownOptions.site, incidents]);
  const availableYears = useMemo(() => {
    const base = ['2026', '2025', '2024'];
    const fromData = incidents.map((x) => x.date?.slice(0, 4)).filter((y) => y && y.length === 4);
    return Array.from(new Set([...base, ...fromData])).sort((a, b) => b.localeCompare(a));
  }, [incidents]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return incidents.filter((x) => {
      if (dataCategory !== 'all' && (x.dataCategory || 'Belum dikategorikan') !== dataCategory)
        return false;
      if (site !== 'all' && x.site !== site) return false;
      if (from && x.date < from) return false;
      if (to && x.date > to) return false;
      if (year !== 'all' && !x.date?.startsWith(year)) return false;
      if (dept !== 'all' && x.dept !== dept) return false;
      if (type !== 'all' && x.type !== type) return false;
      if (shift !== 'all' && x.shift !== shift) return false;
      if (q) {
        const hay = [x.location, x.unitNo, x.description, x.id, x.incidentNo].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [incidents, dataCategory, site, year, dept, type, shift, from, to, search]);

  const lostWorkerSum = useMemo(
    () => filtered.reduce((acc, x) => acc + (Number(x.lostWorker) || 0), 0),
    [filtered],
  );
  const lostAssetSum = useMemo(
    () => filtered.reduce((acc, x) => acc + (Number(x.lostAsset) || 0), 0),
    [filtered],
  );
  const costSum = useMemo(
    () => filtered.reduce((acc, x) => acc + (Number(x.cost) || 0), 0),
    [filtered],
  );

  const monthlyData = useMemo(
    () =>
      MONTHS_SHORT.map((_, i) => filtered.filter((x) => Number(x.date?.slice(5, 7)) === i + 1).length),
    [filtered],
  );

  const groupCount = (key: 'dept' | 'unit') => {
    const map: Record<string, number> = {};
    filtered.forEach((x) => {
      const val = x[key] || 'Tidak diisi';
      map[val] = (map[val] || 0) + 1;
    });
    const entries = Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
    return { keys: entries.map((e) => e[0]), vals: entries.map((e) => e[1]) };
  };

  const deptGrouped = useMemo(() => groupCount('dept'), [filtered]);
  const unitGrouped = useMemo(() => groupCount('unit'), [filtered]);

  const shiftVals = useMemo(
    () => ['Day Shift', 'Night Shift'].map((s) => filtered.filter((x) => x.shift === s).length),
    [filtered],
  );

  const tenureVals = useMemo(
    () => TENURE_OPTIONS.map((t) => filtered.filter((x) => x.tenure === t).length),
    [filtered],
  );

  const typeCounts = useMemo(
    () => INCIDENT_TYPES_WITH_COLORS.map((t) => filtered.filter((x) => x.type === t.label).length),
    [filtered],
  );

  const severityCounts = useMemo(
    () => SEVERITY_LEVELS.map((s) => filtered.filter((x) => x.potential === s.label).length),
    [filtered],
  );

  const factorCounts = (
    key: 'unsafeActs' | 'unsafeConditions' | 'personalFactors' | 'jobFactors',
  ): Array<[string, number]> => {
    const counts: Record<string, number> = {};
    filtered.forEach((x) => {
      const list = Array.isArray(x[key]) ? x[key] : [];
      list.forEach((item) => {
        const label = String(item || '').trim();
        if (label) counts[label] = (counts[label] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7);
  };

  const unsafeActsEntries = useMemo(() => factorCounts('unsafeActs'), [filtered]);
  const unsafeCondEntries = useMemo(() => factorCounts('unsafeConditions'), [filtered]);
  const personalFactorEntries = useMemo(() => factorCounts('personalFactors'), [filtered]);
  const jobFactorEntries = useMemo(() => factorCounts('jobFactors'), [filtered]);

  const recentIncidents = useMemo(
    () => [...filtered].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5),
    [filtered],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#17243a]">
            Dashboard Incident YTD
          </h1>
          <p className="text-xs text-[#6b7890] mt-1">
            Ringkasan kinerja insiden Site BPN & KPI · Sinkronisasi real-time antar komputer
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={onBackupJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#edf3fb] text-[#214e89] hover:bg-[#dfeaf8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Backup Data</span>
          </button>
          <button
            type="button"
            onClick={onNewIncident}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#2463b5] text-white hover:bg-[#1e549b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Input Insiden</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5 bg-white border border-[#e2e8f0] p-3.5 rounded-xl">
        <select
          value={dataCategory}
          onChange={(e) => setDataCategory(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[165px]"
        >
          <option value="all">Semua Data (Internal & Eksternal)</option>
          <option value="Internal">Internal</option>
          <option value="Eksternal">Eksternal</option>
          <option value="Belum dikategorikan">Belum dikategorikan</option>
        </select>

        <select
          value={site}
          onChange={(e) => setSite(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[120px]"
        >
          <option value="all">Semua Site</option>
          {availableSites.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[120px]"
        >
          <option value="all">Semua Tahun</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        <select
          value={dept}
          onChange={(e) => setDept(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[150px]"
        >
          <option value="all">Semua Departemen</option>
          {availableDepts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[160px]"
        >
          <option value="all">Semua Klasifikasi</option>
          {availableTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={shift}
          onChange={(e) => setShift(e.target.value)}
          className="border border-[#e2e8f0] rounded-lg px-2.5 py-2 bg-white text-xs text-[#17243a] min-w-[130px]"
        >
          <option value="all">Semua Shift</option>
          <option value="Day Shift">Day Shift</option>
          <option value="Night Shift">Night Shift</option>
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
          placeholder="Cari lokasi, unit, atau deskripsi…"
          className="flex-1 min-w-[180px] border border-[#e2e8f0] rounded-lg px-3 py-2 bg-white text-xs text-[#17243a]"
        />
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-[#e2e8f0] rounded-xl p-4 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6b7890] uppercase tracking-wider">
              Total Kejadian
            </span>
            <Activity className="w-4 h-4 text-[#2463b5]" />
          </div>
          <div className="text-[28px] font-extrabold text-[#17243a] mt-2 mb-1 tabular-nums font-mono tracking-tight">
            {filtered.length}
          </div>
          <div className="text-[11px] text-[#8792a5]">Jumlah seluruh catatan insiden</div>
        </div>

        <div className="bg-white border border-[#e2e8f0] rounded-xl p-4 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6b7890] uppercase tracking-wider">
              Hari Hilang Pekerja
            </span>
            <Clock className="w-4 h-4 text-[#d8891c]" />
          </div>
          <div className="text-[28px] font-extrabold text-[#17243a] mt-2 mb-1 tabular-nums font-mono tracking-tight">
            {lostWorkerSum}
          </div>
          <div className="text-[11px] text-[#8792a5]">Akumulasi lost work days</div>
        </div>

        <div className="bg-white border border-[#e2e8f0] rounded-xl p-4 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6b7890] uppercase tracking-wider">
              Hari Hilang Alat
            </span>
            <Cog className="w-4 h-4 text-[#16865b]" />
          </div>
          <div className="text-[28px] font-extrabold text-[#17243a] mt-2 mb-1 tabular-nums font-mono tracking-tight">
            {lostAssetSum}
          </div>
          <div className="text-[11px] text-[#8792a5]">Akumulasi downtime alat</div>
        </div>

        <div className="bg-white border border-[#e2e8f0] rounded-xl p-4 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6b7890] uppercase tracking-wider">
              Total Biaya Kerusakan
            </span>
            <DollarSign className="w-4 h-4 text-[#c83e4d]" />
          </div>
          <div className="text-[24px] xl:text-[26px] font-extrabold text-[#17243a] mt-2 mb-1 tabular-nums font-mono tracking-tight truncate">
            Rp {costSum.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-[#8792a5]">Akumulasi biaya kerusakan aset</div>
        </div>
      </div>

      {/* Resume Unit */}
      <div className="bg-white border border-[#e2e8f0] rounded-xl p-4">
        <h3 className="text-[13px] font-bold text-[#17243a]">Resume Unit</h3>
        <p className="text-[11px] text-[#6b7890] mb-3.5">
          Jumlah insiden berdasarkan kategori unit · otomatis mengikuti filter Site dan periode
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3">
          {UNIT_RESUME_CATEGORIES.map((name) => {
            const count = filtered.filter((x) => x.unit === name).length;
            return (
              <div
                key={name}
                className="border border-[#e4ebf4] rounded-lg overflow-hidden bg-white text-center"
              >
                <div className="py-2 flex items-center justify-center bg-[#f8fafd]">
                  {getUnitIcon(name)}
                </div>
                <div className="bg-[#123d83] text-white py-1.5 px-2 text-[10px] font-extrabold tracking-wide uppercase">
                  {name}
                </div>
                <div className="py-2.5 text-xl font-extrabold text-[#142b4c] tabular-nums font-mono">
                  {count}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-8 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Tren Insiden Bulanan</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Jumlah kejadian berdasarkan bulan</p>
          <VerticalBarChart labels={MONTHS_SHORT} values={monthlyData} color="#3474c5" />
        </div>

        <div className="col-span-12 lg:col-span-4 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Klasifikasi Insiden</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Distribusi jenis kejadian</p>
          <DonutChart
            values={typeCounts}
            colors={INCIDENT_TYPES_WITH_COLORS.map((t) => t.color)}
          />
          <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-[11px] text-[#6b7890] mt-2">
            {INCIDENT_TYPES_WITH_COLORS.map((t, i) => (
              <span key={t.label} className="inline-flex items-center gap-1.5">
                <i className="w-2 h-2 rounded-xs inline-block" style={{ background: t.color }} />
                <span>
                  {t.label}: <b className="tabular-nums font-mono text-[#17243a]">{typeCounts[i]}</b>
                </span>
              </span>
            ))}
          </div>
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Insiden Berdasarkan Departemen</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Jumlah kejadian per departemen</p>
          <VerticalBarChart labels={deptGrouped.keys} values={deptGrouped.vals} color="#1786a8" />
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Insiden Berdasarkan Unit</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Kontribusi jenis unit yang terlibat</p>
          <VerticalBarChart labels={unitGrouped.keys} values={unitGrouped.vals} color="#5a78c6" />
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Berdasarkan Shift</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Perbandingan waktu kerja</p>
          <VerticalBarChart
            labels={['Day Shift', 'Night Shift']}
            values={shiftVals}
            color="#d58a31"
          />
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Berdasarkan Lama Kerja</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Masa kerja pekerja saat insiden</p>
          <VerticalBarChart
            labels={['0–3 bln', '3–6 bln', '6–12 bln', '1–2 thn', '2–4 thn', '>4 thn']}
            values={tenureVals}
            color="#2b8b70"
          />
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Potensi Keparahan</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Distribusi tingkat potensi keparahan</p>
          <DonutChart
            values={severityCounts}
            colors={SEVERITY_LEVELS.map((s) => s.color)}
          />
          <div className="flex flex-wrap gap-4 text-[11px] text-[#6b7890] mt-2">
            {SEVERITY_LEVELS.map((s, i) => (
              <span key={s.label} className="inline-flex items-center gap-1.5">
                <i className="w-2 h-2 rounded-xs inline-block" style={{ background: s.color }} />
                <span>
                  {s.label}: <b className="tabular-nums font-mono text-[#17243a]">{severityCounts[i]}</b>
                </span>
              </span>
            ))}
          </div>
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Tindakan Tidak Aman</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Frekuensi tindakan tidak aman yang tercatat</p>
          <HorizontalBarChart entries={unsafeActsEntries} color="#c56a37" />
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Kondisi Tidak Aman</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Frekuensi kondisi tidak aman yang tercatat</p>
          <HorizontalBarChart entries={unsafeCondEntries} color="#b85b5b" />
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Faktor Pribadi</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Frekuensi faktor pribadi yang tercatat</p>
          <HorizontalBarChart entries={personalFactorEntries} color="#5278b8" />
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Faktor Pekerjaan</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">Frekuensi faktor pekerjaan yang tercatat</p>
          <HorizontalBarChart entries={jobFactorEntries} color="#8a6ab4" />
        </div>

        {/* Recent Incidents */}
        <div className="col-span-12 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Insiden Terbaru</h3>
          <p className="text-[11px] text-[#6b7890] mb-3">
            Lima catatan terakhir yang masuk dalam filter
          </p>
          <div className="overflow-x-auto border border-[#e2e8f0] rounded-lg">
            <table className="w-full text-xs whitespace-nowrap border-collapse">
              <thead>
                <tr className="bg-[#f5f8fc] text-[#58667d] text-[10px] uppercase tracking-wider text-left">
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Jenis Data</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Site</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Tanggal</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">ID</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Klasifikasi</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Departemen</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Unit</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Lokasi</th>
                  <th className="py-3 px-3.5 border-b border-[#edf1f6]">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentIncidents.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-8 text-[#6b7890]">
                      Belum ada data untuk ditampilkan.
                    </td>
                  </tr>
                ) : (
                  recentIncidents.map((x) => (
                    <tr
                      key={x.id}
                      onClick={() => onSelectIncident(x.id)}
                      className="hover:bg-[#f9fbfe] border-b border-[#edf1f6] last:border-b-0 cursor-pointer"
                    >
                      <td className="py-2.5 px-3.5">{x.dataCategory || 'Belum dikategorikan'}</td>
                      <td className="py-2.5 px-3.5 font-medium">{x.site || '-'}</td>
                      <td className="py-2.5 px-3.5 font-mono tabular-nums">{x.date}</td>
                      <td className="py-2.5 px-3.5 font-mono font-semibold text-[#1e40af]">
                        {x.incidentNo || x.id}
                      </td>
                      <td className="py-2.5 px-3.5">{x.type}</td>
                      <td className="py-2.5 px-3.5">{x.dept}</td>
                      <td className="py-2.5 px-3.5 font-mono">{x.unitNo || x.unit || '-'}</td>
                      <td className="py-2.5 px-3.5">{x.location}</td>
                      <td className="py-2.5 px-3.5">
                        <StatusLabel status={x.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
