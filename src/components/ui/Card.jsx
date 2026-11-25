import React from 'react';

export const Card = ({ children, className = '', title, subtitle, action, footer }) => {
  return (
    <div className={`min-w-0 overflow-hidden rounded-xl border border-orvelle-border/80 bg-white shadow-sm ${className}`}>
      {(title || subtitle || action) && (
        <div
          className="flex flex-col gap-3 border-b border-orvelle-border/60 sm:flex-row sm:items-start sm:justify-between"
          style={{ padding: 'var(--rs-card-pad)' }}
        >
          <div className="min-w-0 flex-1">
            {title && <h3 className="rs-body break-words font-semibold text-orvelle-primary">{title}</h3>}
            {subtitle && <p className="rs-caption mt-0.5 break-words text-orvelle-muted">{subtitle}</p>}
          </div>
          {action && <div className="w-full min-w-0 sm:w-auto sm:flex-none [&>*]:max-w-full [&>*]:flex-wrap">{action}</div>}
        </div>
      )}
      <div style={{ padding: 'var(--rs-card-pad)' }}>{children}</div>
      {footer && (
        <div
          className="flex flex-col gap-3 border-t border-orvelle-border/60 bg-orvelle-ivory sm:flex-row sm:items-center sm:justify-between"
          style={{ padding: 'calc(var(--rs-card-pad) * 0.75) var(--rs-card-pad)' }}
        >
          {footer}
        </div>
      )}
    </div>
  );
};

