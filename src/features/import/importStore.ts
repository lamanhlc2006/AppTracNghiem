import { create } from 'zustand';
import type { DocLine, ParseOptions, ParseResult } from '../../import/types';

export interface ImportSessionState {
  file: File | null;
  sourceType: 'docx' | 'pdf';
  lines: DocLine[];
  result: ParseResult | null;
  options: ParseOptions;
  setImported: (payload: {
    file: File;
    sourceType: 'docx' | 'pdf';
    lines: DocLine[];
    result: ParseResult;
    options: ParseOptions;
  }) => void;
  setOptions: (options: ParseOptions) => void;
  setResult: (result: ParseResult) => void;
  reset: () => void;
}

export const DEFAULT_IMPORT_OPTIONS: ParseOptions = {
  useFormatting: true,
  allowNumberedQuestions: 'auto',
};

export const useImportStore = create<ImportSessionState>((set) => ({
  file: null,
  sourceType: 'docx',
  lines: [],
  result: null,
  options: DEFAULT_IMPORT_OPTIONS,
  setImported: (payload) =>
    set({
      file: payload.file,
      sourceType: payload.sourceType,
      lines: payload.lines,
      result: payload.result,
      options: payload.options,
    }),
  setOptions: (options) => set({ options }),
  setResult: (result) => set({ result }),
  reset: () =>
    set({
      file: null,
      sourceType: 'docx',
      lines: [],
      result: null,
      options: DEFAULT_IMPORT_OPTIONS,
    }),
}));
