import { twMerge } from 'tailwind-merge';
import { clsx, type ClassValue } from 'clsx';
import { TermDefinition } from '@utils/types';

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

/*
 * Imports dictionary entries for Chinese characters and phrases and mappings
 * for traditional and simplified characters
 */
const [cedictEntries, cedictCharToIndex] = await Promise.all([
  fetch('cedict-ts.json').then((res) => res.json()),
  fetch('char-mappings.json').then((res) => res.json()),
]);

/**
 * Retrieves the dictionary entries for a specified term.
 * @param {string} term The specified character or phrase to retrieve the
 *   dictionary entry for
 * @returns A list of dictionary entry objects for the specified term, or []
 *   if the term does not exist
 */
const getDictEntries = (term: string): TermDefinition[] => {
  // Check if the term exists in the dictionary entries and retrieves all
  // definitions associated with the term.
  if (term in cedictCharToIndex)
    return cedictCharToIndex[term].map((index: number) => cedictEntries[index]);

  return [];
};

export { cn, cedictCharToIndex, getDictEntries };
