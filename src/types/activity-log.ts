// Shared activity-log types. Kept free of server imports so client components
// can use them without pulling in the database client (see activity-logger.ts).
export enum ActivityType {
  VIEW = 'view',
  DOWNLOAD = 'download',
  UPLOAD = 'upload',
  NEW_VERSION = 'new_version',
  RENAME = 'rename',
  DELETE = 'delete',
  MOVE = 'move',
  IMPORT = 'import'
}

export interface ActivityLog {
  id: string
  userId: string
  userName: string
  fileName: string
  activityType: ActivityType
  timestamp: string
  ipAddress?: string
}
