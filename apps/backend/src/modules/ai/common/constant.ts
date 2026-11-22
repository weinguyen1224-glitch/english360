export interface DatabaseColumnMeta {
  name: string;
  type: string;
}

export interface DatabaseRelationMeta {
  field: string;
  type: string;
  target: string;
}

export interface DatabaseTableMeta {
  table: string;
  columns: DatabaseColumnMeta[];
  relations: DatabaseRelationMeta[];
}

export interface DatabaseSchemaMeta {
  tables: DatabaseTableMeta[];
}
export interface CompactDatabaseSchemaMeta {
  tables: Record<string, { name: string; enum?: (string | number)[] }[]>;
  relations: { from: string; to: string }[];
}

export interface GeneratedPreviewResult {
  sql: string;
  explanation: string;
}

export interface GeneratedExerciseResult {
  noiDungPrompt: string;
  dapAnMongDoi: string;
}

export interface AiQueryRequest {
  question: string;
}

export interface AiQueryResponse {
  columns: string[];
  rows: unknown[][];
}
