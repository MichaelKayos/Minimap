export function externalPaths<T>(data: { files: ArrayLike<T> } | null, path: (file: T) => string): string[] {
  return Array.from(data?.files ?? [], path).filter(Boolean)
}
export function folderOf(entry: string, folder: boolean) {
  return folder ? entry : entry.slice(0, Math.max(0, entry.lastIndexOf('/')))
}
