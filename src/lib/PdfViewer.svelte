<script lang="ts">
  import { onMount } from 'svelte';
  import { readPdf } from '$lib/pdfStore';
  import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
  import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask } from 'pdfjs-dist';

  let {
    path,
    title,
    bookId,
    onClose = () => {},
  }: {
    path: string;
    title: string;
    bookId: string;
    onClose?: () => void;
  } = $props();

  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 4;

  const pageKey = $derived(`pdf-page:${bookId}`);

  let dlg = $state<HTMLDialogElement | null>(null);
  let stage = $state<HTMLDivElement | null>(null);
  let canvas = $state<HTMLCanvasElement | null>(null);

  let page = $state(1);
  let pages = $state(0);
  let zoom = $state(1); // 1 = fit to width
  let ready = $state(false);
  let loading = $state(true);
  let error = $state('');

  // Not reactive on purpose: pdf.js objects must not be proxied
  let pdf: PDFDocumentProxy | null = null;
  let loadingTask: PDFDocumentLoadingTask | null = null;
  let renderTask: RenderTask | null = null;
  let renderId = 0; // ignore stale renders

  const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

  async function load() {
    try {
      // Dynamic import keeps pdf.js out of SSR / initial bundle
      const [pdfjs, bytes] = await Promise.all([import('pdfjs-dist'), readPdf(path)]);
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      loadingTask = pdfjs.getDocument({ data: bytes });
      pdf = await loadingTask.promise;
      pages = pdf.numPages;

      // Resume where the reader left off
      try {
        const saved = Number(localStorage.getItem(pageKey));
        if (saved) page = clamp(saved, 1, pages);
      } catch { /* storage unavailable */ }

      loading = false;
      ready = true;
    } catch (e) {
      console.error(e);
      loading = false;
      error = `Could not open this PDF: ${e instanceof Error ? e.message : String(e)}`;
    }
  }

  async function render() {
    const cv = canvas;
    const st = stage;
    if (!pdf || !cv || !st) return;
    const id = ++renderId;
    renderTask?.cancel();

    try {
      const p = await pdf.getPage(page);
      if (id !== renderId) return;

      const base = p.getViewport({ scale: 1 });
      const fit = Math.max(st.clientWidth - 24, 100) / base.width;
      const viewport = p.getViewport({ scale: fit * zoom });

      // Render at device pixel ratio so text stays sharp on high-DPI screens
      const dpr = window.devicePixelRatio || 1;
      cv.width = Math.floor(viewport.width * dpr);
      cv.height = Math.floor(viewport.height * dpr);
      cv.style.width = `${Math.floor(viewport.width)}px`;
      cv.style.height = `${Math.floor(viewport.height)}px`;

      const ctx = cv.getContext('2d');
      if (!ctx) return;

      renderTask = p.render({
        canvas: cv,
        canvasContext: ctx,
        viewport,
        transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
      });
      await renderTask.promise;
    } catch (e) {
      if ((e as { name?: string })?.name === 'RenderingCancelledException') return;
      console.error(e);
      if (id === renderId) error = 'Could not render this page.';
    }
  }

  // Re-render whenever the page or zoom changes (once the document is loaded)
  $effect(() => {
    if (!ready) return;
    page; zoom;
    render();
  });

  function goTo(n: number) {
    if (!pages || Number.isNaN(n)) return;
    page = clamp(Math.round(n), 1, pages);
    stage?.scrollTo({ top: 0 });
    try { localStorage.setItem(pageKey, String(page)); } catch { /* ignore */ }
  }

  const next = () => goTo(page + 1);
  const prev = () => goTo(page - 1);
  const zoomIn = () => (zoom = clamp(+(zoom + 0.25).toFixed(2), MIN_ZOOM, MAX_ZOOM));
  const zoomOut = () => (zoom = clamp(+(zoom - 0.25).toFixed(2), MIN_ZOOM, MAX_ZOOM));
  const zoomReset = () => (zoom = 1);

  function onKeydown(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement) return; // typing in the page box
    switch (e.key) {
      case 'ArrowRight':
      case 'PageDown':
        e.preventDefault(); next(); break;
      case 'ArrowLeft':
      case 'PageUp':
        e.preventDefault(); prev(); break;
      case '+':
      case '=':
        e.preventDefault(); zoomIn(); break;
      case '-':
        e.preventDefault(); zoomOut(); break;
      case '0':
        e.preventDefault(); zoomReset(); break;
    }
  }

  onMount(() => {
    dlg?.showModal();
    load();

    // Re-fit when the window is resized or the device is rotated
    let timer: ReturnType<typeof setTimeout>;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(render, 150);
    });
    if (stage) observer.observe(stage);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
      renderTask?.cancel();
      loadingTask?.destroy();
      loadingTask = null;
      pdf = null;
    };
  });
