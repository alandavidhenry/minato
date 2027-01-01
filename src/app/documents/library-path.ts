// Turns storage paths into the URLs and labels of a file library. A company
// library is rooted at its folder, which never appears in a URL. The full
// library at /documents has the root ''.
// Kept free of imports: client components use it, and the server's file rules
// pull in Node modules.
const SIGNED_RECORDS = 'Completed Forms'

/** The path as seen from the library root; '' is the root itself */
export function toRelativePath(path: string, rootPath = ''): string {
  if (!rootPath) return path
  if (path === rootPath) return ''
  return path.startsWith(`${rootPath}/`)
    ? path.slice(rootPath.length + 1)
    : path
}

export function folderUrl(
  path: string,
  basePath = '/documents',
  rootPath = ''
): string {
  const relative = toRelativePath(path, rootPath)
  return relative
    ? `${basePath}?path=${encodeURIComponent(relative)}`
    : basePath
}

export function viewUrl(
  path: string,
  basePath = '/documents',
  rootPath = ''
): string {
  return `${basePath}/view/${encodeURIComponent(toRelativePath(path, rootPath))}`
}

export interface FolderNode {
  name: string
  fullPath: string
  children?: FolderNode[]
}

export interface FolderTarget {
  path: string
  label: string
}

function findFolder(nodes: FolderNode[], path: string): FolderNode | undefined {
  for (const node of nodes) {
    if (node.fullPath === path) return node
    const found = findFolder(node.children ?? [], path)
    if (found) return found
  }
}

/**
 * Where something can be moved within a company library: the root and its
 * folders, without the signed records.
 */
export function companyMoveTargets(
  folders: FolderNode[],
  rootPath: string,
  rootLabel: string
): FolderTarget[] {
  const walk = (nodes: FolderNode[]): FolderTarget[] =>
    nodes
      .filter((node) => node.fullPath !== `${rootPath}/${SIGNED_RECORDS}`)
      .flatMap((node) => {
        const depth =
          toRelativePath(node.fullPath, rootPath).split('/').length - 1
        return [
          {
            path: node.fullPath,
            label: `${'│ '.repeat(depth)}${node.name}`
          },
          ...walk(node.children ?? [])
        ]
      })

  return [
    { path: rootPath, label: rootLabel },
    ...walk(findFolder(folders, rootPath)?.children ?? [])
  ]
}
