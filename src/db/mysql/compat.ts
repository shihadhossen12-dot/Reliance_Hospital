import { eq, inArray } from 'drizzle-orm';
import { mysqlDb } from './index.ts';

function primaryKeyColumn(table: any): any {
  return table.id;
}

function wrapTransactionDb(tx: any): any {
  const compat: any = {
    select: (...args: any[]) => tx.select(...args),
    insert: (table: any) => makeInsert(table, tx),
    update: (table: any) => makeUpdate(table, tx),
    delete: (table: any) => makeDelete(table, tx),
  };
  return compat;
}

function makeInsert(table: any, db: any) {
  let values: any;
  let conflict: 'none' | 'update' | undefined;
  let conflictSet: any;
  const builder: any = {
    values(nextValues: any) {
      values = nextValues;
      return builder;
    },
    onDuplicateKeyUpdate(config: any) {
      conflict = 'update';
      conflictSet = config.set;
      return builder;
    },
    ignore() {
      conflict = 'none';
      return builder;
    },
    async returning() {
      const base = conflict === 'none' ? db.insert(table).ignore() : db.insert(table);
      let query = base.values(values);
      if (conflict === 'update') query = query.onDuplicateKeyUpdate({ set: conflictSet });
      const ids = await query.$returningId();
      const idColumn = primaryKeyColumn(table);
      const idValues = ids.map((row: any) => row.id).filter((id: any) => id !== undefined && id !== null);
      if (idValues.length === 0) return [];
      return db.select().from(table).where(inArray(idColumn, idValues));
    },
    then(resolve: any, reject: any) {
      const base = conflict === 'none' ? db.insert(table).ignore() : db.insert(table);
      let query = base.values(values);
      if (conflict === 'update') query = query.onDuplicateKeyUpdate({ set: conflictSet });
      return Promise.resolve(query).then(resolve, reject);
    },
  };
  return builder;
}

function makeUpdate(table: any, db: any) {
  let setValues: any;
  let whereValue: any;
  const idColumn = primaryKeyColumn(table);
  const builder: any = {
    set(values: any) {
      setValues = values;
      return builder;
    },
    where(where: any) {
      whereValue = where;
      return builder;
    },
    async returning() {
      const before = await db.select({ id: idColumn }).from(table).where(whereValue);
      await db.update(table).set(setValues).where(whereValue);
      const ids = before.map((row: any) => row.id).filter((id: any) => id !== undefined && id !== null);
      if (ids.length === 0) return [];
      return db.select().from(table).where(inArray(idColumn, ids));
    },
    then(resolve: any, reject: any) {
      return Promise.resolve(db.update(table).set(setValues).where(whereValue)).then(resolve, reject);
    },
  };
  return builder;
}

function makeDelete(table: any, db: any) {
  let whereValue: any;
  const builder: any = {
    where(where: any) {
      whereValue = where;
      return builder;
    },
    then(resolve: any, reject: any) {
      return Promise.resolve(db.delete(table).where(whereValue)).then(resolve, reject);
    },
  };
  return builder;
}

export const mysqlCompatDb = {
  select: mysqlDb.select.bind(mysqlDb),
  insert: (table: any) => makeInsert(table, mysqlDb),
  update: (table: any) => makeUpdate(table, mysqlDb),
  delete: (table: any) => makeDelete(table, mysqlDb),
  execute: (...args: any[]) => (mysqlDb as any).execute(...args),
  transaction: async (callback: (tx: any) => any) =>
    mysqlDb.transaction(async (tx) => callback(wrapTransactionDb(tx))),
};
