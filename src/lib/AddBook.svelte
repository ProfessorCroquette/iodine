<script lang="ts">
  import { onMount } from 'svelte';
  import { addBook, updateBook } from '$lib/db';
  import { open } from '@tauri-apps/plugin-dialog';
  import { importPdf, removeStoredPdf } from '$lib/pdfStore';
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
  let titleInput: HTMLInputElement | undefined;

  const initial = book;
  const editing = initial !== null;

  let title = $state(initial?.title ?? '');
  let author = $state(initial?.author ?? '');
  let note = $state(initial?.note ?? '');
  let year = $state(initial?.year ?? '');
  const existingPath = initial?.filePath ?? null;
  let pickedPath = $state<string | null>(null);
  let saving = $state(false);
  let error = $state('');
  let saved = false;

  let canSubmit = $derived(title.trim() !== '' && author.trim() !== '');
  let hasFile = $derived(!!pickedPath || !!existingPath);
  let fileLabel = $derived(
    pickedPath
      ? (pickedPath.split(/[\\/]/).pop() || 'PDF selected')
      : existingPath
        ? 'PDF attached'
        : 'No file selected'
  );

  function openDialog() {
    if (!dlg || dlg.open) return;
    dlg.showModal();
    titleInput?.focus();
  }

  // Edit mode auto-opens
  $effect(() => {
    if (dlg && editing) openDialog();
  });

  // FIX: Listen for Ctrl+N from the layout
  onMount(() => {
    const handleOpen = () => openDialog();
    window.addEventListener('open-add-book', handleOpen);
    return () => window.removeEventListener('open-add-book', handleOpen);
  });

  function close() {
    dlg?.close();
  }

  function onDialogClose() {
    const wasSaved = saved;
    saved = false;

    if (!wasSaved) onClose();

    if (!editing) {
      title = ''; author = ''; note = ''; year = ''; pickedPath = null;
      error = '';
    }
  }

  function onDialogClick(e: MouseEvent) {
    if (e.target === dlg) close();
  }

  async function pickFile() {
    try {
      const picked = await open({
        multiple: false,
        filters: [{ name: 'PDF', extensions: ['pdf'] }],
      });
      if (typeof picked === 'string') pickedPath = picked;
    } catch (e) {
      console.error(e);
      error = 'Could not open the file picker.';
    }
  }

  async function submit() {
    error = '';
    if (!canSubmit) {
      error = 'Title and author are required.';
      return;
    }
    saving = true;
    let newCopy: string | null = null;
    try {
      let filePath = existingPath;
      if (pickedPath) {
        newCopy = await importPdf(pickedPath);
        filePath = newCopy;
      }

      const record: Book = {
        id: book?.id ?? crypto.randomUUID(),
        title: title.trim(),
        author: author.trim(),
        note: note.trim() || null,
        year: year.trim() || null,
        bookmarked: book?.bookmarked ?? 0,
        filePath,
      };
      if (editing) await updateBook(record);
      else await addBook(record);

      if (newCopy && existingPath) await removeStoredPdf(existingPath);

      saved = true;
      onSaved();
      // Tell the rest of the app to refresh
      window.dispatchEvent(new CustomEvent('books-changed'));
      dlg?.close();
    } catch (e) {
      console.error(e);
      if (newCopy) await removeStoredPdf(newCopy);
      error = `Failed to save: ${e instanceof Error ? e.message : String(e)}`;
    } finally {
      saving = false;
    }
  }
</script>

<!-- + button (hidden when this is being used as an edit form) -->
{#if !editing}
  <button class="fab" onclick={openDialog} title="Add book" aria-label="Add book">＋</button>
{/if}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dlg} onclose={onDialogClose} onclick={onDialogClick}>
  <header>
    <h2>{editing ? 'Edit book' : 'Add book'}</h2>
    <button class="x" onclick={close} aria-label="Close">×</button>
  </header>

  <form onsubmit={(e) => { e.preventDefault(); submit(); }}>
    <label>
      Title *
      <input bind:this={titleInput} bind:value={title} required />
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
      <span>{fileLabel}</span>
      <button type="button" onclick={pickFile} disabled={saving}>
        {hasFile ? 'Change…' : 'Pick PDF…'}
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
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
    z-index: 100;
    display: flex;
    justify-content: center;
    align-items: center;
    cursor: pointer;
    transition: background 0.15s, transform 0.1s;
  }
  .fab:hover { background: var(--indigo-dark); transform: scale(1.05); }
  .fab:active { transform: scale(0.95); }

  dialog {
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 12px;
    width: min(520px, 92vw);
    max-height: 90vh;
    overflow: hidden;
    background: var(--card-bg);
    color: var(--text);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
  }
  
  :global(dialog::backdrop) {
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(4px);
  }

  header {
    display: flex; justify-content: space-between; align-items: center;
    padding: 0.75rem 1rem; border-bottom: 1px solid var(--border);
  }
  header h2 { margin: 0; font-size: 1.05rem; }
  .x { background: none; border: none; font-size: 1.4rem; cursor: pointer; color: var(--muted); }
  .x:hover { color: var(--text); }

  form { display: grid; gap: 0.75rem; padding: 1rem; overflow-y: auto; max-height: calc(90vh - 56px); }
  label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.9rem; }

  .file {
    display: flex; align-items: center; gap: 0.5rem;
    padding: 0.5rem; border: 1px dashed var(--border); border-radius: 8px;
    font-size: 0.85rem;
  }
  .file span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .actions { display: flex; justify-content: flex-end; gap: 0.5rem; }
  
  .error { 
    color: var(--danger);
    font-size: 0.85rem; 
    margin: 0; 
  }
</style>