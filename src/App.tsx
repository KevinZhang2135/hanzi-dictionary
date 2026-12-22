/* React and components */
import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  autoUpdate,
  FloatingPortal,
  flip,
  offset,
  shift,
  useClick,
  useFloating,
  useInteractions,
} from '@floating-ui/react';

import DefinitionDeck from '@components/DefinitionDeck';
import SegmentSuggestions from '@components/SegmentSuggestions';

import Instructions from '@components/Instructions';
import HandwritingCanvas from '@components/HandwritingCanvas';

/* Icons */
import {
  ClipboardIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
} from '@heroicons/react/24/outline';
import Spinner from '@components/Spinner';

const clipboardIcon = <ClipboardIcon className="size-6 stroke-2" />;
const handwriteIcon = <PencilSquareIcon className="size-6 stroke-2" />;
const searchIcon = <MagnifyingGlassIcon className="size-6 stroke-2" />;
const spinnerIcon = <Spinner className="size-6 stroke-2" />;

/* Misc utility */
import {
  HandwritingCanvasHandle,
  PaddleImageInput,
  TermDefinition,
} from '@utils/types';
import { cn, cedictCharToIndex, getDictEntries } from '@utils/utils.ts';

import { PaddleOcrService, parseRecognitionDictionary } from 'paddleocr';
import * as ort from 'onnxruntime-web/wasm';

import {
  imageToPaddleInput,
  loadPaddleOcr,
  paddleOcrOrt,
  ppOcrV5ClassCount,
} from '@utils/paddleocrHandler';

/* Chinese segmenter */
const segmenterZh = new Intl.Segmenter('zh', { granularity: 'word' });

