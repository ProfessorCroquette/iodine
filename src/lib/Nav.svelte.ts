// Shared navigation state: which list is shown, and whether the mobile drawer is open.
// (.svelte.ts files can export reactive $state objects.)

export type View =
  | { kind: 'all' }
  | { kind: 'bookmarks' }
  | { kind: 'shelf'; id: string; name: string };

export const nav = $state<{ view: View; sidebarOpen: boolean }>({
  view: { kind: 'all' },
  sidebarOpen: false,
});

export function showAll() {
  nav.view = { kind: 'all' };
  nav.sidebarOpen = false;
}

export function showBookmarks() {
  nav.view = { kind: 'bookmarks' };
  nav.sidebarOpen = false;
}

export function showShelf(id: string, name: string) {
  nav.view = { kind: 'shelf', id, name };
  nav.sidebarOpen = false;
}

export function toggleSidebar() {
  nav.sidebarOpen = !nav.sidebarOpen;
}

export function closeSidebar() {
  nav.sidebarOpen = false;
}