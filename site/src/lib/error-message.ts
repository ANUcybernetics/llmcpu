/** What went wrong, in words to show the reader. */
export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
