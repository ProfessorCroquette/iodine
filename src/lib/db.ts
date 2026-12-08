import Database from '@tauri-apps/plugin-sql';
import type { Book, Shelf } from './types';

export type SearchMode = 'all' | 'title' | 'author' | 'atomic';

// Added 'bookmarked' to the columns list
const COLUMNS = 'id, title, author, note, year, filePath, bookmarked';

let dbPromise: Promise<Database> | null = null;

export function getDb(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await Database.load('sqlite:books.db');

      // 1. Base Books table
      await db.execute(`
        CREATE TABLE IF NOT EXISTS books (
          id         TEXT PRIMARY KEY,
          title      TEXT NOT NULL,
          author     TEXT NOT NULL,
          note       TEXT,
          year       TEXT,
          filePath   TEXT,
          bookmarked INTEGER DEFAULT 0
        )
      `);

      // 2. Shelves table
      await db.execute(`
        CREATE TABLE IF NOT EXISTS shelves (
          id   TEXT PRIMARY KEY,
          name TEXT NOT NULL UNIQUE
        )
      `);

      // 3. Book-Shelves junction table (Many-to-Many)
      await db.execute(`
        CREATE TABLE IF NOT EXISTS book_shelves (
          book_id  TEXT NOT NULL,
          shelf_id TEXT NOT NULL,
          PRIMARY KEY (book_id, shelf_id),
          FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
          FOREIGN KEY (shelf_id) REFERENCES shelves(id) ON DELETE CASCADE
        )
      `);

      // --- Migrations for existing databases ---
      const cols = await db.select<{ name: string }[]>(`PRAGMA table_info(books)`);
      
      if (!cols.some((c) => c.name === 'filePath')) {
        await db.execute(`ALTER TABLE books ADD COLUMN filePath TEXT`);
      }
      if (!cols.some((c) => c.name === 'bookmarked')) {
        await db.execute(`ALTER TABLE books ADD COLUMN bookmarked INTEGER DEFAULT 0`);
      }

      return db;
    })().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

// --- Helpers ---

function bookParams(book: Book) {
  return [
    book.id,
    book.title,
    book.author,
    book.note ?? null,
    book.year ?? null,
    book.filePath ?? null,
    book.bookmarked ?? 0,
  ];
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function likeTerm(query: string): string {
  return `%${escapeLike(query.trim())}%`;
}

/** Helper to attach shelves to an array of books */
async function attachShelves(books: Book[]): Promise<Book[]> {
  if (books.length === 0) return books;
  const db = await getDb();
  
  const junctions = await db.select<{ book_id: string; shelf_id: string }[]>('SELECT * FROM book_shelves');
  const allShelves = await db.select<Shelf[]>('SELECT * FROM shelves');

  return books.map(book => ({
    ...book,
    shelves: allShelves.filter(s => 
      junctions.some(j => j.book_id === book.id && j.shelf_id === s.id)
    )
  }));
}

// --- CRUD ---

export async function addBook(book: Book): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO books (${COLUMNS})
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    bookParams(book)
  );
}

export async function getBookById(id: string): Promise<Book | null> {
  const db = await getDb();
  const rows = await db.select<Book[]>(
    `SELECT ${COLUMNS} FROM books WHERE id = $1`,
    [id]
  );
  if (!rows[0]) return null;
  const withShelves = await attachShelves(rows);
  return withShelves[0];
}

export async function getAllBooks(): Promise<Book[]> {
  const db = await getDb();
  const books = await db.select<Book[]>(
    `SELECT ${COLUMNS}
     FROM books
     ORDER BY title COLLATE NOCASE`
  );
  return await attachShelves(books);
}

export async function updateBook(book: Book): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE books
     SET title = $2, author = $3, note = $4, year = $5, filePath = $6, bookmarked = $7
     WHERE id = $1`,
    bookParams(book)
  );
}

export async function deleteBook(id: string): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM books WHERE id = $1`, [id]);
}

// --- Bookmark Operation ---

export async function toggleBookmark(id: string, currentStatus: number): Promise<void> {
  const db = await getDb();
  const newStatus = currentStatus === 1 ? 0 : 1;
  await db.execute(
    `UPDATE books SET bookmarked = $1 WHERE id = $2`,
    [newStatus, id]
  );
}

// --- Shelf Operations ---

export async function getAllShelves(): Promise<Shelf[]> {
  const db = await getDb();
  return await db.select<Shelf[]>('SELECT * FROM shelves ORDER BY name COLLATE NOCASE');
}

export async function createShelf(name: string): Promise<Shelf> {
  const db = await getDb();
  const shelf = { id: crypto.randomUUID(), name: name.trim() };
  await db.execute('INSERT INTO shelves (id, name) VALUES ($1, $2)', [shelf.id, shelf.name]);
  return shelf;
}

