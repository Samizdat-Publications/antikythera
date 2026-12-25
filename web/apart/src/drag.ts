/** A drag with one pointer: a second finger on the same thing is left out of it, where it used to fight the first. */
export function drag(el: HTMLElement, on: { start(e: PointerEvent): boolean; move(e: PointerEvent, dx: number, dy: number): void; end?(e: PointerEvent): void }): void {
  let id: number | null = null, x = 0, y = 0;
  el.addEventListener("pointerdown", (e) => {
    if (id !== null || e.button || !on.start(e)) return;
    id = e.pointerId; x = e.clientX; y = e.clientY;
    el.setPointerCapture(id);
  });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x, dy = e.clientY - y;
    x = e.clientX; y = e.clientY;
    on.move(e, dx, dy);
  });
  for (const type of ["pointerup", "pointercancel"] as const) el.addEventListener(type, (e) => { if (e.pointerId === id) { id = null; on.end?.(e); } });
}
