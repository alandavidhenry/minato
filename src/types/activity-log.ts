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
  IMPORT = 'import',
  SUPPORT_ACCESS = 'support_access',
  USER_CREATED = 'user_created',
  USER_INVITED = 'user_invited',
  USER_UPDATED = 'user_updated',
  USER_DEACTIVATED = 'user_deactivated',
  USER_REACTIVATED = 'user_reactivated'
}

export interface ActivityLog {
  id: string
  userId: string
  userName: string
  fileName: string
  activityType: ActivityType
  timestamp: string
  ipAddress?: string
  /** Company the activity concerns */
  companyId?: string | null
}
