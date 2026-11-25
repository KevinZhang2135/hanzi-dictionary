import { ReactNode } from 'react';
import type { ClassValue } from 'clsx';

import { cn } from '@utils/utils.ts';

const Instructions = ({ className }: { className?: ClassValue }): ReactNode => {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <p>
        Input any Chinese character or phrase in the search bar to look up its
        Pinyin and English definition. Text as well as images on the clipboard
        can be searched via the clipboard icon.
      </p>
      <p>
        If the phrase is not found, it will be spliced into its constituent
        segments as suggestions.
      </p>
    </div>
  );
};

export default Instructions;
