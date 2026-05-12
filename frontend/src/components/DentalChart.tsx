import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { chartApi } from '../api/client';
import { useUIStore } from '../store/uiStore';

// Universal numbering system: teeth 1–32
// Upper: 1–16 (right to left), Lower: 17–32 (left to right)

type Surface = 'OCCLUSAL' | 'BUCCAL' | 'LINGUAL' | 'MESIAL' | 'DISTAL';
type Condition = 'HEALTHY' | 'CARIES' | 'FILLED' | 'CROWN' | 'MISSING' | 'IMPLANT' | 'WATCH';

interface ChartEntry {
  toothNumber: number;
  surface: Surface;
  condition: Condition;
}

interface DentalChartProps {
  patientId: string;
  entries: ChartEntry[];
  readonly?: boolean;
}

const CONDITION_COLORS: Record<Condition, string> = {
  HEALTHY:  '#22c55e',
  CARIES:   '#ef4444',
  FILLED:   '#3b82f6',
  CROWN:    '#f59e0b',
  MISSING:  '#6b7280',
  IMPLANT:  '#8b5cf6',
  WATCH:    '#f97316',
};

const CONDITIONS: Condition[] = ['HEALTHY', 'CARIES', 'FILLED', 'CROWN', 'MISSING', 'IMPLANT', 'WATCH'];
const SURFACES: Surface[] = ['OCCLUSAL', 'BUCCAL', 'LINGUAL', 'MESIAL', 'DISTAL'];

const UPPER_TEETH = Array.from({ length: 16 }, (_, i) => i + 1);
const LOWER_TEETH = Array.from({ length: 16 }, (_, i) => i + 17);

function getConditionForSurface(
  entries: ChartEntry[],
  tooth: number,
  surface: Surface
): Condition {
  return entries.find((e) => e.toothNumber === tooth && e.surface === surface)?.condition ?? 'HEALTHY';
}

interface ToothSVGProps {
  toothNumber: number;
  entries: ChartEntry[];
  isUpper: boolean;
  onClick?: (tooth: number, surface: Surface) => void;
}

function ToothSVG({ toothNumber, entries, isUpper, onClick }: ToothSVGProps) {
  const c = (s: Surface) => CONDITION_COLORS[getConditionForSurface(entries, toothNumber, s)];
  const sz = 32;
  const m = sz / 2;
  const o = sz * 0.25;

  // 5-segment SVG tooth diagram
  return (
    <g style={{ cursor: onClick ? 'pointer' : 'default' }}>
      {/* Buccal (top) */}
      <polygon
        points={`0,0 ${sz},0 ${sz - o},${o} ${o},${o}`}
        fill={c('BUCCAL')}
        stroke="#1e293b"
        strokeWidth="1"
        onClick={() => onClick?.(toothNumber, 'BUCCAL')}
        opacity={0.9}
      >
        <title>Buccal</title>
      </polygon>
      {/* Lingual (bottom) */}
      <polygon
        points={`${o},${sz - o} ${sz - o},${sz - o} ${sz},${sz} 0,${sz}`}
        fill={c('LINGUAL')}
        stroke="#1e293b"
        strokeWidth="1"
        onClick={() => onClick?.(toothNumber, 'LINGUAL')}
        opacity={0.9}
      >
        <title>Lingual</title>
      </polygon>
      {/* Mesial (left) */}
      <polygon
        points={`0,0 ${o},${o} ${o},${sz - o} 0,${sz}`}
        fill={c('MESIAL')}
        stroke="#1e293b"
        strokeWidth="1"
        onClick={() => onClick?.(toothNumber, 'MESIAL')}
        opacity={0.9}
      >
        <title>Mesial</title>
      </polygon>
      {/* Distal (right) */}
      <polygon
        points={`${sz - o},${o} ${sz},0 ${sz},${sz} ${sz - o},${sz - o}`}
        fill={c('DISTAL')}
        stroke="#1e293b"
        strokeWidth="1"
        onClick={() => onClick?.(toothNumber, 'DISTAL')}
        opacity={0.9}
      >
        <title>Distal</title>
      </polygon>
      {/* Occlusal (center) */}
      <rect
        x={o}
        y={o}
        width={sz - 2 * o}
        height={sz - 2 * o}
        fill={c('OCCLUSAL')}
        stroke="#1e293b"
        strokeWidth="1"
        onClick={() => onClick?.(toothNumber, 'OCCLUSAL')}
        opacity={0.9}
      >
        <title>Occlusal</title>
      </rect>
    </g>
  );
}

