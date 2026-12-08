<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';

  let {
    minMs = 2700, // how long the splash stays before fading out
    onDone = () => {},
  }: {
    minMs?: number;
    onDone?: () => void;
  } = $props();

  let visible = $state(true);

  onMount(() => {
    const t = setTimeout(() => (visible = false), minMs);
    return () => clearTimeout(t);
  });
</script>

{#if visible}
  <div class="splash" out:fade={{ duration: 450 }} onoutroend={onDone} role="presentation">
    <div class="art">
      <svg viewBox="0 0 300 180" width="300" height="180" overflow="visible" aria-hidden="true">
        <!-- The ink line. pathLength="1" lets CSS draw it with a simple 1 -> 0 dash offset -->
        <path
          id="splash-ink"
          class="ink"
          d="M40 120 C 70 70, 95 70, 105 105 S 130 150, 150 110 S 175 60, 195 100 S 230 140, 262 85"
          pathLength="1"
          fill="none"
          stroke="#c7d2fe"
          stroke-width="4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />

        <!-- The pen follows the same path; its nib is the group's origin (0,0) -->
        <g class="pen">
          <animateMotion
            dur="2s"
            fill="freeze"
            calcMode="spline"
            keyTimes="0;1"
            keySplines="0.4 0 0.2 1"
          >
            <mpath href="#splash-ink" />
          </animateMotion>

          <g transform="rotate(35)">
            <!-- All white; thin indigo hairlines separate the parts -->
            <g fill="#fff" stroke="#1e1b4b" stroke-width="0.8" stroke-linejoin="round">
              <!-- barrel -->
              <path d="M-9.5 -50 L9.5 -50 L11.5 -112 Q11.5 -120 0 -120 Q-11.5 -120 -11.5 -112 Z" />
              <!-- clip -->
              <path d="M12.5 -112 L16 -112 L16 -78 L12.5 -78 Z" />
              <!-- ring -->
              <rect x="-9.5" y="-50" width="19" height="4" rx="1" />
              <!-- grip section -->
              <path d="M-7 -27 L7 -27 L9 -46 L-9 -46 Z" />
              <!-- nib -->
              <path d="M0 0 L-5.5 -15 Q-7 -22 0 -27 Q7 -22 5.5 -15 Z" />
            </g>
            <!-- soft shading on the barrel -->
            <path d="M6 -56 L6.5 -112" stroke="rgba(30,27,75,0.14)" stroke-width="2.5" stroke-linecap="round" />
            <!-- nib slit and breather hole -->
            <path d="M0 0 L0 -13" stroke="#1e1b4b" stroke-width="1" />
            <circle cx="0" cy="-17" r="1.6" fill="#1e1b4b" />
          </g>
        </g>
      </svg>
    </div>

    <h1 class="title">Iodine</h1>
    <p class="tag">Your PDF library</p>
  </div>
{/if}

<style>
  .splash {
    position: fixed; inset: 0; z-index: 9999;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: env(safe-area-inset-top, 0px) 1rem env(safe-area-inset-bottom, 0px);
    background: radial-gradient(circle at 50% 40%, #312e81 0%, #1e1b4b 70%);
    color: #fff;
  }
  .art { max-width: 80vw; }
  svg { max-width: 100%; height: auto; }

  .ink {
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation: draw 2s cubic-bezier(0.4, 0, 0.2, 1) forwards; /* matches the pen's keySplines */
  }
  @keyframes draw { to { stroke-dashoffset: 0; } }

  .title {
    margin: 1.25rem 0 0; font-size: 2.2rem; font-weight: 700; letter-spacing: 0.12em;
    text-transform: uppercase;
    animation: rise 0.8s ease 1.1s both;
  }
  .tag {
    margin: 0.35rem 0 0; font-size: 0.95rem; color: #a5b4fc;
    animation: rise 0.8s ease 1.4s both;
  }
  @keyframes rise {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }

  @media (prefers-reduced-motion: reduce) {
    .ink { animation: none; stroke-dashoffset: 0; }
    .title, .tag { animation: none; }
    .pen { display: none; }
  }
</style>