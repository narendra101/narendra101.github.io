const WORDS = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum".split(" ");

const CLASSIC = "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.";

export type LoremUnit = "paragraphs" | "sentences" | "words";

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function sentence(): string {
  const count = 8 + Math.floor(Math.random() * 9);
  const words: string[] = [];
  for (let i = 0; i < count; i++) words.push(pick(WORDS));
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

export function lorem(unit: LoremUnit, count: number, classic: boolean): string {
  const total = Math.max(1, Math.floor(count));
  if (unit === "words") {
    const words: string[] = [];
    for (let i = 0; i < total; i++) words.push(pick(WORDS));
    const text = words.join(" ");
    return text.charAt(0).toUpperCase() + text.slice(1) + ".";
  }
  if (unit === "sentences") {
    const list: string[] = [];
    for (let i = 0; i < total; i++) list.push(i === 0 && classic ? CLASSIC : sentence());
    return list.join(" ");
  }
  const paragraphs: string[] = [];
  for (let p = 0; p < total; p++) {
    const sentences: string[] = [];
    const amount = 3 + Math.floor(Math.random() * 3);
    for (let s = 0; s < amount; s++) sentences.push(p === 0 && s === 0 && classic ? CLASSIC : sentence());
    paragraphs.push(sentences.join(" "));
  }
  return paragraphs.join("\n\n");
}
