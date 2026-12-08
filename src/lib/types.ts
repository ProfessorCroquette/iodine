// src/lib/types.ts
export interface Book {
  id: string;
  title: string;
  author: string;
  note: string | null;
  year: string | null;
  filePath: string | null;
  bookmarked: number;
  shelves?: Shelf[]; // Optional, populated when fetched
}

export interface Shelf {
  id: string;
  name: string;
}