const language = document.querySelector<HTMLDetailsElement>(".languages")!;
const menu = document.querySelector<HTMLButtonElement>(".burger")!;
const nav = document.querySelector<HTMLElement>("#nav")!;
function setMenu(open: boolean) {
  menu.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("open", open);
}
menu.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
document.addEventListener("click", (event) => {
  if (!(event.target instanceof Node)) return;
  if (!menu.contains(event.target)) setMenu(false);
  if (!language.contains(event.target)) language.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (language.open) {
    language.open = false;
    language.querySelector("summary")?.focus();
  }
  if (nav.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});

const hero = document.querySelector<HTMLElement>(".hero")!;
const landscape = document.querySelector<HTMLImageElement>(".landscape")!;
const sceneLabel = document.querySelector<HTMLElement>(".scene-controls [aria-live]")!;
const scenes = [...sceneLabel.querySelectorAll<HTMLElement>("[data-loop]")];
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const sceneDurationMs = 8_000;
let sceneTimer: number | undefined;
let current = 0;
let visible = true;

function showScene() {
  window.clearTimeout(sceneTimer);
  const scene = scenes[current]!;
  const animate = !reduced.matches && visible && !document.hidden;
  const src = (animate ? scene.dataset.loop : scene.dataset.still)!;
  if (landscape.getAttribute("src") !== src) landscape.src = src;
  hero.dataset.scene = String(current);
  for (const label of scenes) label.hidden = label !== scene;
  if (animate) sceneTimer = window.setTimeout(() => changeScene(1, false), sceneDurationMs);
}
function changeScene(step: number, announce = true) {
  sceneLabel.setAttribute("aria-live", announce ? "polite" : "off");
  current = (current + step + scenes.length) % scenes.length;
  showScene();
  if (!reduced.matches) {
    landscape.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
  }
}
document.querySelector("#previous")!.addEventListener("click", () => changeScene(-1));
document.querySelector("#next")!.addEventListener("click", () => changeScene(1));
reduced.addEventListener("change", showScene);
document.addEventListener("visibilitychange", showScene);
new IntersectionObserver(([entry]) => {
  visible = entry!.isIntersecting;
  showScene();
}).observe(hero);
showScene();

const dialog = document.querySelector<HTMLDialogElement>("#downloads");
if (dialog?.showModal) {
  const link = document.querySelector<HTMLAnchorElement>(".start")!;
  link.setAttribute("aria-haspopup", "dialog");
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    dialog.showModal();
  });
}

const exampleButtons = [...document.querySelectorAll<HTMLButtonElement>(".examples button")];
const threads = [...document.querySelectorAll<HTMLElement>(".thread")];
let example = 0;
function playExample(index: number) {
  example = index;
  exampleButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
  threads.forEach((thread, i) => {
    thread.hidden = i !== index;
    for (const animation of thread.getAnimations({ subtree: true })) animation.cancel();
  });
  if (reduced.matches) return;
  Array.from(threads[index]!.children).forEach((message, i) => {
    message.animate(
      [
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { delay: i * 480, duration: 400, easing: "ease-out", fill: "backwards" },
    );
  });
}
exampleButtons.forEach((button, index) =>
  button.addEventListener("click", () => playExample(index)),
);
document.querySelector("#replay")!.addEventListener("click", () => playExample(example));
document.querySelector(".watch")!.addEventListener("click", () => playExample(0));

const platforms = [...document.querySelectorAll<HTMLButtonElement>(".platform")];
const instructions = [...document.querySelectorAll<HTMLElement>(".console pre")];
const hints = [...document.querySelectorAll<HTMLElement>(".hint")];
const copy = document.querySelector<HTMLButtonElement>("#copy")!;
const result = document.querySelector<HTMLElement>(".copy-result")!;
let notice: number | undefined;
platforms.forEach((button, index) =>
  button.addEventListener("click", () => {
    platforms.forEach((option, i) => {
      option.setAttribute("aria-pressed", String(i === index));
      instructions[i]!.hidden = hints[i]!.hidden = i !== index;
    });
    result.textContent = "";
  }),
);
copy.addEventListener("click", async () => {
  const code = instructions.find((el) => !el.hidden)!;
  window.clearTimeout(notice);
  try {
    await navigator.clipboard.writeText(code.textContent!);
    result.textContent = copy.dataset.success!;
    notice = window.setTimeout(() => {
      result.textContent = "";
    }, 2200);
  } catch {
    window.getSelection()?.selectAllChildren(code);
    result.textContent = copy.dataset.manual!;
  }
});
