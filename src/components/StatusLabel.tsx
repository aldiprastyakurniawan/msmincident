import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';

interface StatusLabelProps {
  status: string;
  overdue?: boolean;
}

export function StatusLabel({ status, overdue }: StatusLabelProps) {
  const isClosed = status === 'Closed' || status === 'Close';
  const isOpen = status === 'Open';

  if (overdue) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#fff0f1] text-[#b52f40] text-xs font-semibold whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{status} · Overdue</span>
      </span>
    );
  }

  if (isClosed) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#eaf8f1] text-[#14784f] text-xs font-semibold whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{status}</span>
      </span>
    );
  }

  if (isOpen) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#fff0f1] text-[#bd3342] text-xs font-semibold whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{status}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#fff5e7] text-[#a7650d] text-xs font-semibold whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}
