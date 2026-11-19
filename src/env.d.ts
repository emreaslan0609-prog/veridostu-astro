import '../.astro/types.d.ts';

declare global {
  interface Window {
    AigoPreview?: {
      path?: string;
      state?: unknown;
      push(state: unknown, path: string): void;
      replace(state: unknown, path: string): void;
      go(delta: number): void;
      navigate(path: string): void;
      readPage(path: string): string;
      registerBase(id: string, path: string): void;
    };
  }
}
