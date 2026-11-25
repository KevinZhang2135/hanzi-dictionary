import { ReactNode } from 'react';
import type { ClassValue } from 'clsx';

import { cn } from '@utils/utils.ts';

const Spinner = ({ className }: { className?: ClassValue }): ReactNode => {
  return (
    <div className={cn(className)}>
      <svg className="animate-spin-fast" viewBox="0 0 24 24">
        <path stroke="currentColor" d="M 12 4 A 8 8 0 0 1 20 12" />
      </svg>
    </div>
  );
};

export default Spinner;
