import { PaddleImageInput } from '@utils/types';

import { getModelPreset, type OrtModule } from 'paddleocr';
import * as ort from 'onnxruntime-web/wasm';

// Model assets are copied from the npm model package at build time, so OCR does
// not need to fetch them from the internet.
const paddleOcrModelUrl = `${import.meta.env.BASE_URL}models/`;
const ppOcrV5ClassCount =
  getModelPreset('PP-OCRv5_mobile').dictionary.recognitionOutputClasses;

/**
 * Corrects for class mismatches between the PP-OCRv5 mobile dictionary and
 * PaddleOCR runtime.
 *
 * PP-OCRv5 mobile dictionary stores the fullwidth space as class 0 and its
 * connectionist temporal classification (CTC) blank as class 1. Conversely, the
 * PaddleOCR runtime treats the blank as class 0 and fullwidth space as class 1.
 *
 * The imported dictionary is mismatched and thus swapped. However, after
 * passing through the dictionary, the swap must be undone again for each vector
 * in the output so that the decoder can parse it.
 *
 * @params output The output vector from Paddle runtime with the mismatch
 * @returns A corrected vector
 */
const shiftPaddleV5Output = (output: ort.Tensor): ort.Tensor => {
  const [batchSize, sequenceLength, classCount] = output.dims;
  if (
    batchSize !== 1 ||
    sequenceLength === undefined ||
    classCount !== ppOcrV5ClassCount
  )
    return output;

  // The channel values are probabilities/scores stored as 32-bit floats.
  if (!(output.data instanceof Float32Array))
    throw new Error('PP-OCRv5 expected float32 recognition output.');

  const data = output.data.slice();
  // `output.data` is a flattened matrix of output vectors

  // Accounts for the blank/full-width character mismatch for each vector
  for (let i = 0; i < sequenceLength; i += 1) {
    // Position of each vector in the flattened matrix
    const offset = i * classCount;

    // Has to swaps classes again to undo the mismatched dictionary
    [data[offset], data[offset + 1]] = [data[offset + 1], data[offset]];
  }

  return new ort.Tensor('float32', data, output.dims);
};

/*
 * PaddleOCR's runtime types expose only the ArrayBuffer overload used here.
 * Wrapping the ONNX Runtime method narrows its overloaded browser API safely.
 */
const paddleOcrOrt: OrtModule = {
  Tensor: ort.Tensor,
  InferenceSession: {
    create: async (modelBuffer) => {
      const session = await ort.InferenceSession.create(modelBuffer);

      return {
        inputNames: session.inputNames,
        inputMetadata: session.inputMetadata?.map((metadata) => ({
          shape: 'shape' in metadata ? metadata.shape : undefined,
        })),
        outputNames: session.outputNames,
        run: async (feeds) => {
          const inputTensors: Record<string, ort.Tensor> = {};
          for (const [name, tensor] of Object.entries(feeds)) {
            if (!(tensor.data instanceof Float32Array))
              throw new Error('PaddleOCR expected float32 input tensors.');

            inputTensors[name] = new ort.Tensor(
              'float32',
              tensor.data,
              tensor.dims
            );
          }

          const outputs = await session.run(inputTensors);
          return Object.fromEntries(
            Object.entries(outputs).map(([name, output]) => [
              name,
              shiftPaddleV5Output(output),
            ])
          );
        },
        release: () => session.release(),
      };
    },
  },
};

/**
 * Upscales an image blob and converts it into the RGB pixel input used by
 * PaddleOCR.
 *
 * Upscaling the image will not distort the it; the image will fit within
 * `(maxWidth, maxHeight)` similar to "object-fit: contain", leaving empty space
 * if necessary. If the image is already larger than `(maxWidth, maxHeight)`,
 * the image is not upscaled.
 *
 * @param blob Image blob to upscale and convert
 * @param minWidth The width of the container the image will be resized to fit
 * @param minHeight The height of the container the image will be resized to fit
 * @returns A {width, height, data} object used by Paddle
 */
const imageToPaddleInput = async (
  blob: Blob,
  minWidth = 800,
  minHeight = 800
): Promise<PaddleImageInput> => {
  const image = await createImageBitmap(blob);

  try {
    // Ratio to increase the width/height to fit the canvas without warping
    // Images too large will not be scaled down
    const scale = Math.min(minWidth / image.width, minHeight / image.height, 1);

    // Resized canvas width/height
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement('canvas');

    canvas.width = width;
    canvas.height = height;

    // Draws image on canvas and extracts rgba data
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Unable to create canvas context.');

    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    // `pixels.data` is a flattened matrix of rgba tuples

    return {
      width,
      height,
      data: Uint8Array.from(pixels.data),
    };
  } finally {
    image.close();
  }
};

/**
 * Fetches all Paddle models and assets for convenience.
 *
 * @returns A 3-tuple containing the detection model, the recognition model, and
 * the dictionary
 */
const loadPaddleOcr = async (): Promise<[ArrayBuffer, ArrayBuffer, string]> => {
  return Promise.all([
    fetch(`${paddleOcrModelUrl}detection/PP-OCRv5_mobile_det_infer.ort`).then(
      (res) => res.arrayBuffer()
    ),
    fetch(
      `${paddleOcrModelUrl}recognition/PP-OCRv5_mobile_rec_infer.onnx`
    ).then((res) => res.arrayBuffer()),
    fetch(`${paddleOcrModelUrl}recognition/ppocrv5_dict.txt`).then((res) =>
      res.text()
    ),
  ]);
};

export {
  paddleOcrModelUrl,
  ppOcrV5ClassCount,
  paddleOcrOrt,
  imageToPaddleInput,
  loadPaddleOcr,
};
