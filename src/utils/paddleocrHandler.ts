import { PaddleImageInput } from '@utils/types';

import { type OrtModule } from 'paddleocr';
import * as ort from 'onnxruntime-web/wasm';

// Model assets are copied from the npm model package at build time, so OCR does
// not need to fetch them from the internet.
const paddleOcrModelUrl = `${import.meta.env.BASE_URL}models/`;
const ppOcrV5ClassCount = 18385;

/**
 * PP-OCRv5 mobile stores its CTC blank at class 1, while the PaddleOCR runtime
 * expects the blank at class 0. Recognition output is laid out as
 * [batch, timestep, class], so swap channels 0 and 1 at every timestep to align
 * the model output with the runtime's decoder. This is a fixed channel remap,
 * not a sort; all other class scores and their order remain unchanged.
 * The App initialization effect also swaps dictionary entries 0 and 1
 * (ideographic space and blank); swapping the output channels keeps each score
 * aligned with its dictionary entry under the runtime's blank-at-zero
 * convention.
 */
const normalizePaddleV5Output = (output: ort.Tensor): ort.Tensor => {
  const [batchSize, sequenceLength, classCount] = output.dims;

  // Only remaps the PP-OCRv5 mobile output shape
  if (
    batchSize !== 1 ||
    sequenceLength === undefined ||
    classCount !== ppOcrV5ClassCount
  )
    return output;

  // The channel values are probabilities/scores stored as 32-bit floats.
  if (!(output.data instanceof Float32Array))
    throw new Error('PP-OCRv5 expected float32 recognition output.');

  // Avoid mutating the tensor returned by ONNX Runtime.
  const data = output.data.slice();
  for (let timestep = 0; timestep < sequenceLength; timestep += 1) {
    // Each timestep contains classCount consecutive scores; channels 0 and 1
    // are therefore at offset and offset + 1 in the flattened tensor data.
    const offset = timestep * classCount;
    const firstClass = data[offset];
    const secondClass = data[offset + 1];

    // A missing value means the tensor data does not match its declared shape.
    if (firstClass === undefined || secondClass === undefined)
      throw new Error('PP-OCRv5 returned an incomplete recognition output.');

    // Swaps the blank and first character channels for this timestep only.
    data[offset] = secondClass;
    data[offset + 1] = firstClass;
  }

  // Preserve the original tensor dimensions while wrapping the remapped copy.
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
              normalizePaddleV5Output(output),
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

    // Draws image on canvas and extracts
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Unable to create canvas context.');

    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);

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
