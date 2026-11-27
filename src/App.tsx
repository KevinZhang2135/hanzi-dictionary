/* React and components */
import { ReactNode, useEffect, useState } from 'react';

import DefinitionDeck from '@components/DefinitionDeck';
import SegmentSuggestions from '@components/SegmentSuggestions';

/* Icons */
import {
  ClipboardIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
} from '@heroicons/react/24/outline';
import Spinner from '@components/Spinner';

/* Misc utility */
import { TermDefinition } from '@utils/types';
import { cn } from '@utils/utils.ts';

/* Chinese segmenter */
const segmenterZh = new Intl.Segmenter('zh', { granularity: 'word' });

/* Tesseract OCR */
import { createWorker } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';

// Will not work on all devices, but works for Chrome Extensions
import corePath from 'tesseract.js-core/tesseract-core-simd.wasm.js?url';
import Instructions from '@components/Instructions';
import HandwritingCanvas from '@components/HandwritingCanvas';

/*
 * Imports dictionary entries for Chinese characters and phrases and mappings
 * for traditional and simplified characters
 */
const dictEntries = await fetch('cedict-ts.json').then((res) => res.json());
const charMappings = await fetch('char-mappings.json').then((res) =>
  res.json()
);

/* Icons and graphics */
const clipboardIcon = <ClipboardIcon className="size-6 stroke-2" />;
const handwriteIcon = <PencilSquareIcon className="size-6 stroke-2" />;
const searchIcon = <MagnifyingGlassIcon className="size-6 stroke-2" />;
const spinnerIcon = <Spinner className={'size-6 rotate-60 stroke-2'} />;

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
  if (term in charMappings) {
    return charMappings[term].map((index: number) => dictEntries[index]);
  }

  return [];
};