const App = (): ReactNode => {
  // The text within the main search bar
  const [searchTerm, setSearchTerm] = useState<string>('');

  // The sequence of words within `searchTerm`
  const [segments, setSegments] = useState<string[]>([]);

  // The set of definitions associated with `searchTerm`
  const [definitions, setDefinitions] = useState<TermDefinition[]>([]);

  // Handwriting canvas toggle
  const [isHandwritingOpen, setIsHandwritingOpen] = useState(false);
  const offsetHandwriting = window.matchMedia('(width >= 30rem)').matches 
    || definitions.length === 0

  const {
    refs: handwritingRefs,
    floatingStyles,
    context,
  } = useFloating({
    open: isHandwritingOpen,
    onOpenChange: setIsHandwritingOpen,
    middleware: [
      offset(offsetHandwriting ? 8 : 60),
      flip(),
      shift({ padding: 16 }),
    ],
    whileElementsMounted: autoUpdate,
    strategy: 'fixed',
  });

  const click = useClick(context);
  const { getReferenceProps, getFloatingProps } = useInteractions([click]);

  

  // PaddleOCR service owns the loaded ONNX sessions until it is destroyed.
  const [ocrInProgress, setOcrInProgress] = useState<boolean>(true);
  const [ocrService, setOcrService] = useState<PaddleOcrService | null>(null);

  // Initializes Paddle
  useEffect(() => {
    let isMounted = true;
    let service: PaddleOcrService | null = null;

    (async () => {
      try {
        // Keeps the runtime and model files outside the JavaScript bundle
        ort.env.wasm.wasmPaths = `${import.meta.env.BASE_URL}wasm/`;
        ort.env.wasm.numThreads = 1;

        // Fetches all Paddle models and class dictionary
        const [detectionModel, recognitionModel, dictionaryText] =
          await loadPaddleOcr();

        const dictionary = parseRecognitionDictionary(dictionaryText);
        if (
          dictionary.length !== ppOcrV5ClassCount ||
          dictionary[0] !== '\u3000' ||
          dictionary[1] !== ''
        ) {
          throw new Error('The bundled PP-OCRv5 dictionary is not compatible.');
        }

        // The dictionary for PP-OCRv5 mobile dictionary and PaddleOCR runtime
        // have swapped character entries for classes 0 and 1.
        // Swaps the dictionary entries to match the runtime classes
        dictionary[0] = '';
        dictionary[1] = '\u3000'; // Full-width space

        service = await PaddleOcrService.createInstance({
          ort: paddleOcrOrt,
          modelPreset: 'PP-OCRv5_mobile',
          detection: { modelBuffer: detectionModel },
          recognition: {
            modelBuffer: recognitionModel,
            charactersDictionary: dictionary,
          },
        });

        if (isMounted) setOcrService(service);
        else await service.destroy();
      } catch (error) {
        if (isMounted) console.error('Failed to initialize PaddleOCR.', error);
      } finally {
        if (isMounted) setOcrInProgress(false);
      }
    })();

    return () => {
      // Cleans up all resources used by Paddle
      isMounted = false;
      service
        ?.destroy()
        .catch((error) =>
          console.error('Failed to release PaddleOCR resources.', error)
        );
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
    setIsHandwritingOpen(false);

    // Attempts to directly search the term; some slang terms may not be
    // recognized by the segmenter
    if (term in cedictCharToIndex) {
      setDefinitions(getDictEntries(term));
      return;
    }

    // Otherwise, attempts to segment the term into smaller sub-terms.
    // If the term is not in the dictionary, split it into its constituent
    // characters that are in the dictionary
    const segments = Array.from(segmenterZh.segment(term)).reduce(
      (acc, { segment }) => {
        // The segment is in the dictionary; keep as is
        if (segment in cedictCharToIndex) return [...acc, segment];

        // The segment does not exist; split into individual characters that do exist
        return [
          ...acc,
          ...segment.split('').filter((char) => char in cedictCharToIndex),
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
   * Uses PaddleOcr to extract text from an image and appends it to the
   * searchbar input
   * @param imageInput The image to run OCR on
   */
  const recognizeImage = async (imageInput: PaddleImageInput) => {
    if (!ocrService) throw new Error('PaddleOCR is not ready yet.');

    const recognition = await ocrService.recognize(imageInput);
    const text = ocrService
      .processRecognition(recognition)
      .text.replaceAll(/\u3000/g, '');

    if (text) setSearchTerm((currSearchTerm) => currSearchTerm + text);
  };

  /**
   * Handles pasting from the clipboard. If text is found, it is used as the
   * search term. If an image is found, PaddleOCR extracts the text before it is
   * used as the search term.
   */
  const handleClipboardPaste = async () => {
    setOcrInProgress(true);

    try {
      const [clipboard] = await navigator.clipboard.read();
      if (!clipboard) return; // The clipboard is empty; ignore

      // Prefer image OCR when the clipboard contains both an image and text.
      const imageType = clipboard.types.find((type) =>
        type.startsWith('image/')
      );

      // Retrieves image from clipboard
      if (imageType) {
        if (!ocrService) throw new Error('PaddleOCR is not ready yet.');

        // Recognize text from image using Paddle OCR
        const imageBlob = await clipboard.getType(imageType);
        const imageInput = await imageToPaddleInput(imageBlob);

        recognizeImage(imageInput);
      }

      // Retrieves text from clipboard if it is just copied text
      else if (clipboard.types.includes('text/plain')) {
        const text = await clipboard
          .getType('text/plain')
          .then((blob) => blob.text());
        if (text) setSearchTerm((currSearchTerm) => currSearchTerm + text);
      }
    } catch (error) {
      console.error('Failed to read or process clipboard contents.', error);
    } finally {
      setOcrInProgress(false);
    }
  };

  const handwritingCanvasRef = useRef<HandwritingCanvasHandle>(null);

  /**
   * Extracts character from canvas drawing using PaddleOCR
   */
  const handleDrawingRecognize = async () => {
    if (!handwritingCanvasRef) return;
    if (!ocrService) throw new Error('PaddleOCR is not ready yet.');

    const imageInput = handwritingCanvasRef.current?.getPaddleInput();
    if (!imageInput) return;

    recognizeImage(imageInput);
  };

  return (
    <div
      className="m-auto min-w-xs max-w-3xl min-h-screen px-4 md:px-8
        flex flex-col animate-appear"
    >
      <h1
        className="sticky top-0 py-4
          bg-linear-to-b from-40% from-theme-900 to-transparent 
          backdrop-blur-xs"
      >
        Chinese English Dictionary
      </h1>

      {/* Instructions; disappears upon searching */}
      {definitions.length === 0 && <Instructions />}
      {/* Search History and Definitions */}
      {definitions.length > 0 && <DefinitionDeck definitions={definitions} />}

      {/* Input Bar */}
      <div
        className={cn(
          'py-4 bg-linear-to-t from-40% from-theme-900 to-transparent',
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

        <div className="flex flex-wrap gap-2">
          {/* Search Input */}
          <form
            id="search-input"
            className="grow max-xs:w-full flex
              bg-theme-950/50 rounded-lg xs:rounded-r-none backdrop-blur-xs"
            onSubmit={(e) => e.preventDefault()}
          >
            {/* Search Input Field */}
            <input
              autoFocus
              id="character-input"
              className="button w-full xs:rounded-r-none text-ellipsis cursor-text
                placeholder:text-theme-400 placeholder:italic"
              type="text"
              value={searchTerm}
              placeholder="Enter a Chinese character or phrase"
              autoComplete="off"
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => handleEnterKey(e)}
              onPaste={(e) => {
                e.preventDefault();
                handleClipboardPaste();
              }}
            />
          </form>

          {/* Other input options group */}
          <div
            className="xs:-ml-2 flex bg-theme-950/50
              rounded-lg xs:rounded-l-none backdrop-blur-xs "
          >
            {/* Clipboard Paste Button */}
            <button
              className="button
                enabled:cursor-pointer transition-colors duration-300
                disabled:cursor-progress disabled:text-theme-400
                enabled:hover:bg-rose-500 enabled:active:bg-rose-600"
              type="button"
              data-interestfor="clipboard-tooltip"
              disabled={ocrService === null || ocrInProgress}
              onClick={handleClipboardPaste}
            >
              {ocrInProgress ? spinnerIcon : clipboardIcon}
            </button>
            {/* Handwrite Button */}
            <button
              className={cn(
                `button
                enabled:cursor-pointer transition-colors duration-300
                disabled:cursor-progress disabled:text-theme-400
                hover:bg-rose-500 active:bg-rose-600`,
                isHandwritingOpen && 'bg-rose-600'
              )}
              type="button"
              data-interestfor="clipboard-tooltip"
              ref={handwritingRefs.setReference}
              {...getReferenceProps()}
            >
              {handwriteIcon}
            </button>
            {isHandwritingOpen && (
              <FloatingPortal>
                <div
                  ref={handwritingRefs.setFloating}
                  style={floatingStyles}
                  {...getFloatingProps()}
                >
                  <HandwritingCanvas
                    ref={handwritingCanvasRef}
                    handleRecognize={handleDrawingRecognize}
                  />
                </div>
              </FloatingPortal>
            )}
          </div>
          

          {/* Search Button */}
          <button
            className="button max-xs:grow flex gap-2 cursor-pointer 
              font-medium text-sm md:text-base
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
