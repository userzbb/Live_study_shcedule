// node:sqlite 类型声明（@types/node@20 尚未包含，Node 22.5+ 内置）
// 仅声明本项目用到的 API 子集；运行时不参与（纯类型）。

declare module 'node:sqlite' {
  export interface StatementResultingChanges {
    /** Number of rows changed/inserted/deleted (may be bigint) */
    changes: number | bigint
    /** Row id of the last inserted row (may be bigint) */
    lastInsertRowid: number | bigint
  }

  export class StatementSync {
    run(...params: unknown[]): StatementResultingChanges
    get(...params: unknown[]): unknown
    all(...params: unknown[]): unknown[]
  }

  export interface DatabaseSyncOptions {
    open?: boolean
    readOnly?: boolean
    enableForeignKeyConstraints?: boolean
    enableDoubleQuotedStringLiterals?: boolean
    allowExtension?: boolean
    timeout?: number
  }

  export class DatabaseSync {
    constructor(path: string, options?: DatabaseSyncOptions)
    exec(sql: string): void
    prepare(sql: string): StatementSync
    close(): void
  }
}
