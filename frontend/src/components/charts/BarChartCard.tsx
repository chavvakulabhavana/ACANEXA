import React from "react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface BarChartCardProps {
  title: string;
  subtitle?: string;
  data: any[];
  xKey: string;
  yKey: string;
  color?: string;
  height?: number;
  id?: string;
  onBarClick?: (entry: any) => void;
}

export const BarChartCard: React.FC<BarChartCardProps> = ({
  title,
  subtitle,
  data,
  xKey,
  yKey,
  color = "#4F46E5", // Indigo-600
  height = 300,
  id,
  onBarClick,
}) => {
  return (
    <div
      className="w-full p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm text-left transition-all"
      id={id}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>
        {onBarClick && (
          <span className="text-[11px] font-medium text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-950/40 px-2 py-0.5 rounded-full border border-primary-200/50 dark:border-primary-800/40 self-start sm:self-auto">
            Interactive: Click any bar to view students
          </span>
        )}
      </div>

      <div style={{ width: "100%", height }}>
        <ResponsiveContainer>
          <BarChart
            data={data}
            margin={{ top: 10, right: 10, left: -20, bottom: 20 }}
            onClick={(state: any) => {
              if (onBarClick && state && state.activePayload && state.activePayload.length > 0) {
                onBarClick(state.activePayload[0].payload);
              }
            }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="#E2E8F0"
              className="dark:stroke-slate-800"
            />
            <XAxis
              dataKey={xKey}
              stroke="#94A3B8"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              interval={0}
              angle={-10}
              textAnchor="end"
            />
            <YAxis
              stroke="#94A3B8"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip
              cursor={{ fill: "rgba(99, 102, 241, 0.08)" }}
              contentStyle={{
                backgroundColor: "rgba(15, 23, 42, 0.95)",
                border: "none",
                borderRadius: "8px",
                color: "#fff",
                fontSize: "12px",
              }}
              formatter={(val: any) => [`${val} Students`, "Count"]}
            />
            <Bar
              dataKey={yKey}
              fill={color}
              radius={[6, 6, 0, 0]}
              cursor={onBarClick ? "pointer" : "default"}
              onClick={(entry: any) => {
                if (onBarClick) onBarClick(entry);
              }}
            >
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.color || color}
                  className={onBarClick ? "hover:opacity-80 transition-opacity" : ""}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
