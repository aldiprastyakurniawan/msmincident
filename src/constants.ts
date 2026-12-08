import type { DropdownOptionKey } from './types';

export const COMPANY_LOGO_SRC =
  'data:image/webp;base64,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';

export const DEFAULT_DROPDOWN_OPTIONS: Record<DropdownOptionKey, string[]> = {
  site: ['BPN', 'KPI'],
  dept: ['Produksi', 'Plant', 'HSE', 'Engineering', 'Logistik', 'HCGS', 'Manajemen', 'Lainnya'],
  role: ['Operator', 'Driver', 'Mekanik', 'Group Leader', 'Pengawas', 'Staff', 'Lainnya'],
  unit: [
    'Excavator',
    'Dump Truck',
    'Grader',
    'Compactor',
    'Bulldozer',
    'Unit Support',
    'Light Vehicle',
    'Other',
    'Non-unit',
  ],
  activity: [
    'Hauling Ore',
    'Hauling OB',
    'Loading Ore',
    'Loading OB',
    'Land Clearing',
    'Maintenance',
    'Parkir',
    'Perjalanan',
    'Pembukaan Jalan',
    'Service Unit',
    'Lainnya',
  ],
  type: [
    'Fatality',
    'Lost Time Injury (LTI)',
    'Medical Treatment Injury (MTI)',
    'Minor Injury',
    'Property Damage',
    'Nearmiss',
    'Potential Environment Issue',
  ],
};

export const UNIT_RESUME_CATEGORIES = [
  'Excavator',
  'Dump Truck',
  'Grader',
  'Compactor',
  'Bulldozer',
  'Other',
  'Unit Support',
  'Light Vehicle',
  'Non-unit',
] as const;

export const INCIDENT_TYPES_WITH_COLORS = [
  { label: 'Fatality', color: '#1e293b' },
  { label: 'Lost Time Injury (LTI)', color: '#c83e4d' },
  { label: 'Medical Treatment Injury (MTI)', color: '#e45d65' },
  { label: 'Minor Injury', color: '#d8891c' },
  { label: 'Property Damage', color: '#eab308' },
  { label: 'Nearmiss', color: '#19a36b' },
  { label: 'Potential Environment Issue', color: '#1683a0' },
];

export const SEVERITY_LEVELS = [
  { label: 'Low', color: '#2b8b70' },
  { label: 'Medium', color: '#d58a31' },
  { label: 'High', color: '#c83e4d' },
];

export const TENURE_OPTIONS = [
  '0–3 Bulan',
  '3–6 Bulan',
  '6–12 Bulan',
  '1–2 Tahun',
  '2–4 Tahun',
  '>4 Tahun',
];

export const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];
