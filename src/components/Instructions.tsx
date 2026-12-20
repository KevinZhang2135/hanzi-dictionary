/* React and components */
import { ReactNode } from 'react';
import type { ClassValue } from 'clsx';

/* Misc utility */
import { cn } from '@utils/utils.ts';

const Instructions = ({ className }: { className?: ClassValue }): ReactNode => {
  return (
    <div
      className={cn(
        `flex flex-col gap-2 text-pretty
        *:gap-3 *:bg-theme-800`,
        className
      )}
    >
      <p className="button">
        Search any Chinese character or phrase to look up its Pinyin and English
        definition. If the phrase is not found, it will be spliced into its
        constituent segments as suggestions.
      </p>
      <p className="button">
        Text as well as images on the clipboard can be searched via the
        clipboard icon.
      </p>
    </div>
  );
};

export default Instructions;
