/** `plural(1, 'error')` → `1 error`, `plural(3, 'error')` → `3 errors`. */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
