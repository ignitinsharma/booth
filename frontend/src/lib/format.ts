/** "1 open issue", "3 open issues", plural(2, "person", "people") */
export function plural(n: number, word: string, many = `${word}s`) {
  return `${n} ${n === 1 ? word : many}`;
}
