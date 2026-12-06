import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

export const RevenueTrendChart = ({ data = [], formatCurrency }) => (
  <ResponsiveContainer width="100%" height="100%">
    <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
      <defs>
        <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#3b77ab" stopOpacity={0.4} />
          <stop offset="95%" stopColor="#3b77ab" stopOpacity={0.0} />
        </linearGradient>
      </defs>
      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
      <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
      <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={formatCurrency} />
      <Tooltip
        contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
        formatter={(val) => [formatCurrency(val), 'Revenue']}
      />
      <Area type="monotone" dataKey="revenue" stroke="#2c5e8d" strokeWidth={2.5} fillOpacity={1} fill="url(#revenueGrad)" />
    </AreaChart>
  </ResponsiveContainer>
);
