export interface LetterInfo {
  letter: string;
  points: number;
  freq: number;
}

export const RUSSIAN_LETTERS: LetterInfo[] = [
  { letter: "А", points: 1, freq: 10 },
  { letter: "Б", points: 3, freq: 3 },
  { letter: "В", points: 2, freq: 5 },
  { letter: "Г", points: 3, freq: 3 },
  { letter: "Д", points: 2, freq: 5 },
  { letter: "Е", points: 1, freq: 9 },
  { letter: "Ё", points: 3, freq: 1 },
  { letter: "Ж", points: 5, freq: 2 },
  { letter: "З", points: 5, freq: 2 },
  { letter: "И", points: 1, freq: 8 },
  { letter: "Й", points: 2, freq: 4 },
  { letter: "К", points: 2, freq: 6 },
  { letter: "Л", points: 2, freq: 4 },
  { letter: "М", points: 2, freq: 5 },
  { letter: "Н", points: 1, freq: 8 },
  { letter: "О", points: 1, freq: 10 },
  { letter: "П", points: 2, freq: 6 },
  { letter: "Р", points: 2, freq: 6 },
  { letter: "С", points: 2, freq: 6 },
  { letter: "Т", points: 2, freq: 5 },
  { letter: "У", points: 3, freq: 3 },
  { letter: "Ф", points: 10, freq: 1 },
  { letter: "Х", points: 5, freq: 2 },
  { letter: "Ц", points: 10, freq: 1 },
  { letter: "Ч", points: 5, freq: 2 },
  { letter: "Ш", points: 10, freq: 1 },
  { letter: "Щ", points: 10, freq: 1 },
  { letter: "Ъ", points: 10, freq: 1 },
  { letter: "Ы", points: 5, freq: 2 },
  { letter: "Ь", points: 5, freq: 2 },
  { letter: "Э", points: 10, freq: 1 },
  { letter: "Ю", points: 10, freq: 1 },
  { letter: "Я", points: 3, freq: 3 }
];

export function getLetterPoints(letter: string): number {
  const info = RUSSIAN_LETTERS.find(l => l.letter.toUpperCase() === letter.toUpperCase());
  return info ? info.points : 1;
}

export function buildLetterBag(): Array<{ id: string; letter: string; points: number }> {
  const bag: Array<{ id: string; letter: string; points: number }> = [];
  let counter = 0;
  for (const item of RUSSIAN_LETTERS) {
    for (let i = 0; i < item.freq; i++) {
      bag.push({
        id: `tile-${counter++}`,
        letter: item.letter,
        points: item.points
      });
    }
  }
  // Shuffle bag (Fisher-Yates)
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}
