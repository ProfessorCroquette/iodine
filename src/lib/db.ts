import Database from '@tauri-apps/plugin-sql';
import type { Book } from './types';

export type SearchMode = 'all' | 'title' | 'author' | 'atomic';

// Singleton connection promise
let dbPromise: Promise<Database> | null = null;

export function getDb(): Promise<Database> {
  dbPromise ??= Database.load('sqlite:books.db').then(async (db) => {
    // Base table (new installs get filePath immediately)
    await db.execute(`
      CREATE TABLE IF NOT EXISTS books (
        id       TEXT PRIMARY KEY,
        title    TEXT NOT NULL,
        author   TEXT NOT NULL,
        note     TEXT,
        year     TEXT,
        filePath TEXT
      )
    `);

    // Migration: add filePath to pre-existing DBs
    const cols = await db.select<{ name: string }[]>(
      `PRAGMA table_info(books)`
    );
    if (!cols.some((c) => c.name === 'filePath')) {
      await db.execute(`ALTER TABLE books ADD COLUMN filePath TEXT`);
    }

    return db;
  });
  return dbPromise;
}

// --- CRUD ---

export async function addBook(book: Book): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO books (id, title, author, note, year, filePath)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [book.id, book.title, book.author, book.note, book.year, book.filePath]
  );
}

export async function getBookById(id: string): Promise<Book | null> {
  const db = await getDb();
  const rows = await db.select<Book[]>(
    `SELECT id, title, author, note, year, filePath
     FROM books WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function getAllBooks(): Promise<Book[]> {
  const db = await getDb();
  return await db.select<Book[]>(
    `SELECT id, title, author, note, year, filePath
     FROM books
     ORDER BY title COLLATE NOCASE`
  );
}

export async function updateBook(book: Book): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE books
     SET title = $2, author = $3, note = $4, year = $5, filePath = $6
     WHERE id = $1`,
    [book.id, book.title, book.author, book.note, book.year, book.filePath]
  );
}

export async function deleteBook(id: string): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM books WHERE id = $1`, [id]);
}

// --- Search ---

/** Escapes SQL LIKE wildcards (% and _) so literal characters search safely */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/** Search by Title (partial, case-insensitive) */
export async function searchByTitle(query: string): Promise<Book[]> {
  const db = await getDb();
  const term = `%${escapeLike(query.trim())}%`;
  return await db.select<Book[]>(
    `SELECT id, title, author, note, year, filePath
     FROM books
     WHERE title LIKE $1 ESCAPE '\\'
     ORDER BY title COLLATE NOCASE`,
    [term]
  );
}

/** Search by Author (partial, case-insensitive) */
export async function searchByAuthor(query: string): Promise<Book[]> {
  const db = await getDb();
  const term = `%${escapeLike(query.trim())}%`;
  return await db.select<Book[]>(
    `SELECT id, title, author, note, year, filePath
     FROM books
     WHERE author LIKE $1 ESCAPE '\\'
     ORDER BY title COLLATE NOCASE`,
    [term]
  );
}

/** Unified Search across Title, Author, and Note (partial, case-insensitive) */
export async function searchAllFields(query: string): Promise<Book[]> {
  const db = await getDb();
  const term = `%${escapeLike(query.trim())}%`;
  return await db.select<Book[]>(
    `SELECT id, title, author, note, year, filePath
     FROM books
     WHERE title  LIKE $1 ESCAPE '\\'
        OR author LIKE $1 ESCAPE '\\'
        OR COALESCE(note, '') LIKE $1 ESCAPE '\\'
     ORDER BY title COLLATE NOCASE`,
    [term]
  );
}

/** Atomic Search: Exact match on ID, Title, or Author */
export async function searchAtomic(value: string): Promise<Book[]> {
  const db = await getDb();
  const clean = value.trim();
  return await db.select<Book[]>(
    `SELECT id, title, author, note, year, filePath
     FROM books
     WHERE id = $1
        OR title  = $1 COLLATE NOCASE
        OR author = $1 COLLATE NOCASE
     ORDER BY title COLLATE NOCASE`,
    [clean]
  );
}

/** Single convenience dispatcher for UI search bars */
export async function searchBooks(
  query: string,
  mode: SearchMode = 'all'
): Promise<Book[]> {
  if (!query.trim()) return getAllBooks();

  switch (mode) {
    case 'title':
      return searchByTitle(query);
    case 'author':
      return searchByAuthor(query);
    case 'atomic':
      return searchAtomic(query);
    case 'all':
    default:
      return searchAllFields(query);
  }
}