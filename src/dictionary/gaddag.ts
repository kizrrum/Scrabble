import { INITIAL_RUSSIAN_WORDS } from './russianWords';
// @ts-ignore
import wordsText from '../assets/words.txt?raw';

export class GaddagNode {
  children: Record<string, GaddagNode> = {};
  isEnd: boolean = false;
}

export class Gaddag {
  root: GaddagNode = new GaddagNode();
  readonly SEP: string = '>';
  private wordSet: Set<string> = new Set();
  private wordsByLengthMap: Map<number, string[]> = new Map();

  constructor() {
    this.init();
  }

  private init() {
    for (const w of INITIAL_RUSSIAN_WORDS) {
      this.addWord(w);
    }
    if (wordsText) {
      this.loadFromText(wordsText);
    }
  }

  public loadFromText(text: string): void {
    const lines = text.split(/\r?\n/);
    const BANNED_2_LETTER = new Set([
      'су', 'га', 'ер', 'за', 'ир', 'ли', 'ля', 'ма', 'ми', 'му',
      'ни', 'но', 'ох', 'пе', 'пи', 'ро', 'та', 'то', 'уд', 'ут',
      'фи', 'хи', 'шу', 'юз', 'юр', 'юс', 'ют', 'яс', 'аи', 'ар', 'ас'
    ]);
    for (const line of lines) {
      const word = line.trim().toLowerCase();
      if (word.length === 2 && BANNED_2_LETTER.has(word)) continue;
      if (word.length >= 2 && /^[а-яёА-ЯЁ\-]+$/i.test(word)) {
        this.addWord(word);
      }
    }
  }

  addWord(word: string): void {
    const w = word.toLowerCase().trim();
    if (w.length < 2) return;

    this.addSingleWord(w);
    if (w.includes('ё')) {
      this.addSingleWord(w.replace(/ё/g, 'е'));
    }
  }

  private addSingleWord(w: string): void {
    if (this.wordSet.has(w)) return;

    this.wordSet.add(w);

    const len = w.length;
    if (!this.wordsByLengthMap.has(len)) {
      this.wordsByLengthMap.set(len, []);
    }
    this.wordsByLengthMap.get(len)!.push(w.toUpperCase());

    for (let i = 1; i <= w.length; i++) {
      const prefix = w.slice(0, i).split('').reverse().join('');
      const suffix = w.slice(i);
      this.insertPath(prefix + this.SEP + suffix);
    }
  }

  getWordsOfLength(len: number): string[] {
    return this.wordsByLengthMap.get(len) || [];
  }

  private insertPath(path: string): void {
    let node = this.root;
    for (const ch of path) {
      if (!node.children[ch]) {
        node.children[ch] = new GaddagNode();
      }
      node = node.children[ch];
    }
    node.isEnd = true;
  }

  hasWord(word: string): boolean {
    const w = word.toLowerCase().trim();
    return this.wordSet.has(w);
  }

  getAllWords(): string[] {
    return Array.from(this.wordSet);
  }

  findWordsWithRack(rackStr: string, extraLetters: string[] = []): string[] {
    const rack = rackStr.toLowerCase().split('');
    const available = [...rack, ...extraLetters.map(l => l.toLowerCase())];
    const validWords: string[] = [];

    for (const word of this.wordSet) {
      if (word.length > available.length) continue;
      const pool = [...available];
      let match = true;
      for (const char of word) {
        const idx = pool.indexOf(char);
        if (idx !== -1) {
          pool.splice(idx, 1);
        } else {
          const starIdx = pool.indexOf('*');
          if (starIdx !== -1) {
            pool.splice(starIdx, 1);
          } else {
            match = false;
            break;
          }
        }
      }
      if (match) {
        validWords.push(word.toUpperCase());
      }
    }

    return validWords.sort((a, b) => b.length - a.length);
  }
}

export const defaultDictionary = new Gaddag();

