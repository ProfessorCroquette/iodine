<script lang="ts">
  import { onMount } from 'svelte';
  import { getAllBooks } from '$lib/db';
  import type { Book } from '$lib/types';
  import { nav } from '$lib/nav.svelte';
  import { searchState } from '$lib/searchState.svelte';
  import BookCard from '$lib/BookCard.svelte';

  let books = $state<Book[]>([]);

  async function refresh() {
    books = await getAllBooks();
  }

  onMount(() => {
    refresh();
    
    // Listen for any changes (add, edit, delete)
    const handleChange = () => {
      // If a book was just added, we want to clear the search so it's visible
      // (Optional: remove this line if you want to keep the search active)
      searchState.results = null; 
      refresh();
    };

    window.addEventListener('books-changed', handleChange);
    return () => window.removeEventListener('books-changed', handleChange);
  });

  async function handleBookUpdated() {
    await refresh();
  }

  let displayedBooks = $derived.by(() => {
    const view = nav.view;
    const baseList = searchState.results !== null ? searchState.results : books;

    switch (view.kind) {
      case 'all':
        return baseList;
      case 'bookmarks':
        return baseList.filter((b) => b.bookmarked === 1);
      case 'shelf':
        return baseList.filter((b) => b.shelves?.some((s) => s.id === view.id));
      default:
        return baseList;
    }
  });
</script>

<main class="book-list">
  {#each displayedBooks as b (b.id)}
    <BookCard book={b} on:updated={handleBookUpdated} />
  {:else}
    <p class="empty">No books found.</p>
  {/each}
</main>

<style>
  .book-list {
    display: grid;
    gap: 0.75rem;
    max-width: 900px;
    margin: 0 auto;
  }
  .empty {
    color: var(--muted);
    text-align: center;
    margin-top: 2rem;
  }
</style>