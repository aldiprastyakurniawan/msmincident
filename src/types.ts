export interface DocAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  createdAt: string;
}

export interface Incident {
  id: string;
  incidentNo: string;
  dataCategory: string;
  site: string;
  date: string;
  time: string;
  shift: string;
  type: string;
  dept: string;
  location: string;
  worker: string;
  role: string;
  tenure: string;
  unit: string;
  unitNo: string;
  activity: string;
  injury: string;
  lostWorker: number | string;
  lostAsset: number | string;
  cost: number | string;
  bargingOre: number | string;
  bargeCount: number | string;
  potential: string;
  status: 'Open' | 'On Progress' | 'Closed' | string;
  description: string;
  unsafeActs: string[];
  unsafeConditions: string[];
  personalFactors: string[];
  jobFactors: string[];
  custom: Record<string, string>;
  docs: DocAttachment[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface RtpRecord {
  id: string;
  registrationNo: string;
  unitNo: string;
  site: string;
  date: string;
  due: string;
  title: string;
  finding?: string;
  dept: string;
  pic: string;
  status: 'Open' | 'Close' | string;
  docs: DocAttachment[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface BargingRecord {
  id: string;
  date: string;
  site: string;
  ore: number;
  barges: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface CustomField {
  id: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'select';
  options: string[];
  required: boolean;
}

export type DropdownOptionKey = 'site' | 'dept' | 'role' | 'unit' | 'activity' | 'type';

export type DropdownOptions = Partial<Record<DropdownOptionKey, string[]>>;

export interface WorkspaceState {
  incidents: Incident[];
  rtps: RtpRecord[];
  barging: BargingRecord[];
  customFields: CustomField[];
  dropdownOptions: DropdownOptions;
}

export interface AuthStatusResponse {
  needsSetup: boolean;
  envPasscodeConfigured: boolean;
  defaultUsername: string;
}

export interface ConnectedClientInfo {
  clientId: string;
  username: string;
  connectedAt: string;
}

export type ServerWsEvent =
  | { type: 'auth:ok'; clientId: string; username: string }
  | { type: 'auth:error'; message: string }
  | { type: 'sync:full'; state: WorkspaceState }
  | { type: 'presence:update'; activeCount: number; clients: ConnectedClientInfo[] }
  | { type: 'incident:upserted'; incident: Incident; actor: string }
  | { type: 'incident:deleted'; id: string; actor: string }
  | { type: 'rtp:upserted'; rtp: RtpRecord; actor: string }
  | { type: 'rtp:deleted'; id: string; actor: string }
  | { type: 'barging:upserted'; record: BargingRecord; actor: string }
  | { type: 'barging:deleted'; id: string; actor: string }
  | { type: 'config:updated'; customFields: CustomField[]; dropdownOptions: DropdownOptions; actor: string }
  | { type: 'data:imported'; state: WorkspaceState; summary: string; actor: string }
  | { type: 'data:cleared'; actor: string };