export function DentalChart({ patientId, entries, readonly }: DentalChartProps) {
  const [selectedTooth, setSelectedTooth] = useState<number | null>(null);
  const [selectedSurface, setSelectedSurface] = useState<Surface | null>(null);
  const [selectedCondition, setSelectedCondition] = useState<Condition>('CARIES');
  const addToast = useUIStore((s) => s.addToast);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (data: { toothNumber: number; surface: Surface; condition: Condition }) =>
      chartApi.addEntry(patientId, data),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Chart entry saved' });
      queryClient.invalidateQueries({ queryKey: ['patient-chart', patientId] });
      setSelectedTooth(null);
      setSelectedSurface(null);
    },
    onError: (err: Error) => addToast({ type: 'error', title: err.message }),
  });

  const handleToothClick = (tooth: number, surface: Surface) => {
    if (readonly) return;
    setSelectedTooth(tooth);
    setSelectedSurface(surface);
  };

  const handleSave = () => {
    if (selectedTooth && selectedSurface) {
      mutation.mutate({ toothNumber: selectedTooth, surface: selectedSurface, condition: selectedCondition });
    }
  };

  const TOOTH_SIZE = 32;
  const GAP = 4;
  const TOTAL_WIDTH = 16 * (TOOTH_SIZE + GAP);

  return (
    <div className="space-y-6">
      {/* Legend */}
      <div className="flex flex-wrap gap-2">
        {CONDITIONS.map((c) => (
          <span key={c} className="flex items-center gap-1.5 text-xs text-slate-300">
            <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: CONDITION_COLORS[c] }} />
            {c}
          </span>
        ))}
      </div>

      {/* SVG Chart */}
      <div className="overflow-x-auto">
        <svg
          width={TOTAL_WIDTH}
          height={(TOOTH_SIZE + 20) * 2 + 24}
          className="block mx-auto"
          style={{ minWidth: 400 }}
        >
          {/* Upper label */}
          <text x={TOTAL_WIDTH / 2} y={12} textAnchor="middle" fill="#94a3b8" fontSize={10}>
            UPPER
          </text>

          {/* Upper teeth */}
          {UPPER_TEETH.map((num, i) => (
            <g key={num} transform={`translate(${i * (TOOTH_SIZE + GAP)}, 16)`}>
              <ToothSVG
                toothNumber={num}
                entries={entries}
                isUpper={true}
                onClick={handleToothClick}
              />
              <text
                x={TOOTH_SIZE / 2}
                y={TOOTH_SIZE + 12}
                textAnchor="middle"
                fill={selectedTooth === num ? '#60a5fa' : '#64748b'}
                fontSize={8}
                fontWeight={selectedTooth === num ? 'bold' : 'normal'}
              >
                {num}
              </text>
            </g>
          ))}

          {/* Divider line */}
          <line
            x1={0} y1={16 + TOOTH_SIZE + 18}
            x2={TOTAL_WIDTH} y2={16 + TOOTH_SIZE + 18}
            stroke="#334155" strokeWidth={1}
            strokeDasharray="4 4"
          />

          {/* Lower label */}
          <text x={TOTAL_WIDTH / 2} y={16 + TOOTH_SIZE + 28} textAnchor="middle" fill="#94a3b8" fontSize={10}>
            LOWER
          </text>

          {/* Lower teeth */}
          {LOWER_TEETH.map((num, i) => (
            <g key={num} transform={`translate(${i * (TOOTH_SIZE + GAP)}, ${16 + TOOTH_SIZE + 32})`}>
              <text
                x={TOOTH_SIZE / 2}
                y={-4}
                textAnchor="middle"
                fill={selectedTooth === num ? '#60a5fa' : '#64748b'}
                fontSize={8}
                fontWeight={selectedTooth === num ? 'bold' : 'normal'}
              >
                {num}
              </text>
              <ToothSVG
                toothNumber={num}
                entries={entries}
                isUpper={false}
                onClick={handleToothClick}
              />
            </g>
          ))}
        </svg>
      </div>

      {/* Entry form */}
      {!readonly && selectedTooth && selectedSurface && (
        <div className="card-sm animate-slide-up space-y-4">
          <p className="text-sm font-medium text-slate-200">
            Tooth #{selectedTooth} — <span className="text-brand-400">{selectedSurface}</span>
          </p>
          <div className="form-group">
            <label className="label">Condition</label>
            <div className="flex flex-wrap gap-2">
              {CONDITIONS.map((c) => (
                <button
                  key={c}
                  onClick={() => setSelectedCondition(c)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all duration-150 ${
                    selectedCondition === c
                      ? 'border-transparent text-white shadow-glow'
                      : 'border-surface-border text-slate-400 hover:text-slate-200'
                  }`}
                  style={selectedCondition === c ? { backgroundColor: CONDITION_COLORS[c] } : {}}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button className="btn-primary btn-sm" onClick={handleSave} disabled={mutation.isPending} id="btn-save-chart">
              {mutation.isPending ? 'Saving...' : 'Save Entry'}
            </button>
            <button className="btn-ghost btn-sm" onClick={() => { setSelectedTooth(null); setSelectedSurface(null); }}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
