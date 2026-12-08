import { useEffect, useRef } from 'react';

interface BaseChartProps {
  height?: number;
}

interface VerticalBarChartProps extends BaseChartProps {
  labels: string[];
  values: number[];
  color: string;
}

export function VerticalBarChart({ labels, values, color, height = 225 }: VerticalBarChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const draw = () => {
      const rect = wrap.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      const w = Math.max(280, rect.width);
      const h = height;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (!labels.length) {
        ctx.fillStyle = '#8b96a8';
        ctx.textAlign = 'center';
        ctx.font = '12px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('Belum ada data', w / 2, h / 2);
        return;
      }

      const left = 36;
      const bottom = 42;
      const top = 18;
      const right = 10;
      const plotW = w - left - right;
      const plotH = h - top - bottom;
      const max = Math.max(1, ...values);
      const step = max <= 5 ? 1 : Math.ceil(max / 4);

      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.strokeStyle = '#e9eef4';
      ctx.lineWidth = 1;

      for (let v = 0; v <= max; v += step) {
        const y = top + plotH - (v / max) * plotH;
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(w - right, y);
        ctx.stroke();
        ctx.fillStyle = '#8490a2';
        ctx.textAlign = 'right';
        ctx.fillText(String(v), left - 8, y + 3);
      }

      const slot = plotW / Math.max(labels.length, 1);
      const bw = Math.min(34, slot * 0.56);

      values.forEach((v, i) => {
        const bh = (v / max) * plotH;
        const x = left + i * slot + (slot - bw) / 2;
        const y = top + plotH - bh;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, y, bw, Math.max(0, bh), [4, 4, 0, 0]);
        ctx.fill();

        ctx.fillStyle = '#344258';
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(v), x + bw / 2, Math.max(11, y - 5));

        ctx.fillStyle = '#65738a';
        ctx.font = '10px "Plus Jakarta Sans", sans-serif';
        let lab = labels[i] || '';
        if (lab.length > 12) lab = lab.slice(0, 11) + '…';
        ctx.fillText(lab, x + bw / 2, h - 18);
      });
      ctx.textAlign = 'left';
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [labels, values, color, height]);

  return (
    <div ref={wrapRef} style={{ height }} className="w-full relative">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}

interface HorizontalBarChartProps extends BaseChartProps {
  entries: Array<[string, number]>;
  color: string;
}

export function HorizontalBarChart({ entries, color, height = 225 }: HorizontalBarChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const draw = () => {
      const rect = wrap.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      const w = Math.max(280, rect.width);
      const h = height;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (!entries.length) {
        ctx.fillStyle = '#8b96a8';
        ctx.textAlign = 'center';
        ctx.font = '12px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('Belum ada data', w / 2, h / 2);
        return;
      }

      const left = Math.min(190, w * 0.48);
      const right = 32;
      const top = 10;
      const bottom = 10;
      const rowH = Math.max(24, (h - top - bottom) / entries.length);
      const max = Math.max(1, ...entries.map((e) => e[1]));
      const plotW = w - left - right;

      entries.forEach(([label, value], i) => {
        const y = top + i * rowH;
        const barW = (value / max) * plotW;

        ctx.fillStyle = '#65738a';
        ctx.font = '10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'right';
        const text = label.length > 30 ? label.slice(0, 28) + '…' : label;
        ctx.fillText(text, left - 8, y + rowH * 0.62);

        ctx.fillStyle = '#edf1f6';
        ctx.fillRect(left, y + rowH * 0.22, plotW, Math.max(8, rowH * 0.48));
        ctx.fillStyle = color;
        ctx.fillRect(left, y + rowH * 0.22, barW, Math.max(8, rowH * 0.48));

        ctx.fillStyle = '#344258';
        ctx.textAlign = 'left';
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.fillText(String(value), Math.min(w - 20, left + barW + 6), y + rowH * 0.62);
      });
      ctx.textAlign = 'left';
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [entries, color, height]);

  return (
    <div ref={wrapRef} style={{ height }} className="w-full relative">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}

interface DonutChartProps extends BaseChartProps {
  values: number[];
  colors: string[];
  centerLabel?: string;
}

export function DonutChart({ values, colors, centerLabel = 'Total insiden', height = 225 }: DonutChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const draw = () => {
      const rect = wrap.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      const w = Math.max(240, rect.width);
      const h = height;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const total = values.reduce((a, b) => a + b, 0);
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) * 0.35;
      const inner = r * 0.62;

      if (!total) {
        ctx.fillStyle = '#8b96a8';
        ctx.textAlign = 'center';
        ctx.font = '12px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('Belum ada data', cx, cy);
        return;
      }

      let start = -Math.PI / 2;
      values.forEach((v, i) => {
        if (!v) return;
        const end = start + (v / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, start, end);
        ctx.arc(cx, cy, inner, end, start, true);
        ctx.closePath();
        ctx.fillStyle = colors[i] || '#2463b5';
        ctx.fill();
        start = end;
      });

      ctx.fillStyle = '#1c2d46';
      ctx.textAlign = 'center';
      ctx.font = 'bold 24px "JetBrains Mono", monospace';
      ctx.fillText(String(total), cx, cy + 4);
      ctx.font = '10px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#78869b';
      ctx.fillText(centerLabel, cx, cy + 20);
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [values, colors, centerLabel, height]);

  return (
    <div ref={wrapRef} style={{ height }} className="w-full relative">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}
