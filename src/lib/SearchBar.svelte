<script lang="ts">
  import { onMount } from 'svelte';
  import { searchBooks, type SearchMode } from '$lib/db';
  import { searchState } from '$lib/searchState.svelte';

  let query = $state('');
  let mode = $state<SearchMode>('all');
  let searching = $state(false);
  let error = $state('');
  let searchInput = $state<HTMLInputElement | null>(null);

  let timer: ReturnType<typeof setTimeout>;
  let seq = 0;

  // Focus input when Ctrl+K is pressed
  $effect(() => {
    if (searchState.focusRequested && searchInput) {
      searchInput.focus();
      searchInput.select();
      searchState.focusRequested = false;
    }
  });

  async function run() {
    const id = ++seq;
    searching = true;
    error = '';
    try {
      const results = await searchBooks(query, mode);
      if (id === seq) {
        // Write directly to global state instead of calling onResults
        searchState.results = results;
      }
    } catch (e) {
      if (id === seq) {
        console.error(e);
        error = 'Search failed.';
      }
    } finally {
      if (id === seq) searching = false;
    }
  }

  function onInput() {
    clearTimeout(timer);
    timer = setTimeout(run, 250);
  }

  function clear() {
    query = '';
    clearTimeout(timer);
    run();
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && query) {
      e.preventDefault();
      clear();
    }
  }

  onMount(() => {
    run();
    const refresh = () => run();
    window.addEventListener('books-changed', refresh);
    return () => {
      window.removeEventListener('books-changed', refresh);
      clearTimeout(timer);
    };
  });
</script>

<div class="search">
  <div class="field">
    <input
      bind:this={searchInput}
      type="search"
      placeholder="Search books…"
      bind:value={query}
      oninput={onInput}
      onkeydown={onKeydown}
      aria-label="Search books"
    />
    {#if query}
      <button class="clear" onclick={clear} aria-label="Clear search">×</button>
    {/if}
  </div>

  <select bind:value={mode} onchange={run} aria-label="Search in">
    <option value="all">All fields</option>
    <option value="title">Title</option>
    <option value="author">Author</option>
    <option value="atomic">Exact match</option>
  </select>
</div>

{#if error}<p class="error">{error}</p>{/if}

<style>
  .search { display: flex; gap: 0.5rem; }
  .field { position: relative; flex: 1; }
  input {
    width: 100%; box-sizing: border-box;
    padding: 0.55rem 2rem 0.55rem 0.75rem;
    border: 1px solid var(--border); border-radius: 8px;
    font-size: 0.95rem; background: var(--card-bg); color: var(--text);
  }
  input::-webkit-search-cancel-button,
  input::-webkit-search-decoration { -webkit-appearance: none; display: none; }
  input:focus {
    outline: none;
    border-color: var(--indigo);
    box-shadow: 0 0 0 3px var(--indigo-soft);
  }
  .clear {
    position: absolute; right: 0.4rem; top: 50%; transform: translateY(-50%);
    background: none; border: none; font-size: 1.2rem; line-height: 1;
    cursor: pointer; color: var(--muted);
  }
  .clear:hover { color: var(--text); }
  select {
    padding: 0.55rem 0.6rem; border: 1px solid var(--border);
    border-radius: 8px; background: var(--card-bg); color: var(--text);
    cursor: pointer;
  }
  select:focus { outline: none; border-color: var(--indigo); }
  .error { color: var(--danger); font-size: 0.85rem; margin: 0.5rem 0 0; }
</style>