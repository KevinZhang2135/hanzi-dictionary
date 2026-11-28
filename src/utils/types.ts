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

export { type TermDefinition, type PaddleImageInput };
