import mysql, { type PoolConnection, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';
import { config } from './config.js';
export const pool = mysql.createPool({ ...config.db, connectionLimit:config.publicDemo?2:5,queueLimit:100,connectTimeout:10000, decimalNumbers: false, timezone: 'Z', dateStrings: true, charset: 'utf8mb4' });
// Driver timezone only controls conversion; SQL CURRENT_TIMESTAMP needs its own session timezone.
// Queue initialization before the first application query on each newly opened connection.
pool.on('connection', connection => { connection.query("SET time_zone = '+00:00'"); });
export type Connection = PoolConnection;
export type Row = RowDataPacket & Record<string, any>;
export async function rows(sql: string, values: any[] = [], connection?: Connection): Promise<Row[]> {
 const [r] = await (connection || pool).execute<Row[]>(sql, values); return r;
}
export async function execute(sql: string, values: any[] = [], connection?: Connection) {
 const [r] = await (connection || pool).execute<ResultSetHeader>(sql, values); return r;
}
export type IsolationLevel='REPEATABLE READ'|'READ COMMITTED';
export async function transaction<T>(work: (c: Connection) => Promise<T>,isolation:IsolationLevel='REPEATABLE READ'): Promise<T> {
 const c = await pool.getConnection();let begun=false;
 try {
  // Applies to this transaction only, not the next borrower of this pooled connection.
  await c.query(isolation==='READ COMMITTED'?'SET TRANSACTION ISOLATION LEVEL READ COMMITTED':'SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
  await c.beginTransaction();begun=true;const result=await work(c);await c.commit();begun=false;return result;
 } catch(e){if(begun){try{await c.rollback();}catch{/* Preserve original failure if the connection was lost. */}}throw e;}
 finally{c.release();}
}
export async function audit(c: Connection, user: number | null, action: string, type: string, id: number | null, detail: unknown) {
 await execute('INSERT INTO audit_events(user_id,action,entity_type,entity_id,detail) VALUES(?,?,?,?,?)', [user,action,type,id,JSON.stringify(detail)],c);
}
