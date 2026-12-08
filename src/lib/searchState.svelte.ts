// src/lib/searchState.svelte.ts
import type { Book } from './types';

export const searchState = $state({
  results: null as Book[] | null,
  // We use this flag to tell the SearchBar to focus its input (for Ctrl+K)
  focusRequested: false, 
});