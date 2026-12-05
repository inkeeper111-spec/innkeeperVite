import React from 'react';
import { TruckLoader } from './TruckLoader';

/**
 * Shared loading placeholder. Uses the app-wide truck loader animation.
 */
export const DataSkeleton = ({
  variant = 'table',
  rows = 5,
  columns = 4,
  className = '',
  label = 'Loading data'
}) => {
  const size = variant === 'page' ? 'lg' : 'md';
  const minHeight = variant === 'page'
    ? 'min-h-[320px]'
    : variant === 'cards'
      ? 'min-h-[220px]'
      : 'min-h-[180px]';

  return (
    <div
      className={`flex w-full flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-10 ${minHeight} ${className}`}
      data-skeleton-variant={variant}
      data-skeleton-rows={rows}
      data-skeleton-columns={columns}
    >
      <TruckLoader size={size} text={label} label={label} />
    </div>
  );
};
