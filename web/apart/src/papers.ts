/** The papers: each picture on the page opens full size in a viewer, with the caption and credit it has on the page. */
const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector(q) as T;

export function startPapers(): void {
  const box = $<HTMLDialogElement>("#viewer"), pic = $("#viewer-pic"), img = $<HTMLImageElement>("#viewer-img"), size = $<HTMLButtonElement>("#viewer-size"), root = document.documentElement;
  const prints = [...document.querySelectorAll<HTMLButtonElement>(".print-open")];
  let at = 0;

  /** Full size, or all of it at once. The button always offers the other one, and is away when they are the same. */
  function fit(whole: boolean): void {
    box.classList.toggle("whole", whole);
    size.textContent = whole ? "Full size" : "See all of it";
    const w = Number(img.getAttribute("width")), h = Number(img.getAttribute("height"));
    size.hidden = w <= pic.clientWidth && h <= pic.clientHeight;
  }
  function show(n: number): void {
    at = (n + prints.length) % prints.length;
    const b = prints[at], thumb = b.querySelector("img")!, d = b.dataset;
    img.src = ""; img.alt = thumb.alt;
    img.setAttribute("width", d.w!); img.setAttribute("height", d.h!);
    img.style.backgroundImage = `url("${thumb.currentSrc || thumb.src}")`;           // the page's copy, until the big one is in
    img.src = d.full!;
    $("#viewer-h").textContent = d.title!;
    $("#viewer-n").textContent = `${at + 1} of ${prints.length}`;
    $("#viewer-foot").replaceChildren(...[...b.closest("figure")!.querySelectorAll("figcaption > *")].map((e) => e.cloneNode(true)));
    fit(Number(d.w) > pic.clientWidth);                                               // where full size is wider than the screen, start with all of it
    pic.scrollTo(0, 0);
  }
  prints.forEach((b, i) => b.addEventListener("click", () => { box.showModal(); root.classList.add("locked"); show(i); pic.focus({ preventScroll: true }); }));
  box.addEventListener("close", () => { root.classList.remove("locked"); img.src = ""; });
  $("#viewer-close").addEventListener("click", () => box.close());
  $("#viewer-back").addEventListener("click", () => show(at - 1));
  $("#viewer-next").addEventListener("click", () => show(at + 1));
  size.addEventListener("click", () => fit(!box.classList.contains("whole")));
  // a press on the picture does the same, and keeps the pressed spot in view
  img.addEventListener("click", (e) => {
    if (size.hidden) return;
    const r = img.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, whole = !box.classList.contains("whole");
    fit(whole);
    if (!whole) pic.scrollTo(x * img.offsetWidth - pic.clientWidth / 2, y * img.offsetHeight - pic.clientHeight / 2);
  });
  box.addEventListener("keydown", (e) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0, wide = pic.scrollWidth > pic.clientWidth + 1;
    if (!step || e.altKey || e.ctrlKey || e.metaKey || (wide && e.target === pic)) return;      // a picture wider than the window is moved with the arrows
    e.preventDefault(); show(at + step);
  });
  addEventListener("resize", () => { if (box.open) fit(box.classList.contains("whole")); });
}