export async function addBookToShelf(bookId: string, shelfId: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    'INSERT OR IGNORE INTO book_shelves (book_id, shelf_id) VALUES ($1, $2)',
    [bookId, shelfId]
  );
}

export async function removeBookFromShelf(bookId: string, shelfId: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    'DELETE FROM book_shelves WHERE book_id = $1 AND shelf_id = $2',
    [bookId, shelfId]
  );
}

// --- Search ---

/** Search by Title (partial; case-insensitive for ASCII) */
export async function searchByTitle(query: string): Promise<Book[]> {
  const db = await getDb();
  const books = await db.select<Book[]>(
    `SELECT ${COLUMNS}
     FROM books
     WHERE title LIKE $1 ESCAPE '\\'
     ORDER BY title COLLATE NOCASE`,
    [likeTerm(query)]
  );
  return await attachShelves(books);
}

/** Search by Author (partial; case-insensitive for ASCII) */
export async function searchByAuthor(query: string): Promise<Book[]> {
  const db = await getDb();
  const books = await db.select<Book[]>(
    `SELECT ${COLUMNS}
     FROM books
     WHERE author LIKE $1 ESCAPE '\\'
     ORDER BY title COLLATE NOCASE`,
    [likeTerm(query)]
  );
  return await attachShelves(books);
}

/** Unified Search across Title, Author, and Note */
export async function searchAllFields(query: string): Promise<Book[]> {
  const db = await getDb();
  const books = await db.select<Book[]>(
    `SELECT ${COLUMNS}
     FROM books
     WHERE title LIKE $1 ESCAPE '\\'
        OR author LIKE $1 ESCAPE '\\'
        OR COALESCE(note, '') LIKE $1 ESCAPE '\\'
     ORDER BY title COLLATE NOCASE`,
    [likeTerm(query)]
  );
  return await attachShelves(books);
}

/** Atomic Search: Exact match on ID, Title, or Author */
export async function searchAtomic(value: string): Promise<Book[]> {
  const db = await getDb();
  const books = await db.select<Book[]>(
    `SELECT ${COLUMNS}
     FROM books
     WHERE id = $1
        OR title  = $1 COLLATE NOCASE
        OR author = $1 COLLATE NOCASE
     ORDER BY title COLLATE NOCASE`,
    [value.trim()]
  );
  return await attachShelves(books);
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

export async function deleteShelf(shelfId: string): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM shelves WHERE id = $1', [shelfId]);
  // The book_shelves junction table will automatically remove entries due to ON DELETE CASCADE
}



export async function exportLibrary() {
  const db = await getDb();
  const books = await db.select<Book[]>('SELECT * FROM books');
  const shelves = await db.select<Shelf[]>('SELECT * FROM shelves');
  const junctions = await db.select<{ book_id: string; shelf_id: string }[]>('SELECT * FROM book_shelves');
  
  return { books, shelves, junctions };
}

export async function importLibrary(data: { 
  books: Book[]; 
  shelves: Shelf[]; 
  junctions: { book_id: string; shelf_id: string }[] 
}): Promise<void> {
  const db = await getDb();

  // Build a single multi-statement SQL string
  let sql = 'BEGIN;\n';

  // 1. Shelves
  for (const shelf of data.shelves || []) {
    // Escape single quotes to prevent SQL injection/crashes
    const id = shelf.id.replace(/'/g, "''");
    const name = shelf.name.replace(/'/g, "''");
    sql += `INSERT OR IGNORE INTO shelves (id, name) VALUES ('${id}', '${name}');\n`;
  }

  // 2. Books
  for (const book of data.books || []) {
    const id = book.id.replace(/'/g, "''");
    const title = book.title.replace(/'/g, "''");
    const author = book.author.replace(/'/g, "''");
    const note = book.note ? `'${book.note.replace(/'/g, "''")}'` : 'NULL';
    const year = book.year ? `'${book.year.replace(/'/g, "''")}'` : 'NULL';
    const filePath = book.filePath ? `'${book.filePath.replace(/'/g, "''")}'` : 'NULL';
    const bookmarked = book.bookmarked ?? 0;

    sql += `INSERT OR REPLACE INTO books (id, title, author, note, year, filePath, bookmarked) 
            VALUES ('${id}', '${title}', '${author}', ${note}, ${year}, ${filePath}, ${bookmarked});\n`;
  }

  // 3. Junctions
  for (const j of data.junctions || []) {
    const bookId = j.book_id.replace(/'/g, "''");
    const shelfId = j.shelf_id.replace(/'/g, "''");
    sql += `INSERT OR IGNORE INTO book_shelves (book_id, shelf_id) VALUES ('${bookId}', '${shelfId}');\n`;
  }

  sql += 'COMMIT;';

  // Execute the whole thing at once
  try {
    await db.execute(sql);
  } catch (e) {
    // If it fails, try to rollback just in case
    await db.execute('ROLLBACK;').catch(() => {});
    throw e;
  }
}