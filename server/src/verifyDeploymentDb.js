import Database from 'better-sqlite3';
import { existsSync, statSync } from 'node:fs';
import { isAbsolute } from 'node:path';
export function verifyDeploymentDb(file) {
  if(typeof file!=='string'||!isAbsolute(file)||!existsSync(file)||!statSync(file).isFile()) throw Error('Existing absolute database path required. No new database will be created.');
  const db=new Database(file,{readonly:true,fileMustExist:true});
  try {
    if(db.pragma('quick_check',{simple:true})!=='ok') throw Error('Database quick_check failed');
    const tables=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>x.name));
    for(const t of ['settings','customers','customer_addresses','products','number_sequences','challans','challan_items','challan_revisions','audit_events']) if(!tables.has(t)) throw Error('Missing table: '+t);
    return {challans:db.prepare('SELECT COUNT(*) AS n FROM challans').get().n, customers:db.prepare('SELECT COUNT(*) AS n FROM customers').get().n, products:db.prepare('SELECT COUNT(*) AS n FROM products').get().n};
  } finally {db.close();}
}
