<script lang="ts">
  import { onMount } from 'svelte';
  import packageJson from '../../package.json';
  import { ask, save, open as openDialog } from '@tauri-apps/plugin-dialog';
  import { writeTextFile, readTextFile } from '@tauri-apps/plugin-fs';
  import { platform } from '@tauri-apps/plugin-os';
  import { appLocalDataDir, join } from '@tauri-apps/api/path';
  import { openPath } from '@tauri-apps/plugin-opener';
  import { themeState, themeList, setTheme } from '$lib/theme.svelte';
  
  import { nav, showAll, showBookmarks, showShelf, closeSidebar } from '$lib/Nav.svelte';
  import { 
    getAllShelves, 
    createShelf, 
    deleteShelf, 
    exportLibrary, 
    importLibrary 
  } from '$lib/db';
  import type { Shelf } from '$lib/types';

  let shelves = $state<Shelf[]>([]);
  let newShelfName = $state('');
  let isCreating = $state(false);
  let error = $state('');

  // Import State
  let isImporting = $state(false);
  let importData = $state<any>(null);
  let importDlg = $state<HTMLDialogElement | null>(null);

  async function loadShelves() {
    try {
      shelves = await getAllShelves();
    } catch (e) {
      console.error('Failed to load shelves', e);
    }
  }

  onMount(() => {
    loadShelves();
    window.addEventListener('shelves-changed', loadShelves);
    return () => window.removeEventListener('shelves-changed', loadShelves);
  });

  async function handleCreate(e: Event) {
    e.preventDefault();
    if (!newShelfName.trim()) return;
    
    error = '';
    try {
      await createShelf(newShelfName);
      newShelfName = '';
      isCreating = false;
      await loadShelves();
    } catch (e: any) {
      console.error(e);
      if (e.message?.includes('UNIQUE')) {
        error = 'Name already exists.';
      } else {
        error = 'Failed to create.';
      }
    }
  }

  async function handleDeleteShelf(e: MouseEvent, shelf: Shelf) {
    e.stopPropagation(); 
    
    const ok = await ask(`Delete the shelf "${shelf.name}"? The books will not be deleted.`, {
      title: 'Delete Shelf',
      kind: 'warning',
    });
    
    if (!ok) return;
    
    try {
      await deleteShelf(shelf.id);
      if (nav.view.kind === 'shelf' && nav.view.id === shelf.id) showAll(); 
      await loadShelves();
      window.dispatchEvent(new CustomEvent('books-changed'));
    } catch (err) {
      console.error('Failed to delete shelf', err);
    }
  }

  async function handleExport() {
    try {
      const data = await exportLibrary();
      const json = JSON.stringify(data, null, 2);
      const os = platform();

      if (os === 'android' || os === 'ios') {
        const appDir = await appLocalDataDir();
        const filePath = await join(appDir, 'iodine-backup.json');
        await writeTextFile(filePath, json);
        
        const openIt = await ask(
          'Backup saved to app storage. Do you want to open the file?', 
          { title: 'Export Successful', kind: 'info', okLabel: 'Open', cancelLabel: 'Close' }
        );
        
        if (openIt) {
          await openPath(filePath);
        }
      } else {
        const filePath = await save({
          filters: [{ name: 'JSON', extensions: ['json'] }],
          defaultPath: 'iodine-backup.json'
        });
        if (filePath) {
          await writeTextFile(filePath, json);
          await ask(`Exported successfully!`, { title: 'Success', kind: 'info' });
        }
      }
    } catch (e) {
      console.error('Export failed:', e);
      await ask(`Failed to export data`, { title: 'Error', kind: 'error' });
    }
  }

  async function handleImport() {
    try {
      const os = platform();
      let filePath: string | null = null;

      if (os === 'android' || os === 'ios') {
        const appDir = await appLocalDataDir();
        filePath = await join(appDir, 'iodine-backup.json');
      } else {
        filePath = await openDialog({
          multiple: false,
          filters: [{ name: 'JSON', extensions: ['json'] }]
        }) as string | null;
      }
      
      if (!filePath) return;
      
      const json = await readTextFile(filePath);
      importData = JSON.parse(json);
      
      importDlg?.showModal();
      
    } catch (e) {
      console.error('Import failed:', e);
      await ask('Failed to read the backup file.', { title: 'Error', kind: 'error' });
    }
  }

  async function confirmImport() {
    if (!importData) return;
    
    importDlg?.close();
    isImporting = true;
    
    await new Promise(resolve => setTimeout(resolve, 50)); 
    
    try {
      await importLibrary(importData);
      window.dispatchEvent(new CustomEvent('books-changed'));
      window.dispatchEvent(new CustomEvent('shelves-changed'));
      await ask('Import successful!', { title: 'Success', kind: 'info' });
    } catch (e) {
      console.error('Import failed:', e);
      await ask(`Failed to import data.`, { title: 'Error', kind: 'error' });
    } finally {
      isImporting = false;
      importData = null;
    }
  }
