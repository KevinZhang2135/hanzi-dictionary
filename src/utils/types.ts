interface TermDefinition {
  traditional: string;
  simplified: string;
  pinyin: string;
  glossary: string[];
}

interface PaddleImageInput {
  width: number;
  height: number;
  data: Uint8Array;
}

interface HandwritingCanvasHandle {
  getPaddleInput: () => PaddleImageInput | null;
}

export {
  type TermDefinition,
  type PaddleImageInput,
  type HandwritingCanvasHandle,
};
