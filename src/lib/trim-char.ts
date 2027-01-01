/**
 * Removes a character from both ends. A loop, because a pattern such as /-+$/
 * takes very long on user text with many repeats of the character.
 */
export function trimChar(value: string, char: string): string {
  let start = 0
  let end = value.length
  while (start < end && value[start] === char) start++
  while (end > start && value[end - 1] === char) end--
  return value.slice(start, end)
}
