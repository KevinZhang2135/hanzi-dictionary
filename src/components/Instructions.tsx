/* React and components */
import { ReactNode } from 'react';
import type { ClassValue } from 'clsx';

/* Icons */
import {
  MagnifyingGlassIcon,
  ClipboardIcon,
} from '@heroicons/react/24/outline';

/* Misc utility */
import { cn } from '@utils/utils.ts';

/* Icons and graphics */
const iconClassName = 'size-6 self-start flex-none stroke-2';
const clipboardIcon = <ClipboardIcon className={iconClassName} />;
const searchIcon = <MagnifyingGlassIcon className={iconClassName} />;

const Instructions = ({ className }: { className?: ClassValue }): ReactNode => {
  return (
    <div
      className={cn(
        'flex flex-col gap-2 body-text text-pretty',
        '*:gap-3 *:bg-zinc-800',
        className
      )}
    >
      <div className="button">
        {searchIcon}
        <p>
          Search any Chinese character or phrase to look up its Pinyin and
          English definition. If the phrase is not found, it will be spliced
          into its constituent segments as suggestions.
        </p>
      </div>
      <div className="button">
        {clipboardIcon}
        <p>
          Text as well as images on the clipboard can be searched via the
          clipboard icon.
        </p>
      </div>
    </div>
  );
};

export default Instructions;
