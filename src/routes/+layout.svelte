<script lang="ts">
  import { onMount } from 'svelte';
  import '../app.css';
  import Splash from '$lib/Splash.svelte';
  import Sidebar from '$lib/Sidebar.svelte';
  import SearchBar from '$lib/SearchBar.svelte';
  import AddBook from '$lib/AddBook.svelte';
  import { nav, toggleSidebar, showAll } from '$lib/Nav.svelte';
  import { initTheme } from '$lib/theme.svelte';
  import { searchState } from '$lib/searchState.svelte';

  let { children } = $props();

  onMount(() => {
    initTheme();

    const handleKeydown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        searchState.focusRequested = true;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('open-add-book'));
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
        e.preventDefault();
        toggleSidebar();
      }
    };

    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  });
</script>

<Splash />

<div class="app">
  <header>
    <div class="header-inner">
      <div class="header-left">
        <button class="menu-btn" onclick={toggleSidebar} aria-label="Toggle menu">☰</button>
        <a href="/" onclick={showAll}>Iodine</a>
      </div>

      <div class="header-search">
        <SearchBar />
      </div>
    </div>
  </header>

  <div class="layout">
    {#if nav.sidebarOpen}
      <div class="overlay" onclick={() => nav.sidebarOpen = false} role="presentation"></div>
    {/if}
    
    <Sidebar />
    
    <main>
      {@render children()}
    </main>
  </div>
</div>

<AddBook />

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100vh;
    background: var(--bg);
  }

  header {
    padding: calc(0.75rem + env(safe-area-inset-top, 0px)) 1.25rem 0.75rem;
    border-bottom: 1px solid var(--border);
    position: sticky;
    top: 0;
    background: var(--bg);
    z-index: 50; 
  }

  .header-inner {
    display: flex;
    align-items: center;
    gap: 1rem;
    max-width: 900px;
    margin: 0 auto;
    width: 100%; /* Ensures it spans full width */
  }

  .header-left {
    display: flex;
    align-items: center;
    gap: 1rem;
    flex-shrink: 0;
  }

  header a {
    font-weight: 700;
    color: var(--indigo);
    text-decoration: none;
    font-size: 1.1rem;
  }

  .header-search {
    flex: 1;
    min-width: 0;
  }

  .menu-btn {
    display: none;
    background: none;
    border: none;
    font-size: 1.5rem;
    cursor: pointer;
    color: var(--text);
    padding: 0;
    line-height: 1;
  }

  .layout {
    display: flex;
    flex: 1;
    overflow: hidden;
    position: relative;
  }

  main {
    flex: 1;
    max-width: 900px;
    margin: 0 auto;
    padding: 1rem;
    overflow-y: auto;
    width: 100%;
  }

  @media (max-width: 768px) {
    .menu-btn { display: block; }
    
    /* FIXED: Allow the search bar to grow and fill all space */
    .header-search { 
      flex: 1; 
      min-width: 0; 
    }

     header a {
      display: none; 
    }
    
    /* Optional: reduce gap on mobile so the search bar gets even more room */
    .header-inner {
      gap: 0.75rem; 
    }

    .overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.4);
      z-index: 90; 
      backdrop-filter: none;
      animation: fadeIn 0.2s ease-out;
    }
  }

  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
</style>