</script>

<aside class="sidebar" class:open={nav.sidebarOpen}>
  <!-- Mobile Header -->
  <div class="sidebar-header">
    <h2>Menu</h2>
    <button class="icon-btn" onclick={closeSidebar} aria-label="Close menu">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
    </button>
  </div>

  <!-- Scrollable Content Area -->
  <div class="sidebar-content">
    <!-- Main Navigation -->
    <nav class="nav-group">
      <button class="nav-item" class:active={nav.view.kind === 'all'} onclick={showAll}>
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>
        </svg>
        <span>All Books</span>
      </button>
      
      <button class="nav-item" class:active={nav.view.kind === 'bookmarks'} onclick={showBookmarks}>
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
        </svg>
        <span>Bookmarked</span>
      </button>
    </nav>

    <!-- Shelves Section -->
    <div class="shelves-section">
      <div class="section-header">
        <span class="section-title">Shelves</span>
        <button class="icon-btn" onclick={() => (isCreating = !isCreating)} title="Add Shelf">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
        </button>
      </div>

      <nav class="nav-group">
        {#each shelves as shelf (shelf.id)}
          <div class="shelf-row">
            <button 
              class="nav-item" 
              class:active={nav.view.kind === 'shelf' && nav.view.id === shelf.id} 
              onclick={() => showShelf(shelf.id, shelf.name)}
            >
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>
              </svg>
              <span>{shelf.name}</span>
            </button>
            
            <button 
              class="delete-shelf-btn" 
              onclick={(e) => handleDeleteShelf(e, shelf)} 
              title="Delete shelf"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        {:else}
          {#if !isCreating}
            <p class="empty-text">No shelves yet</p>
          {/if}
        {/each}
      </nav>

      <!-- Inline New Shelf Form -->
      {#if isCreating}
        <form class="new-shelf-form" onsubmit={handleCreate}>
          <input 
            bind:value={newShelfName} 
            placeholder="Shelf name…" 
            autofocus 
            onblur={() => { if (!newShelfName) isCreating = false; }}
          />
          {#if error}<span class="error">{error}</span>{/if}
          <div class="form-actions">
            <button type="submit" class="btn-sm primary" disabled={!newShelfName.trim()}>Add</button>
            <button type="button" class="btn-sm" onclick={() => { isCreating = false; newShelfName = ''; }}>Cancel</button>
          </div>
        </form>
      {/if}
    </div>
  </div>

  <!-- Footer (Theme, Export, Import) -->
  <div class="sidebar-footer">
    
    <!-- Theme Selector -->
    <div class="theme-selector">
      <label for="theme-select">Theme</label>
      <select 
        id="theme-select"
        value={themeState.current} 
        onchange={(e) => setTheme(e.currentTarget.value as any)}
      >
        {#each themeList as t}
          <option value={t.id}>{t.name}</option>
        {/each}
      </select>
    </div>

    <!-- Export / Import Buttons -->
    <div class="footer-actions">
      <button class="footer-btn" onclick={handleExport} title="Export library as JSON">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="17 8 12 3 7 8"/>
          <line x1="12" y1="3" x2="12" y2="15"/>
        </svg>
        Export
      </button>
      <button class="footer-btn" onclick={handleImport} disabled={isImporting} title="Import library from JSON">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        {isImporting ? 'Importing…' : 'Import'}
      </button>
    </div>
    <span class="app-version">v.{packageJson.version}</span>
  </div>
</aside>

<!-- Custom Import Confirmation Dialog -->
<dialog bind:this={importDlg} class="import-dialog">
  <h3>Confirm Import</h3>
  <p>Are you sure you want to import this backup?</p>
  
  <div class="import-details">
    <strong>{importData?.books?.length || 0}</strong> books<br/>
    <strong>{importData?.shelves?.length || 0}</strong> shelves
  </div>
  
  <p class="warning-text">This will merge with your current library. Existing books will be updated.</p>
  
  <div class="dialog-actions">
    <button type="button" class="btn-sm" onclick={() => importDlg?.close()}>Cancel</button>
    <button type="button" class="btn-sm primary" onclick={confirmImport}>Import</button>
  </div>
</dialog>

<style>
  /* ── Layout ─────────────────────────────────────── */
  .sidebar {
    width: 260px;
    background: var(--sidebar-bg);
    border-right: 1px solid var(--border);
    height: 100%;
    display: flex;
    flex-direction: column;
    transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    z-index: 100; /* Sidebar is 100, higher than overlay */
    flex-shrink: 0;
    overflow: hidden;
  }

  .sidebar-content {
    flex: 1;
    overflow-y: auto;
    padding: 1.25rem 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  /* ── Headers ────────────────────────────────────── */
  .sidebar-header {
    display: none;
    justify-content: space-between;
    align-items: center;
    padding: 1rem 0.75rem 0;
    margin-bottom: 0.5rem;
  }
  .sidebar-header h2 { font-size: 1rem; margin: 0; }

  /* ── Navigation ─────────────────────────────────── */
  .nav-group {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .nav-item {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    width: 100%;
    padding: 0.5rem 0.75rem;
    border-radius: 6px;
    border: none;
    background: transparent;
    color: var(--text);
    font-size: 0.9rem;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
    transition: background 0.1s, color 0.1s;
  }

  .nav-item:hover { background: var(--bg-subtle); }
  
  .nav-item.active {
    background: var(--indigo-soft);
    color: var(--indigo);
    font-weight: 600;
  }

  .icon {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    opacity: 0.6;
  }
  .nav-item.active .icon { opacity: 1; }

  /* ── Shelves Section ────────────────────────────── */
  .shelves-section {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .section-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 0.75rem;
  }

  .section-title {
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    color: var(--muted);
    letter-spacing: 0.05em;
  }

  .icon-btn {
    background: none;
    border: none;
    color: var(--muted);
    cursor: pointer;
    padding: 4px;
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .icon-btn:hover { background: var(--border); color: var(--text); }
  
  .empty-text {
    font-size: 0.85rem;
    color: var(--muted);
    padding: 0.5rem 0.75rem;
    margin: 0;
    font-style: italic;
  }

  /* ── Shelf Row & Delete Button ──────────────────── */
  .shelf-row {
    display: flex;
    align-items: center;
    position: relative;
    border-radius: 6px;
  }

  .shelf-row .nav-item {
    flex: 1;
    padding-right: 2rem;
  }

  .delete-shelf-btn {
    position: absolute;
    right: 0.4rem;
    background: none;
    border: none;
    color: var(--danger);
    cursor: pointer;
    opacity: 0;
    transition: opacity 0.15s, background 0.15s;
    padding: 0.3rem;
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .shelf-row:hover .delete-shelf-btn { opacity: 1; }
  .delete-shelf-btn:hover { background: color-mix(in srgb, var(--danger) 15%, transparent); }

  /* ── New Shelf Form ─────────────────────────────── */
  .new-shelf-form {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 0.5rem;
    background: var(--card-bg);
    border: 1px solid var(--border);
    border-radius: 6px;
    margin-top: 0.25rem;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
  }

  .new-shelf-form input {
    width: 100%;
    padding: 0.4rem 0.5rem;
    font-size: 0.85rem;
    border: 1px solid var(--border);
    border-radius: 4px;
    outline: none;
    background: var(--bg);
    color: var(--text);
  }
  .new-shelf-form input:focus { border-color: var(--indigo); }

  .form-actions {
    display: flex;
    gap: 0.25rem;
    justify-content: flex-end;
  }

  .btn-sm {
    padding: 0.25rem 0.6rem;
    font-size: 0.75rem;
    border-radius: 4px;
    border: 1px solid var(--border);
    background: var(--bg-subtle);
    color: var(--text);
    cursor: pointer;
  }
  .btn-sm.primary {
    background: var(--indigo);
    color: #fff;
    border-color: var(--indigo);
  }
  .btn-sm:disabled { opacity: 0.5; cursor: not-allowed; }

  .error {
    color: var(--danger);
    font-size: 0.75rem;
    margin: 0;
    padding: 0 0.25rem;
  }

  /* ── Footer (Export/Import/Theme) ───────────────── */
  .sidebar-footer {
    padding: 1rem 0.75rem;
    border-top: 1px solid var(--border);
    background: var(--sidebar-bg);
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  
  .theme-selector {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 0.25rem;
  }

  .theme-selector label {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--muted);
    text-transform: uppercase;
  }

  .theme-selector select {
    padding: 0.25rem 0.5rem;
    font-size: 0.8rem;
    border-radius: 4px;
    border: 1px solid var(--border);
    background: var(--card-bg);
    color: var(--text);
    cursor: pointer;
    outline: none;
  }
  .theme-selector select:focus { border-color: var(--indigo); }

  .footer-actions {
    display: flex;
    gap: 0.5rem;
  }

  .app-version {
    color: var(--muted);
    font-size: 0.7rem;
    text-align: center;
  }
  
  .footer-btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    padding: 0.5rem;
    background: transparent;
    border: 1px solid var(--border);
    border-radius: 6px;
    color: var(--muted);
    font-size: 0.75rem;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }
  
  .footer-btn:hover {
    background: var(--bg-subtle);
    color: var(--text);
  }

  /* ── Import Dialog ──────────────────────────────── */
  .import-dialog {
    padding: 1.5rem;
    border-radius: 12px;
    border: 1px solid var(--border);
    background: var(--card-bg);
    color: var(--text);
    width: min(400px, 90vw);
    box-shadow: 0 10px 40px rgba(0,0,0,0.3);
  }
  
  .import-dialog::backdrop {
    background: rgba(0,0,0,0.5);
    backdrop-filter: blur(2px);
  }

  .import-dialog h3 {
    margin: 0 0 0.5rem;
    font-size: 1.1rem;
  }
  
  .import-dialog p {
    font-size: 0.9rem;
    color: var(--muted);
    margin: 0 0 1rem;
  }

  .import-details {
    background: var(--bg-subtle);
    padding: 1rem;
    border-radius: 8px;
    margin-bottom: 1rem;
    font-size: 0.95rem;
    line-height: 1.5;
  }

  .warning-text {
    color: var(--danger) !important;
    font-size: 0.8rem !important;
  }

  .dialog-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 1.5rem;
  }

  /* ── Mobile ─────────────────────────────────────── */
  @media (max-width: 768px) {
    .sidebar {
      position: fixed;
      top: 0;
      bottom: 0;
      left: 0;
      transform: translateX(-100%);
      box-shadow: 4px 0 24px rgba(0, 0, 0, 0.1);
    }
    .sidebar.open { transform: translateX(0); }
    .sidebar-header { display: flex; }
    .sidebar-footer {
      padding-bottom: calc(2rem + env(safe-area-inset-bottom, 0px));
    }
    .footer-actions { order: -1; }
  }
</style>