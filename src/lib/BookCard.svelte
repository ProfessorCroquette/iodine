<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import { ask } from '@tauri-apps/plugin-dialog';
  import { 
    deleteBook, 
    toggleBookmark, 
    getAllShelves, 
    addBookToShelf, 
    removeBookFromShelf 
  } from '$lib/db';
  import type { Book, Shelf } from '$lib/types';
  import AddBook from '$lib/AddBook.svelte';
  import PdfViewer from '$lib/PdfViewer.svelte';
  import { removeStoredPdf, isStoredPath } from '$lib/pdfStore';

  let { book }: { book: Book } = $props();

  // Event dispatcher to tell the parent when something changes
  const dispatch = createEventDispatcher<{ updated: void }>();

  // Dialog & UI state
  let detailsDlg = $state<HTMLDialogElement | null>(null);
  let isOpen = $state(false);
  let editing = $state(false);
  let viewing = $state(false);
  let deleting = $state(false);
  let error = $state('');

  // Shelf state
  let allShelves = $state<Shelf[]>([]);
  let bookShelfIds = $state<string[]>([]);
  let shelvesLoaded = $state(false);

  // Native dialog sync
  $effect(() => {
    if (!detailsDlg) return;
    if (isOpen) {
      detailsDlg.showModal();
    } else {
      detailsDlg.close();
    }
  });

  function handleDialogClose() {
    isOpen = false;
    if (!editing) error = '';
  }

  function notify() {
    window.dispatchEvent(new CustomEvent('books-changed'));
  }

  async function openDetails() {
    error = '';
    shelvesLoaded = false;
    
    allShelves = await getAllShelves();
    bookShelfIds = book.shelves?.map(s => s.id) ?? [];
    
    shelvesLoaded = true;
    isOpen = true;
  }

  async function toggleShelf(shelfId: string) {
    try {
      if (bookShelfIds.includes(shelfId)) {
        await removeBookFromShelf(book.id, shelfId);
        bookShelfIds = bookShelfIds.filter(id => id !== shelfId);
      } else {
        await addBookToShelf(book.id, shelfId);
        bookShelfIds = [...bookShelfIds, shelfId];
      }
      
      dispatch('updated');
      notify();
    } catch (e) {
      console.error('Failed to toggle shelf', e);
      error = 'Failed to update shelf.';
    }
  }

  function read() {
    error = '';
    if (!book.filePath) {
      error = 'Update your book to have a PDF.';
      return;
    }
    viewing = true;
  }

  async function doDelete() {
    const ok = await ask(`Delete "${book.title}"? This can't be undone.`, {
      title: 'Delete book',
      kind: 'warning',
    });
    if (!ok) return;

    deleting = true; error = '';
    try {
      await deleteBook(book.id);
      await removeStoredPdf(book.filePath);
      isOpen = false;
      
      dispatch('updated');
      notify();
    } catch (e) {
      console.error(e);
      error = 'Delete failed.';
    } finally {
      deleting = false;
    }
  }

  function startEdit() {
    error = '';
    isOpen = false;
    editing = true;
  }

  function cancelEdit() {
    if (!editing) return;
    editing = false;
    isOpen = true;
  }

  function onUpdated() {
    editing = false;
    dispatch('updated');
  }

  async function handleToggleBookmark() {
    try {
      await toggleBookmark(book.id, book.bookmarked);
      dispatch('updated');
      notify();
    } catch (e) {
      console.error('Failed to toggle bookmark', e);
      error = 'Failed to update bookmark.';
    }
  }
</script>

