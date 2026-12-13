export function installContextMenuGuard(): () => void {
  const onContextMenu = (e: MouseEvent) => {
    const target = e.target;
    if (target instanceof HTMLElement) {
      if (target.closest("input, textarea, [contenteditable='true']") || target.isContentEditable) {
        return;
      }
    }
    const sel = window.getSelection()?.toString();
    if (sel && sel.trim().length > 0) {
      return;
    }
    e.preventDefault();
  };
  window.addEventListener("contextmenu", onContextMenu);
  return () => window.removeEventListener("contextmenu", onContextMenu);
}
