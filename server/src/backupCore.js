import Database from 'better-sqlite3';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
export const requiredTables=['settings','customers','customer_addresses','products','number_sequences','challans','challan_items','challan_revisions','audit_events'];
export function validateDatabase(file, reference){
 const check=new Database(file,{readonly:true,fileMustExist:true});
 try{
  check.pragma('trusted_schema = OFF');
  const result=check.pragma('integrity_check',{simple:true});
  if(result!=='ok'||check.pragma('foreign_key_check').length)throw Error('Database integrity or foreign key check failed');
  const tables=new Set(check.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name));
  for(const table of requiredTables){
   if(!tables.has(table))throw Error('Missing SPI table: '+table);
   if(reference){const a=check.pragma(`table_info(${table})`).map(r=>r.name+':'+r.type);const b=reference.pragma(`table_info(${table})`).map(r=>r.name+':'+r.type);if(JSON.stringify(a)!==JSON.stringify(b))throw Error('Incompatible schema: '+table);}
  }
  return {challans:check.prepare('SELECT COUNT(*) AS n FROM challans').get().n};
 }finally{check.close();}
}
export async function verifiedBackup(source,destination){
 if(existsSync(destination))throw Error('Backup destination already exists');
 mkdirSync(dirname(destination),{recursive:true});
 const temp=destination+'.partial-'+randomUUID();
 try{await source.backup(temp);const info=validateDatabase(temp,source);renameSync(temp,destination);return info;}
 finally{for(const suffix of ['','-wal','-shm','-journal'])rmSync(temp+suffix,{force:true});}
}
