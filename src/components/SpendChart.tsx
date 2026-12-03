import React, { useMemo, useState } from 'react';
import { formatCompactMoney, formatMoney } from '../lib/format';
import type { Expense } from '../types/expense';

interface SpendChartProps {
  expenses: Expense[];
  selectedMonthKey: string;
  priorMonthKey: string;
  monthlyTarget: number;
  currencySymbol: string;
}

export const SpendChart: React.FC<SpendChartProps> = ({
  expenses,
  selectedMonthKey,
  priorMonthKey,
  monthlyTarget,
  currencySymbol,
}) => {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const { daysInMonth, currentCumulative, priorCumulative, dailyTotals, maxVal } = useMemo(() => {
    const [year, month] = selectedMonthKey.split('-').map(Number);
    const totalDays = year && month ? new Date(year, month, 0).getDate() : 30;

    const curDaily = new Array(totalDays).fill(0);
    const prevDaily = new Array(totalDays).fill(0);

    for (const exp of expenses) {
      if (exp.date.startsWith(selectedMonthKey)) {
        const d = Number(exp.date.slice(8, 10));
        if (d >= 1 && d <= totalDays) curDaily[d - 1] += exp.amount;
      } else if (exp.date.startsWith(priorMonthKey)) {
        const d = Number(exp.date.slice(8, 10));
        if (d >= 1 && d <= totalDays) prevDaily[d - 1] += exp.amount;
      }
    }

    const curCum: number[] = [];
    const prevCum: number[] = [];
    let cSum = 0;
    let pSum = 0;
    for (let i = 0; i < totalDays; i++) {
      cSum += curDaily[i];
      pSum += prevDaily[i];
      curCum.push(cSum);
      prevCum.push(pSum);
    }

    const peak = Math.max(monthlyTarget * 1.05, cSum * 1.1, pSum * 1.05, 500);
    return {
      daysInMonth: totalDays,
      currentCumulative: curCum,
      priorCumulative: prevCum,
      dailyTotals: curDaily,
      maxVal: peak,
    };
  }, [expenses, selectedMonthKey, priorMonthKey, monthlyTarget]);

  const width = 640;
  const height = 228;
  const padLeft = 54;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const xForDay = (dayIdx: number) =>
    padLeft + (dayIdx / Math.max(1, daysInMonth - 1)) * plotW;
  const yForVal = (val: number) =>
    padTop + plotH - (Math.min(val, maxVal) / maxVal) * plotH;

  const currentLinePath = currentCumulative
    .map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDay(idx).toFixed(1)} ${yForVal(v).toFixed(1)}`)
    .join(' ');

  const areaPath = `${currentLinePath} L ${xForDay(daysInMonth - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${xForDay(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const priorLinePath = priorCumulative
    .map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDay(idx).toFixed(1)} ${yForVal(v).toFixed(1)}`)
    .join(' ');

  const targetY = yForVal(monthlyTarget);
  const yTicks = [0, maxVal * 0.5, maxVal];
  const xTickDays = [1, 8, 15, 22, daysInMonth];

  const activeIdx = hoveredDay !== null ? hoveredDay - 1 : null;

  return (
    <div className="bg-white border border-[#E6E4DD] rounded-xl p-5 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="text-base font-semibold text-[#111827]">
            Cumulative Spending Pace
          </h2>
          <p className="text-xs text-[#525866] mt-0.5">
            Month-to-date total compared against prior month and budget target
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#525866]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#0F766E] inline-block" />
            <span>Selected Month</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#9CA3AF] inline-block" />
            <span>Prior Month</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 border-t border-dashed border-[#D97706] inline-block" />
            <span>Target ({formatCompactMoney(monthlyTarget, currencySymbol)})</span>
          </span>
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="Cumulative spending pace chart"
          onMouseLeave={() => setHoveredDay(null)}
        >
          <defs>
            <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F766E" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#0F766E" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines & Y Labels */}
          {yTicks.map((tick, idx) => {
            const y = yForVal(tick);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E6E4DD"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#7C828D] text-[10px] font-mono tabular-nums"
                >
                  {formatCompactMoney(tick, currencySymbol)}
                </text>
              </g>
            );
          })}

          {/* Monthly Target Line */}
          {monthlyTarget > 0 && (
            <line
              x1={padLeft}
              y1={targetY}
              x2={width - padRight}
              y2={targetY}
              stroke="#D97706"
              strokeWidth="1.25"
              strokeDasharray="4 4"
            />
          )}

          {/* Prior Month Line */}
          <path
            d={priorLinePath}
            fill="none"
            stroke="#9CA3AF"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Current Month Area & Line */}
          <path d={areaPath} fill="url(#spendFill)" />
          <path
            d={currentLinePath}
            fill="none"
            stroke="#0F766E"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* X Axis Labels */}
          {xTickDays.map((day) => (
            <text
              key={day}
              x={xForDay(day - 1)}
              y={height - 6}
              textAnchor="middle"
              className="fill-[#7C828D] text-[10px] font-mono tabular-nums"
            >
              Day {day}
            </text>
          ))}

          {/* Hover Guide & Point */}
          {activeIdx !== null && (
            <g>
              <line
                x1={xForDay(activeIdx)}
                y1={padTop}
                x2={xForDay(activeIdx)}
                y2={padTop + plotH}
                stroke="#111827"
                strokeOpacity="0.2"
                strokeWidth="1"
              />
              <circle
                cx={xForDay(activeIdx)}
                cy={yForVal(currentCumulative[activeIdx])}
                r="4"
                fill="#0F766E"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </g>
          )}

          {/* Invisible hover columns for crisp day scrubbing */}
          {currentCumulative.map((_, idx) => {
            const colW = plotW / daysInMonth;
            return (
              <rect
                key={idx}
                x={xForDay(idx) - colW / 2}
                y={padTop}
                width={colW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredDay(idx + 1)}
              />
            );
          })}
        </svg>

        {/* Precision Hover Readout Bar */}
        <div className="mt-2 pt-2.5 border-t border-[#E6E4DD] flex flex-wrap items-center justify-between gap-2 text-xs">
          {activeIdx !== null ? (
            <>
              <span className="font-medium text-[#111827] font-mono tabular-nums">
                {selectedMonthKey}-{String(activeIdx + 1).padStart(2, '0')}
              </span>
              <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-[#525866]">
                <span>
                  Day Spend: <strong className="text-[#111827]">{formatMoney(dailyTotals[activeIdx], currencySymbol)}</strong>
                </span>
                <span>
                  Cumulative: <strong className="text-[#0F766E]">{formatMoney(currentCumulative[activeIdx], currencySymbol)}</strong>
                </span>
                <span>
                  Prior Month: <strong className="text-[#525866]">{formatMoney(priorCumulative[activeIdx], currencySymbol)}</strong>
                </span>
              </div>
            </>
          ) : (
            <span className="text-[#7C828D]">
              Hover across the chart to inspect daily cumulative totals
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
