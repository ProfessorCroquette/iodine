<script lang="ts">
  import '../app.css';
</script>

<header>
  <a href="/">Iodine</a>
</header>

<main>
  <slot />
</main>

<style>
  header {
    padding: 0.75rem 1.25rem;
    border-bottom: 1px solid var(--border);
    position: sticky;
    top: 0;
    background: #fff;
    z-index: 10;
  }
  header a {
    font-weight: 700;
    color: var(--indigo);
    text-decoration: none;
  }
  main {
    max-width: 900px;
    margin: 0 auto;
    padding: 1rem;
  }
</style>