</script>

<dialog bind:this={dlg} onclose={onClose} onkeydown={onKeydown}>
  <header>
    <h2 title={title}>{title}</h2>
    <button class="x" onclick={() => dlg?.close()} aria-label="Close">×</button>
  </header>

  <div class="stage" bind:this={stage}>
    <canvas bind:this={canvas} class:hidden={!ready}></canvas>

    {#if loading}
      <p class="status">Loading…</p>
    {:else if error}
      <p class="status error">{error}</p>
    {/if}
  </div>

  <footer>
    <div class="group">
      <button onclick={prev} disabled={!ready || page <= 1} aria-label="Previous page">‹</button>
      <span class="pager">
        <input
          type="number"
          min="1"
          max={pages}
          value={page}
          disabled={!ready}
          onchange={(e) => goTo(Number(e.currentTarget.value))}
          aria-label="Page number"
        />
        <span>/ {pages || '–'}</span>
      </span>
      <button onclick={next} disabled={!ready || page >= pages} aria-label="Next page">›</button>
    </div>

    <div class="group">
      <button onclick={zoomOut} disabled={!ready || zoom <= MIN_ZOOM} aria-label="Zoom out">−</button>
      <button class="zoom" onclick={zoomReset} disabled={!ready} title="Fit to width">
        {Math.round(zoom * 100)}%
      </button>
      <button onclick={zoomIn} disabled={!ready || zoom >= MAX_ZOOM} aria-label="Zoom in">+</button>
    </div>
  </footer>
</dialog>

<style>
  dialog {
    padding: 0; border: none; margin: 0;
    width: 100vw; max-width: none;
    height: 100vh; height: 100dvh; max-height: none;
    background: #2b2b33; color: #fff;
  }
  dialog[open] { display: flex; flex-direction: column; }
  :global(dialog::backdrop) { background: rgba(0, 0, 0, 0.6); }

  header, footer {
    display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;
    padding: 0.5rem 1rem; background: #1f1f26; flex: none;
  }
  header { padding-top: calc(0.5rem + env(safe-area-inset-top, 0px)); }
  footer { padding-bottom: calc(0.5rem + env(safe-area-inset-bottom, 0px)); }

  header h2 {
    margin: 0; font-size: 1rem; font-weight: 600;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .x { background: none; border: none; color: #fff; font-size: 1.6rem; line-height: 1; cursor: pointer; }

  .stage {
    flex: 1; min-height: 0; overflow: auto; position: relative;
    padding: 12px; -webkit-overflow-scrolling: touch;
  }
  canvas { display: block; margin: 0 auto; background: #fff; box-shadow: 0 2px 12px rgba(0, 0, 0, 0.4); }
  canvas.hidden { visibility: hidden; }

  .status {
    position: absolute; inset: 0; display: grid; place-items: center;
    margin: 0; padding: 1rem; text-align: center; color: #d4d4d8;
  }
  .status.error { color: #fca5a5; }

  .group { display: flex; align-items: center; gap: 0.4rem; }
  footer button {
    min-width: 2.25rem; height: 2.25rem; padding: 0 0.6rem;
    border: 1px solid #3f3f4a; border-radius: 8px;
    background: #2b2b33; color: #fff; font-size: 1.1rem; cursor: pointer;
  }
  footer button:disabled { opacity: 0.4; cursor: default; }
  footer .zoom { font-size: 0.85rem; min-width: 3.5rem; }

  .pager { display: flex; align-items: center; gap: 0.35rem; font-size: 0.9rem; }
  .pager input {
    width: 3.5rem; height: 2.25rem; box-sizing: border-box; text-align: center;
    border: 1px solid #3f3f4a; border-radius: 8px;
    background: #2b2b33; color: #fff; font-size: 0.9rem;
  }
</style>