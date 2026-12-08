import type {
  AuthStatusResponse,
  BargingRecord,
  CustomField,
  DocAttachment,
  DropdownOptions,
  Incident,
  RtpRecord,
  WorkspaceState,
} from './types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data?.error || `Permintaan gagal (${res.status})`, res.status);
  }
  return data as T;
}

export async function getAuthStatus(): Promise<AuthStatusResponse> {
  return requestJson<AuthStatusResponse>('/api/auth/status');
}

export async function setupAdminAccount(
  username: string,
  password: string,
): Promise<{ token: string; username: string }> {
  return requestJson('/api/auth/setup', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function loginAccount(
  username: string,
  password: string,
): Promise<{ token: string; username: string }> {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function updateCredentials(
  token: string,
  payload: { newUsername: string; currentPassword: string; newPassword: string },
): Promise<{ token: string; username: string }> {
  return requestJson('/api/auth/credentials', {
    method: 'PUT',
    body: JSON.stringify(payload),
  }, token);
}

export async function fetchWorkspaceState(token: string): Promise<WorkspaceState> {
  return requestJson<WorkspaceState>('/api/state', {}, token);
}

export async function saveIncidentApi(
  token: string,
  incident: Partial<Incident>,
  editId?: string,
): Promise<{ incident: Incident }> {
  if (editId) {
    return requestJson(`/api/incidents/${encodeURIComponent(editId)}`, {
      method: 'PUT',
      body: JSON.stringify(incident),
    }, token);
  }
  return requestJson('/api/incidents', {
    method: 'POST',
    body: JSON.stringify(incident),
  }, token);
}

export async function deleteIncidentApi(token: string, id: string): Promise<void> {
  await requestJson(`/api/incidents/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export async function clearAllIncidentsApi(token: string): Promise<void> {
  await requestJson('/api/incidents', { method: 'DELETE' }, token);
}

export async function saveRtpApi(
  token: string,
  rtp: Partial<RtpRecord>,
  editId?: string,
): Promise<{ rtp: RtpRecord }> {
  if (editId) {
    return requestJson(`/api/rtps/${encodeURIComponent(editId)}`, {
      method: 'PUT',
      body: JSON.stringify(rtp),
    }, token);
  }
  return requestJson('/api/rtps', {
    method: 'POST',
    body: JSON.stringify(rtp),
  }, token);
}

export async function toggleRtpApi(token: string, id: string): Promise<{ rtp: RtpRecord }> {
  return requestJson(`/api/rtps/${encodeURIComponent(id)}/toggle`, { method: 'PATCH' }, token);
}

export async function deleteRtpApi(token: string, id: string): Promise<void> {
  await requestJson(`/api/rtps/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export async function saveBargingApi(
  token: string,
  record: Partial<BargingRecord>,
  editId?: string,
): Promise<{ record: BargingRecord }> {
  if (editId) {
    return requestJson(`/api/barging/${encodeURIComponent(editId)}`, {
      method: 'PUT',
      body: JSON.stringify(record),
    }, token);
  }
  return requestJson('/api/barging', {
    method: 'POST',
    body: JSON.stringify(record),
  }, token);
}

export async function deleteBargingApi(token: string, id: string): Promise<void> {
  await requestJson(`/api/barging/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export async function saveConfigApi(
  token: string,
  payload: { customFields?: CustomField[]; dropdownOptions?: DropdownOptions },
): Promise<{ customFields: CustomField[]; dropdownOptions: DropdownOptions }> {
  return requestJson('/api/config', {
    method: 'PUT',
    body: JSON.stringify(payload),
  }, token);
}

export async function importJsonBackupApi(
  token: string,
  payload: unknown,
): Promise<{ summary: string; state: WorkspaceState }> {
  return requestJson('/api/import', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, token);
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Gagal membaca file ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

export async function uploadDocsApi(
  token: string,
  files: File[],
  maxMb = 10,
): Promise<DocAttachment[]> {
  if (!files.length) return [];
  const prepared = [];
  for (const f of files) {
    if (f.size > maxMb * 1024 * 1024) {
      throw new Error(`File ${f.name} melebihi batas ${maxMb} MB.`);
    }
    prepared.push({
      name: f.name,
      type: f.type || 'application/octet-stream',
      dataBase64: await fileToBase64(f),
    });
  }
  const res = await requestJson<{ docs: DocAttachment[] }>(
    '/api/uploads',
    {
      method: 'POST',
      body: JSON.stringify({ files: prepared }),
    },
    token,
  );
  return res.docs;
}

export async function downloadServerDoc(token: string, doc: DocAttachment): Promise<void> {
  const res = await fetch(`/api/uploads/${encodeURIComponent(doc.id)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Gagal mengunduh dokumentasi dari server.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = doc.name || 'dokumentasi';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