const App = (): ReactNode => {
  // The text within the main search bar
  const [searchTerm, setSearchTerm] = useState<string>('');

  // The sequence of words within `searchTerm`
  const [segments, setSegments] = useState<string[]>([]);

  // The set of definitions associated with `searchTerm`
  const [definitions, setDefinitions] = useState<TermDefinition[]>([]);

  // Initializing Tesseract
  const [workerInProgress, setWorkerInProgress] = useState<boolean>(false);
  const [worker, setWorker] = useState<Tesseract.Worker | null>(null);
  useEffect(() => {
    // Attempts to load SIMD core path
    createWorker(['chi_sim', 'chi_tra'], 1, {
      workerPath,
      langPath: 'trained-data',
      corePath,
      workerBlobURL: false,
      cacheMethod: 'refresh',
    }).then(setWorker);

    return () => {
      worker?.terminate();
    };
  }, []);

  /**
   * Looks up the term in the dictionary and clears the {@code searchTerm}. If
   * the term exists, all definitions are outputted to {@code definitions}.
   * Otherwise, if the term is not immediately in the dictionary, the phrase
   * is segmented into smaller segments in {@code segments}
   * @param {string} term The phrase to look up
   */
  const enterSearchTerm = (term: string) => {
    term = term.replaceAll(/\s/g, ''); // Remove all whitespace
    if (!term) return; // Empty search term
    setSearchTerm(''); // Clears text in the main search bar

    // Attempts to directly search the term; some slang terms may not be
    // recognized by the segmenter
    if (term in charMappings) {
      setDefinitions(getDictEntries(term));
      return;
    }

    // Otherwise, attempts to segment the term into smaller sub-terms.
    // If the term is not in the dictionary, split it into its constituent
    // characters that are in the dictionary
    const segments = Array.from(segmenterZh.segment(term)).reduce(
      (acc, { segment }) => {
        if (segment in charMappings) {
          return [...acc, segment];
        }

        return [
          ...acc,
          ...segment.split('').filter((char) => char in charMappings),
        ];
      },
      [] as string[]
    );

    // If the segment is isolated, treat it as if it was an usual single term
    if (segments.length === 1) {
      let entries = getDictEntries(segments[0]);
      entries && setDefinitions(entries);
    }

    // Otherwise create suggestions using the segments
    else if (segments.length > 0) {
      setSegments(segments);
    }
  };

  /**
   * Searches the input as if the search button was pressed upon pressing the
   * enter key
   * @param {React.KeyboardEvent<HTMLInputElement>} e Keyboard input event
   */
  const handleEnterKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    e.key === 'Enter' && enterSearchTerm(searchTerm);
  };

  /**
   * Upscales the image blob and converts it to base64 encoding. If the image is
   * already larger than `(maxWidth, maxHeight)`, the image is unaffected.
   * Upscaling the image will not distort the image; the image will fit within
   * `(maxWidth, maxHeight)` similar to "object-fit: contain", leaving empty
   * space if necessary
   *
   * @param blob Image blob to resize
   * @param maxWidth The width of container the image will be resized to fit
   * @param maxHeight The height of container the image will be resized to fit
   * @returns Base64 encoding of the resized image
   */
  const upscaleImage = async (
    blob: Blob,
    minWidth = 800,
    minHeight = 800
  ): Promise<string> => {
    // Initializes fileReader, image, and canvas
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const fileReader = new FileReader();
      fileReader.onload = () => resolve(fileReader.result as string);
      fileReader.onerror = () => reject(fileReader.error);
      fileReader.readAsDataURL(blob);
    });

    const image = new Image();
    image.src = dataUrl;

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Failed to load image.'));
    });

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Unable to create canvas context.');
    }

    // Ratio to increase the width / height to fit the canvas without warping
    // Images too large will not be scaled down
    const scale = Math.min(minWidth / image.width, minHeight / image.height, 1);

    // Canvas width / height
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));

    canvas.width = width;
    canvas.height = height;
    context.drawImage(image, 0, 0, width, height);

    return canvas.toDataURL('image/png');
  };

  /**
   * Handles pasting from the clipboard. If text is found, it is used as the
   * search term. If an image is found, it is processed using Tesseract to
   * extract text before being used as the search term.
   */
  const handleClipboardPaste = async () => {
    const clipboard = (await navigator.clipboard.read())[0];
    // Retrieve image from clipboard
    if (clipboard.types.includes('image/png')) {
      const image64 = (await clipboard
        .getType('image/png')
        .then(upscaleImage)) as string;

      // Recognize text from image using Tesseract OCR and search for it
      worker?.recognize(image64).then(({ data: { text } }) => {
        text && setSearchTerm(text.replaceAll(/\s/g, ''));
        setWorkerInProgress(false);
      });
    }
    // Retrieve text from clipboard
    else if (clipboard.types.includes('text/plain')) {
      clipboard
        .getType('text/plain')
        .then((textBlob) => textBlob.text())
        .then((text) => text && setSearchTerm(searchTerm + text));
    }
  };

  return (
    <div
      className="m-auto min-w-xs max-w-3xl min-h-screen px-4 md:px-8
        flex flex-col text-zinc-100 animate-appear"
    >
      <h1
        className="sticky top-0 py-4
          bg-linear-to-b from-30% from-neutral-900 to-transparent 
          backdrop-blur-xs"
      >
        Chinese English Dictionary
      </h1>

      {/* Instructions; disappears upon searching */}
      {definitions.length === 0 && <Instructions />}
      {/* <HandwritingCanvas /> */}
      {/* Search History and Definitions */}
      {definitions.length > 0 && <DefinitionDeck definitions={definitions} />}

      {/* Input Bar */}
      <div
        className={cn(
          'py-4 bg-linear-to-t from-30% from-neutral-900 to-transparent',
          definitions.length > 0 && 'sticky bottom-0'
        )}
      >
        {/* Segment Suggestions */}
        {segments.length > 0 && (
          <SegmentSuggestions
            className="max-xs:-mx-4 max-xs:px-4 pb-2"
            segments={segments}
            enterSearchTerm={enterSearchTerm}
          />
        )}

        <div className="flex flex-wrap gap-2 body-text">
          {/* Search Input */}
          <form
            id="search-input"
            className="grow max-xs:w-full flex
              bg-zinc-950/50 rounded-lg xs:rounded-r-none backdrop-blur-xs"
            onSubmit={(e) => e.preventDefault()}
          >
            {/* Search Input Field */}
            <input
              autoFocus
              id="character-input"
              className="button w-full xs:rounded-r-none text-ellipsis cursor-text
                placeholder:text-zinc-300 placeholder:italic"
              type="text"
              value={searchTerm}
              placeholder="Enter a Chinese character or phrase"
              autoComplete="off"
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => handleEnterKey(e)}
              onPaste={() => {
                setWorkerInProgress(true);
                handleClipboardPaste();
              }}
            />
          </form>

          {/* Other input options group */}
          <div
            className="xs:-ml-2 flex bg-zinc-950/50 
              rounded-lg xs:rounded-l-none backdrop-blur-xs "
          >
            {/* Clipboard Paste Button */}
            <button
              className="button
                enabled:cursor-pointer transition-colors duration-300
                disabled:cursor-progress disabled:text-zinc-400
                hover:bg-rose-600 active:bg-rose-600"
              type="button"
              data-interestfor="clipboard-tooltip"
              disabled={worker === null || workerInProgress}
              onClick={() => {
                setWorkerInProgress(true);
                handleClipboardPaste().then(() => setWorkerInProgress(false));
              }}
            >
              {workerInProgress ? spinnerIcon : clipboardIcon}
            </button>
            {/* Handwrite Button */}
            <button
              className="button
                enabled:cursor-pointer transition-colors duration-300
                disabled:cursor-progress disabled:text-zinc-400
                hover:bg-rose-600 active:bg-rose-600"
              type="button"
              data-interestfor="clipboard-tooltip"
            >
              {handwriteIcon}
            </button>
          </div>

          {/* Search Button */}
          <button
            className="button max-xs:grow flex gap-2 cursor-pointer 
              transition-colors bg-rose-600 
              duration-300 hover:bg-rose-500 active:bg-rose-600"
            onClick={() => enterSearchTerm(searchTerm)}
          >
            {searchIcon}
            Search
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;
