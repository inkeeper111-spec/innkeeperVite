import React from 'react';
import { TruckLoader } from './TruckLoader';

export const LoadingSpinner = ({ text = 'Loading data...', size = 'md' }) => (
  <div className="flex flex-col items-center justify-center px-4 py-12">
    <TruckLoader text={text} size={size} label={text || 'Loading'} />
  </div>
);
