import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { DatabaseSchemaMeta, DatabaseTableMeta } from "../common/constant";

@Injectable()
export class SchemaService {
  constructor(private readonly dataSource: DataSource) {}
  getRawSchema(): DatabaseSchemaMeta {
    const tables: DatabaseTableMeta[] = this.dataSource.entityMetadatas.map(
      (meta) => {
        const columns = meta.columns.map((column) => ({
          name: column.propertyName,
          type:
            typeof column.type === "string"
              ? column.type
              : column.type?.name || "unknown",

          enumValues: column.enum ?? undefined, // <--- LẤY ENUM Ở ĐÂY

          isNullable: column.isNullable,
          isPrimary: column.isPrimary,
          isGenerated: column.isGenerated,
        }));

        const relations = meta.relations.map((relation) => ({
          field: relation.propertyName,
          type: relation.relationType,
          target: relation.inverseEntityMetadata.tableName,
        }));

        return {
          table: meta.tableName,
          columns,
          relations,
        };
      },
    );

    return { tables };
  }

  /**
   * Schema nén
   */
  getCompactSchema() {
    const compactTables: Record<
      string,
      { name: string; enum?: (string | number)[] }[]
    > = {};
    const compactRelations: { from: string; to: string }[] = [];
    const tablesNotToInclude = ["file", "user"];
    const columnsNotToInclude = ["password", "id"];

    for (const meta of this.dataSource.entityMetadatas) {
      const tableName = meta.tableName;
      const columns = meta.columns
        .filter((col) => !columnsNotToInclude.includes(col.propertyName))
        .map((col) => ({
          name: col.propertyName,
          enum: col.enum ?? undefined,
        }));
      if (!tablesNotToInclude.includes(tableName))
        compactTables[tableName] = columns;
      for (const relation of meta.relations) {
        if (
          !tablesNotToInclude.includes(relation.inverseEntityMetadata.tableName)
        ) {
          compactRelations.push({
            from: `${tableName}.${relation.propertyName}`,
            to: `${relation.inverseEntityMetadata.tableName}`,
          });
        }
      }
    }

    return {
      tables: compactTables,
      relations: compactRelations,
    };
  }
}
