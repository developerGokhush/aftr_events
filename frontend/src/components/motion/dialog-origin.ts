export function showDialogFrom(dialog: HTMLDialogElement, trigger?: HTMLElement | null) {
  const anchor = trigger?.getBoundingClientRect();
  trigger?.focus({ preventScroll: true });
  dialog.showModal();
  if (!anchor) return;
  const panel = dialog.getBoundingClientRect();
  const x = Math.max(8, Math.min(panel.width - 8, anchor.left + anchor.width / 2 - panel.left));
  const y = Math.max(8, Math.min(panel.height - 8, anchor.top + anchor.height / 2 - panel.top));
  dialog.style.setProperty("--af-dialog-origin-x", `${x}px`);
  dialog.style.setProperty("--af-dialog-origin-y", `${y}px`);
}
