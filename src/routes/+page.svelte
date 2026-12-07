<script lang="ts">
  import { onMount } from 'svelte';
  import { getAllBooks, type Book } from '$lib/db';
  import AddBook from '$lib/AddBook.svelte';

  let books = $state<Book[]>([]);

  async function refresh() {
    books = await getAllBooks();
  }

  onMount(() => {
    refresh();
    window.addEventListener('books-changed', refresh);
    return () => window.removeEventListener('books-changed', refresh);
  });
</script>

{#each books as b (b.id)}
  <article>{b.title} — {b.author}</article>
{:else}
  <p>No books yet.</p>
{/each}

<AddBook />