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
const scenes = [...document.querySelectorAll<HTMLElement>("[data-loop]")];
const motion = document.querySelector<HTMLButtonElement>("#motion")!;
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
let paused = reduced.matches;
let current = 0;
let visible = true;

function showScene() {
  const scene = scenes[current]!;
  const animate = !paused && visible && !document.hidden;
  const src = (animate ? scene.dataset.loop : scene.dataset.still)!;
  if (landscape.getAttribute("src") !== src) landscape.src = src;
  hero.dataset.scene = String(current);
  hero.classList.toggle("paused", paused);
  motion.setAttribute("aria-label", (paused ? motion.dataset.play : motion.dataset.pause)!);
  for (const label of scenes) label.hidden = label !== scene;
}
function changeScene(step: number) {
  current = (current + step + scenes.length) % scenes.length;
  showScene();
  if (!paused) landscape.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 420 });
}
document.querySelector("#previous")!.addEventListener("click", () => changeScene(-1));
document.querySelector("#next")!.addEventListener("click", () => changeScene(1));
motion.addEventListener("click", () => {
  paused = !paused;
  showScene();
});
reduced.addEventListener("change", () => {
  paused = reduced.matches;
  showScene();
});
document.addEventListener("visibilitychange", showScene);
new IntersectionObserver(([entry]) => {
  visible = entry!.isIntersecting;
  showScene();
}).observe(hero);
showScene();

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