{#if book}
<article class="card" class:bookmarked={book.bookmarked === 1}>
  <div class="meta">
    <h3>{book.title}</h3>
    <p>
      {book.author}{book.year ? ` · ${book.year}` : ''}
      {#if book.filePath}<span class="badge">PDF</span>{/if}
    </p>
    {#if book.note}<p class="note">{book.note}</p>{/if}
    {#if error && !isOpen}<p class="error inline">{error}</p>{/if}
  </div>
  <div class="actions">
    <button 
      class="icon-btn" 
      onclick={handleToggleBookmark} 
      title={book.bookmarked ? "Remove bookmark" : "Add bookmark"}
    >
      {book.bookmarked ? '★' : '☆'}
    </button>
    <button onclick={openDetails}>Details</button>
    <button class="primary" onclick={read}>Read</button>
  </div>
</article>

<dialog bind:this={detailsDlg} onclose={handleDialogClose}>
  <header>
    <h2>Book details</h2>
    <button class="x" onclick={() => isOpen = false} aria-label="Close">×</button>
  </header>

  <div class="dialog-scroll">
    <dl>
      <dt>Title</dt><dd>{book.title}</dd>
      <dt>Author</dt><dd>{book.author}</dd>
      <dt>Year</dt><dd>{book.year || '—'}</dd>
      <dt>Note</dt><dd>{book.note || '—'}</dd>
      <dt>File</dt><dd class="mono">{book.filePath ? (isStoredPath(book.filePath) ? 'Saved in app' : book.filePath) : '—'}</dd>
    </dl>

    <div class="shelves-manager">
      <h4>Shelves</h4>
      {#if !shelvesLoaded}
        <p class="muted">Loading shelves…</p>
      {:else if allShelves.length === 0}
        <p class="muted">No shelves created yet. Create one in the sidebar.</p>
      {:else}
        <div class="shelf-list">
          {#each allShelves as shelf (shelf.id)}
            <label class="shelf-checkbox">
              <input 
                type="checkbox" 
                checked={bookShelfIds.includes(shelf.id)} 
                onchange={() => toggleShelf(shelf.id)} 
              />
              {shelf.name}
            </label>
          {/each}
        </div>
      {/if}
    </div>

    {#if error}<p class="error">{error}</p>{/if}
  </div>

  <div class="actions">
    <button class="danger" onclick={doDelete} disabled={deleting}>
      {deleting ? 'Deleting…' : 'Delete'}
    </button>
    <div class="spacer"></div>
    <button onclick={() => isOpen = false}>Close</button>
    <button class="primary" onclick={startEdit}>Update</button>
  </div>
</dialog>

{#if viewing && book.filePath}
  <PdfViewer
    path={book.filePath}
    title={book.title}
    bookId={book.id}
    onClose={() => (viewing = false)}
  />
{/if}

{#if editing}
  <AddBook book={book} onSaved={onUpdated} onClose={cancelEdit} />
{/if}
{/if}

<style>
  .card {
    display: flex; justify-content: space-between; gap: 1rem;
    padding: 0.75rem 1rem; border: 1px solid var(--border);
    border-radius: 8px; background: var(--card-bg);
    align-items: center;
  }
  
  .card.bookmarked { border-left: 4px solid #fbbf24; }
  
  .meta h3 { margin: 0; font-size: 1rem; }
  .meta p { margin: 0.15rem 0 0; font-size: 0.85rem; color: var(--muted); }
  .note { font-style: italic; }
  
  .badge {
    display: inline-block; margin-left: 0.4rem; padding: 0 0.4rem;
    font-size: 0.7rem; background: #fee2e2; color: #991b1b; border-radius: 4px;
  }

  /* Adapt the PDF badge for dark themes */
  [data-theme="nightsky"] .badge,
  [data-theme="blackblue"] .badge,
  [data-theme="mentaiko"] .badge {
    background: color-mix(in srgb, var(--danger) 20%, transparent);
    color: #fca5a5;
  }

  .card .actions { display: flex; gap: 0.5rem; align-items: center; }
  
  .icon-btn {
    background: none; border: none; font-size: 1.25rem;
    color: #fbbf24; cursor: pointer; padding: 0 0.5rem;
    transition: transform 0.1s ease;
  }
  .icon-btn:hover { transform: scale(1.1); }
  .icon-btn:active { transform: scale(1.3); }

  /* ── Modal Styles ─────────────────────────────── */
  dialog {
    padding: 0; border: 1px solid var(--border); border-radius: 12px;
    width: min(520px, 92vw); max-height: 90vh; 
    background: var(--card-bg);
    color: var(--text);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
    display: none; 
    flex-direction: column;
  }
  dialog[open] { display: flex; }
  
  :global(dialog::backdrop) { 
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(4px); /* FIXED: Premium blur effect */
  }

  header {
    display: flex; justify-content: space-between; align-items: center;
    padding: 0.75rem 1rem; border-bottom: 1px solid var(--border);
  }
  header h2 { margin: 0; font-size: 1.05rem; }
  .x { background: none; border: none; font-size: 1.4rem; cursor: pointer; color: var(--muted); }
  .x:hover { color: var(--text); }

  .dialog-scroll {
    padding: 1rem;
    overflow-y: auto;
    flex: 1;
  }

  dl {
    display: grid; grid-template-columns: 80px 1fr;
    gap: 0.4rem 0.75rem; margin: 0; padding: 0 0 1rem 0;
  }
  dt { font-weight: 600; color: var(--muted); font-size: 0.9rem; }
  dd { margin: 0; }
  .mono { font-family: ui-monospace, monospace; font-size: 0.78rem; word-break: break-all; }

  .shelves-manager {
    border-top: 1px solid var(--border);
    padding-top: 1rem;
  }
  .shelves-manager h4 {
    margin: 0 0 0.75rem 0;
    font-size: 0.85rem;
    text-transform: uppercase;
    color: var(--muted);
    letter-spacing: 0.05em;
  }
  .shelf-list {
    display: flex; flex-direction: column; gap: 0.5rem;
    max-height: 150px; overflow-y: auto;
  }
  .shelf-checkbox {
    display: flex; align-items: center; gap: 0.5rem;
    font-size: 0.95rem; cursor: pointer; color: var(--text);
  }
  .shelf-checkbox input {
    width: 16px; height: 16px; cursor: pointer; accent-color: var(--indigo);
  }
  .muted {
    color: var(--muted); font-size: 0.85rem;
    font-style: italic; margin: 0;
  }

  dialog .actions {
    display: flex; align-items: center; gap: 0.5rem;
    padding: 1rem; border-top: 1px solid var(--border);
    background: var(--bg-subtle);
    border-radius: 0 0 12px 12px;
  }

  .spacer { flex: 1; }
  
  .error { color: var(--danger); font-size: 0.85rem; margin: 0; }
  .error.inline { margin: 0.25rem 0 0; }
</style>