import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { DEFAULT_DROPDOWN_OPTIONS } from '../constants';
import type { CustomField, DropdownOptionKey, DropdownOptions } from '../types';

interface ConfigViewProps {
  customFields: CustomField[];
  dropdownOptions: DropdownOptions;
  onSaveConfig: (payload: {
    customFields?: CustomField[];
    dropdownOptions?: DropdownOptions;
  }) => Promise<void>;
  onToast: (msg: string) => void;
}

export function ConfigView({
  customFields,
  dropdownOptions,
  onSaveConfig,
  onToast,
}: ConfigViewProps) {
  const [label, setLabel] = useState('');
  const [type, setType] = useState<CustomField['type']>('text');
  const [optionsText, setOptionsText] = useState('');
  const [required, setRequired] = useState<'yes' | 'no'>('no');

  const [dropdownDraft, setDropdownDraft] = useState<Record<DropdownOptionKey, string>>({
    site: '',
    dept: '',
    role: '',
    unit: '',
    activity: '',
    type: '',
  });

  useEffect(() => {
    const keys: DropdownOptionKey[] = ['site', 'dept', 'role', 'unit', 'activity', 'type'];
    const next = {} as Record<DropdownOptionKey, string>;
    for (const k of keys) {
      const arr = dropdownOptions[k]?.length ? dropdownOptions[k]! : DEFAULT_DROPDOWN_OPTIONS[k];
      next[k] = arr.join(', ');
    }
    setDropdownDraft(next);
  }, [dropdownOptions]);

  const handleAddField = async (e: React.FormEvent) => {
    e.preventDefault();
    const opts = optionsText
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
    if (type === 'select' && !opts.length) {
      onToast('Masukkan minimal satu pilihan dropdown.');
      return;
    }
    const nextFields: CustomField[] = [
      ...customFields,
      {
        id: 'cf' + Date.now(),
        label: label.trim(),
        type,
        options: opts,
        required: required === 'yes',
      },
    ];
    await onSaveConfig({ customFields: nextFields });
    setLabel('');
    setType('text');
    setOptionsText('');
    setRequired('no');
    onToast('Pertanyaan baru ditambahkan dan disinkronkan.');
  };

  const handleRemoveField = async (id: string) => {
    const nextFields = customFields.filter((f) => f.id !== id);
    await onSaveConfig({ customFields: nextFields });
    onToast('Pertanyaan dihapus dari formulir.');
  };

  const handleSaveDropdowns = async () => {
    const next: DropdownOptions = {};
    (Object.keys(dropdownDraft) as DropdownOptionKey[]).forEach((k) => {
      next[k] = dropdownDraft[k]
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    });
    await onSaveConfig({ dropdownOptions: next });
    onToast('Pilihan dropdown diperbarui dan disinkronkan ke seluruh komputer.');
  };

  const inputCls =
    'w-full border border-[#d8e0eb] rounded-lg px-3 py-2.5 text-xs bg-white text-[#17243a] outline-none focus:border-[#5b8ed2]';
  const labelCls = 'block text-[11px] font-bold text-[#46546b] mb-1.5';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#17243a]">
          Konfigurasi Formulir
        </h1>
        <p className="text-xs text-[#6b7890] mt-1">
          Atur pertanyaan tambahan dan pilihan dropdown pada formulir input insiden. Perubahan
          langsung berlaku di semua komputer.
        </p>
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Tambah Pertanyaan Formulir</h3>
          <p className="text-[11px] text-[#6b7890] mb-3.5">
            Pertanyaan yang dibuat akan muncul pada formulir input insiden.
          </p>
          <form onSubmit={handleAddField} className="space-y-3">
            <div>
              <label className={labelCls}>Nama Pertanyaan</label>
              <input
                className={inputCls}
                required
                placeholder="Contoh: Kondisi cuaca"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Tipe Isian</label>
              <select
                className={inputCls}
                value={type}
                onChange={(e) => setType(e.target.value as CustomField['type'])}
              >
                <option value="text">Jawaban singkat</option>
                <option value="number">Angka</option>
                <option value="date">Tanggal</option>
                <option value="select">Pilihan dropdown</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Pilihan (pisahkan dengan koma, khusus dropdown)</label>
              <input
                className={inputCls}
                placeholder="Cerah, Hujan, Mendung"
                value={optionsText}
                onChange={(e) => setOptionsText(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Wajib diisi?</label>
              <select
                className={inputCls}
                value={required}
                onChange={(e) => setRequired(e.target.value as 'yes' | 'no')}
              >
                <option value="no">Tidak</option>
                <option value="yes">Ya</option>
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#2463b5] text-white hover:bg-[#1e549b] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambahkan Pertanyaan</span>
            </button>
          </form>
        </div>

        <div className="col-span-12 lg:col-span-6 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Daftar Pertanyaan Tambahan</h3>
          <p className="text-[11px] text-[#6b7890] mb-3.5">
            Pertanyaan dapat dihapus dari formulir. Data lama yang sudah tersimpan tetap ada.
          </p>
          {customFields.length === 0 ? (
            <div className="text-center py-8 text-xs text-[#6b7890]">
              Belum ada pertanyaan tambahan.
            </div>
          ) : (
            <div className="divide-y divide-[#e2e8f0]">
              {customFields.map((f) => (
                <div key={f.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#17243a]">{f.label}</div>
                    <div className="text-[11px] text-[#6b7890]">
                      {f.type} · {f.required ? 'Wajib' : 'Opsional'}
                      {f.type === 'select' ? ` · ${f.options.join(', ')}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveField(f.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-[#fff0f1] text-[#b52f40] hover:bg-[#ffe1e4] cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Hapus</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="col-span-12 bg-white border border-[#e2e8f0] rounded-xl p-4">
          <h3 className="text-[13px] font-bold text-[#17243a]">Kelola Pilihan Dropdown Bawaan</h3>
          <p className="text-[11px] text-[#6b7890] mb-3.5">
            Edit daftar pilihan untuk Site, Departemen, Jabatan, Jenis Unit, Aktivitas, dan
            Klasifikasi Insiden. Pisahkan setiap pilihan dengan koma.
          </p>
          <div className="space-y-3 mb-4">
            {(Object.keys(dropdownDraft) as DropdownOptionKey[]).map((k) => (
              <div key={k}>
                <label className={labelCls}>{k.toUpperCase()}</label>
                <input
                  className={inputCls}
                  value={dropdownDraft[k]}
                  onChange={(e) =>
                    setDropdownDraft((prev) => ({ ...prev, [k]: e.target.value }))
                  }
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={handleSaveDropdowns}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#2463b5] text-white hover:bg-[#1e549b] cursor-pointer"
          >
            Simpan Pilihan Dropdown
          </button>
        </div>
      </div>
    </div>
  );
}

interface SettingsViewProps {
  username: string;
  envPasscodeConfigured: boolean;
  onUpdateCredentials: (payload: {
    newUsername: string;
    currentPassword: string;
    newPassword: string;
  }) => Promise<void>;
  onImportJson: (payload: unknown) => Promise<void>;
  onClearAllIncidents: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function SettingsView({
  username,
  envPasscodeConfigured,
  onUpdateCredentials,
  onImportJson,
  onClearAllIncidents,
  onToast,
}: SettingsViewProps) {
  const [newUsername, setNewUsername] = useState(username);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingCreds, setSavingCreds] = useState(false);

  const [pendingImportPayload, setPendingImportPayload] = useState<{
    summary: string;
    payload: unknown;
  } | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setNewUsername(username);
  }, [username]);

  const handleCredSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      onToast('Konfirmasi password tidak sama.');
      return;
    }
    setSavingCreds(true);
    try {
      await onUpdateCredentials({
        newUsername: newUsername.trim(),
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } finally {
      setSavingCreds(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      if (Array.isArray(parsed)) {
        setPendingImportPayload({
          summary: `Import ${parsed.length} catatan insiden ke server? Data akan digabung berdasarkan ID dan langsung tersinkron ke seluruh komputer.`,
          payload: parsed,
        });
      } else if (parsed && parsed.type === 'MSM_RTP_BACKUP' && Array.isArray(parsed.records)) {
        setPendingImportPayload({
          summary: `Import ${parsed.records.length} data RTP ke server? Data akan digabung berdasarkan ID RTP.`,
          payload: parsed,
        });
      } else if (parsed && parsed.type === 'MSM_BARGING_BACKUP' && Array.isArray(parsed.records)) {
        setPendingImportPayload({
          summary: `Import ${parsed.records.length} data tongkang ke server? Data akan digabung berdasarkan ID.`,
          payload: parsed,
        });
      } else {
        onToast('Format backup JSON tidak dikenali.');
      }
    } catch {
      onToast('File backup tidak valid.');
    }
  };

  const inputCls =
    'w-full border border-[#d8e0eb] rounded-lg px-3 py-2.5 text-xs bg-white text-[#17243a] outline-none focus:border-[#5b8ed2]';
  const labelCls = 'block text-[11px] font-bold text-[#46546b] mb-1.5';

  return (
    <div className="space-y-4 max-w-[640px]">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#17243a]">Pengaturan Akun</h1>
        <p className="text-xs text-[#6b7890] mt-1">
          Ubah kredensial akses server untuk seluruh komputer yang terhubung.
        </p>
      </div>

      <div className="bg-white border border-[#e2e8f0] rounded-xl p-5">
        <div className="bg-[#fff8e9] border border-[#f3dfb5] text-[#805916] p-3 rounded-lg text-[11px] leading-relaxed mb-4">
          {envPasscodeConfigured
            ? 'Password dikelola melalui environment variable ADMIN_PASSCODE pada konfigurasi server.'
            : 'Kredensial disimpan terenkripsi di server. Setiap perubahan password akan berlaku untuk login komputer berikutnya.'}
        </div>

        <form onSubmit={handleCredSubmit} className="space-y-3.5">
          <div>
            <label className={labelCls}>Username Baru</label>
            <input
              className={inputCls}
              required
              disabled={envPasscodeConfigured}
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Password Saat Ini</label>
            <input
              type="password"
              className={inputCls}
              required
              disabled={envPasscodeConfigured}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Password Baru (min. 8 karakter)</label>
            <input
              type="password"
              minLength={8}
              className={inputCls}
              required
              disabled={envPasscodeConfigured}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Konfirmasi Password Baru</label>
            <input
              type="password"
              minLength={8}
              className={inputCls}
              required
              disabled={envPasscodeConfigured}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={savingCreds || envPasscodeConfigured}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#2463b5] text-white hover:bg-[#1e549b] disabled:opacity-50 cursor-pointer"
          >
            {savingCreds ? 'Menyimpan...' : 'Simpan Perubahan Akun'}
          </button>
        </form>
      </div>

      <div className="bg-white border border-[#e2e8f0] rounded-xl p-5">
        <h3 className="text-[13px] font-bold text-[#17243a]">Manajemen Data Server</h3>
        <p className="text-[11px] text-[#6b7890] mt-1 mb-3.5">
          Data tersimpan terpusat di server. Anda dapat mengimpor file backup JSON dari versi
          sebelumnya agar langsung tersedia di seluruh komputer.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#edf3fb] text-[#214e89] hover:bg-[#dfeaf8] cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Backup JSON</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmClearAll(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#fff0f1] text-[#b52f40] hover:bg-[#ffe1e4] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hapus Semua Data Insiden</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
      </div>

      {/* Confirm Import Modal */}
      {pendingImportPayload && (
        <div className="fixed inset-0 bg-[#0c1c32]/65 grid place-items-center p-4 z-50">
          <div className="bg-white rounded-xl p-5 w-full max-w-[430px] border border-[#e2e8f0]">
            <h3 className="text-base font-bold text-[#17243a]">Konfirmasi Import Backup</h3>
            <p className="text-xs text-[#6b7890] mt-1.5 leading-relaxed">
              {pendingImportPayload.summary}
            </p>
            <div className="flex justify-end gap-2 mt-4">
              <button
                type="button"
                onClick={() => setPendingImportPayload(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#f1f4f8] text-[#44536b] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const p = pendingImportPayload.payload;
                  setPendingImportPayload(null);
                  await onImportJson(p);
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#2463b5] text-white cursor-pointer"
              >
                Import ke Server
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Clear All Modal */}
      {confirmClearAll && (
        <div className="fixed inset-0 bg-[#0c1c32]/65 grid place-items-center p-4 z-50">
          <div className="bg-white rounded-xl p-5 w-full max-w-[430px] border border-[#e2e8f0]">
            <h3 className="text-base font-bold text-[#17243a]">Kosongkan Database Insiden?</h3>
            <p className="text-xs text-[#6b7890] mt-1.5 leading-relaxed">
              Yakin menghapus SELURUH data insiden di server? Tindakan ini langsung berlaku di semua
              komputer yang terhubung.
            </p>
            <div className="flex justify-end gap-2 mt-4">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#f1f4f8] text-[#44536b] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmClearAll(false);
                  await onClearAllIncidents();
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#c83e4d] text-white cursor-pointer"
              >
                Ya, Hapus Semua
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
