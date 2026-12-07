<script lang="ts">
  import { addBook, updateBook} from '$lib/db';
  import { open } from '@tauri-apps/plugin-dialog';
  import type { Book } from '$lib/types';

  let {
    book = null,
    onSaved = () => {},
    onClose = () => {},
  }: {
    book?: Book | null;
    onSaved?: () => void;
    onClose?: () => void;
  } = $props();

  let dlg = $state<HTMLDialogElement | null>(null);
  let editing = book !== null;

  let title = $state(book?.title ?? '');
  let author = $state(book?.author ?? '');
  let note = $state(book?.note ?? '');
  let year = $state(book?.year ?? '');
  let filepath = $state<string | null>(book?.filePath ?? null);
  let saving = $state(false);
  let error = $state('');

  let canSubmit = $derived(title.trim() !== '' && author.trim() !== '');

  // Open/close the native dialog when state changes
  $effect(() => {
    if (!dlg) return;
    if (editing || !book) dlg.showModal();  // open on mount
    else dlg.close();
  });

  function close() {
    dlg?.close();
  }

  // Fires for ESC, backdrop click, and close() — single source of truth
  function onDialogClose() {
    onClose();
    // Reset fresh-add state so reopening is clean
    if (!editing) {
      title = ''; author = ''; note = ''; year = ''; filepath = null;
      error = '';
    }
  }

  async function pickFile() {
    const picked = await open({
      multiple: false,
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    if (typeof picked === 'string') filepath = picked;
  }

  async function submit() {
    error = '';
    if (!canSubmit) {
      error = 'Title and author are required.';
      return;
    }
    saving = true;
    try {
      const record: Book = {
        id: book?.id ?? crypto.randomUUID(),
        title: title.trim(),
        author: author.trim(),
        note: note.trim() || null,
        year: year.trim() || null,
        filePath: filepath,
      };
      if (editing) await updateBook(record);
      else await addBook(record);
      onSaved();
      window.dispatchEvent(new CustomEvent('books-changed'));
      dlg?.close();
    } catch (e) {
      console.error(e);
      error = 'Failed to save.';
    } finally {
      saving = false;
    }
  }
</script>

<!-- + button (hidden when this is being used as an edit form) -->
{#if !editing}
  <button class="fab" onclick={() => dlg?.showModal()} title="Add book" aria-label="Add book">＋</button>
{/if}

<dialog bind:this={dlg} onclose={onDialogClose}>
  <header>
    <h2>{editing ? 'Edit book' : 'Add book'}</h2>
    <button class="x" onclick={close} aria-label="Close">×</button>
  </header>

  <form onsubmit={(e) => { e.preventDefault(); submit(); }}>
    <label>
      Title *
      <input bind:value={title} required autofocus />
    </label>
    <label>
      Author *
      <input bind:value={author} required />
    </label>
    <label>
      Year
      <input bind:value={year} placeholder="1998" />
    </label>
    <label>
      Note
      <textarea bind:value={note} rows="3"></textarea>
    </label>

    <div class="file">
      <span>{filepath ? filepath.split(/[\\/]/).pop() : 'No file selected'}</span>
      <button type="button" onclick={pickFile} disabled={saving}>
        {filepath ? 'Change…' : 'Pick PDF…'}
      </button>
    </div>

    {#if error}<p class="error">{error}</p>{/if}

    <div class="actions">
      <button type="button" onclick={close} disabled={saving}>Cancel</button>
      <button type="submit" class="primary" disabled={saving || !canSubmit}>
        {saving ? 'Saving…' : editing ? 'Save changes' : 'Add book'}
      </button>
    </div>
  </form>
</dialog>

<style>
  .fab {
    position: fixed; 
    bottom: 1.5rem; 
    right: 1.5rem;
    width: 3rem; 
    height: 3rem; 
    border-radius: 50%;
    border: none; 
    background: var(--indigo); 
    color: #fff;
    font-size: 1.4rem; 
    line-height: 1;
    box-shadow: 0 4px 16px rgba(79, 70, 229, 0.35);
    z-index: 100;
   display: flex;
  justify-content: center; 
  align-items: center;    
  }
  .fab:hover { background: var(--indigo-dark); }

  dialog {
    padding: 0;
    border: none;
    border-radius: 12px;
    width: min(520px, 92vw);
    max-height: 90vh;
    overflow: hidden;
    background: #fff;
    color: var(--text);
    box-shadow: 0 10px 40px rgba(30, 27, 75, 0.25);
  }
  /* Indigo-tinted backdrop */
  :global(dialog::backdrop) {
    background: rgba(79, 70, 229, 0.35);
  }

  header {
    display: flex; justify-content: space-between; align-items: center;
    padding: 0.75rem 1rem; border-bottom: 1px solid var(--border);
  }
  header h2 { margin: 0; font-size: 1.05rem; }
  .x { background: none; border: none; font-size: 1.4rem; cursor: pointer; color: var(--muted); }

  form { display: grid; gap: 0.75rem; padding: 1rem; overflow-y: auto; max-height: calc(90vh - 56px); }
  label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.9rem; }

  .file {
    display: flex; align-items: center; gap: 0.5rem;
    padding: 0.5rem; border: 1px dashed var(--border); border-radius: 8px;
    font-size: 0.85rem;
  }
  .file span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .actions { display: flex; justify-content: flex-end; gap: 0.5rem; }
  .error { color: #b91c1c; font-size: 0.85rem; margin: 0; }
</style>