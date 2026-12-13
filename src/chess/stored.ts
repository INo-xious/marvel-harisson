// A full page reload may read a legal move list. When storage is denied,
// a visit to the article demo can still continue in the reading room.
const key = 'willow.brook.chess.1'
let temporary: string | undefined

export function storedGame() {
  if (temporary !== undefined) return temporary
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
export function saveGame(data: string) {
  try {
    localStorage.setItem(key, data)
    temporary = undefined
  } catch {
    temporary = data
  }
}
