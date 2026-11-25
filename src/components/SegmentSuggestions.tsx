import { ReactNode } from 'react';
import type { ClassValue } from 'clsx';

import { cn } from '@utils/utils.ts';

const SegmentSuggestions = (props: {
  className?: ClassValue;
  segments: string[];
  enterSearchTerm: (term: string) => void;
}): ReactNode => {
  const { className, segments, enterSearchTerm } = props;

  return (
    <div
      className={cn(
        'flex flex-nowrap gap-2 overflow-x-auto overflow-y-hidden',
        'text-base md:text-lg text-nowrap text-zinc-100',
        className
      )}
    >
      {segments.map((segment, index) => {
        return (
          <button
            key={`segment-suggestion-${segment}-${index}`}
            className="px-2 py-1 bg-zinc-950/50 rounded-md backdrop-blur-xs
              animate-appear transition delay-100 duration-300
              hover:bg-rose-600 active:bg-rose-600"
            onClick={() => enterSearchTerm(segment)}
          >
            {segment}
          </button>
        );
      })}
    </div>
  );
};

export default SegmentSuggestions;
