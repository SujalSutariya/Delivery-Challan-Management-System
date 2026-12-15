// Run only with the entire SPI application stopped. Target is explicit to avoid cwd mistakes.
import Database from 'better-sqlite3';
import {resolve,dirname,join} from 'node:path';
import {realpathSync,rmSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {createConnection} from 'node:net';
import {validateDatabase,verifiedBackup} from './backupCore.js';
async function portBusy(port){return new Promise(resolve=>{const s=createConnection({host:'127.0.0.1',port});s.setTimeout(1200);s.once('connect',()=>{s.destroy();resolve(true)});s.once('error',()=>{s.destroy();resolve(false)});s.once('timeout',()=>{s.destroy();resolve(true)});});}
async function main(){
 const [sourceArg,targetArg,confirmation]=process.argv.slice(2);
 if(!sourceArg||!targetArg||confirmation!=='--confirm-restore')throw Error('Usage: node src/restoreBackup.js "backup.sqlite" "live.sqlite" --confirm-restore');
 if(await portBusy(Number(process.env.PORT||4000)))throw Error('API port is active. Stop the entire application first.');
 const source=realpathSync(resolve(sourceArg)),target=realpathSync(resolve(targetArg));
 if(source.toLowerCase()===target.toLowerCase())throw Error('Source and target must differ');
 const live=new Database(target,{fileMustExist:true});const stage=join(dirname(target),'restore-stage-'+randomUUID()+'.sqlite');
 let recovery;let safety;let applying=false;
 try{
  validateDatabase(source,live);validateDatabase(target,live);
  const floors=live.prepare('SELECT financial_year,MAX(n) AS n FROM (SELECT financial_year,last_number AS n FROM number_sequences UNION ALL SELECT financial_year,serial_number AS n FROM challans WHERE financial_year IS NOT NULL) GROUP BY financial_year').all();
  const src=new Database(source,{readonly:true,fileMustExist:true});try{await verifiedBackup(src,stage);}finally{src.close();}
  recovery=new Database(stage,{fileMustExist:true});
  // Preserve current numbering high-water marks, even when records after the backup are lost.
  recovery.transaction(()=>{const stmt=recovery.prepare('INSERT INTO number_sequences(financial_year,last_number) VALUES (?,?) ON CONFLICT(financial_year) DO UPDATE SET last_number=MAX(last_number,excluded.last_number)');for(const row of floors)stmt.run(row.financial_year,row.n);}).immediate();
  safety=join(dirname(target),'SPI-before-restore-'+randomUUID()+'.sqlite');await verifiedBackup(live,safety);console.log('Safety backup:',safety);
  const current=live.prepare('SELECT challan_number FROM challans WHERE challan_number IS NOT NULL').all();const contains=recovery.prepare('SELECT 1 FROM challans WHERE challan_number=?');const missing=current.filter(r=>!contains.get(r.challan_number));console.log('Issued records absent from selected backup:',missing.length);if(missing.length)console.log(missing.map(r=>r.challan_number).join(', '));
  live.close();applying=true;await recovery.backup(target);validateDatabase(target,recovery);console.log('Restore successful. Restart application and reconcile missing/changed records.');
 }catch(e){if(applying&&safety){console.error('Restore failed. Attempting rollback from:',safety);const safe=new Database(safety,{readonly:true,fileMustExist:true});try{await safe.backup(target);validateDatabase(target,safe);console.error('Rollback successful.');}finally{safe.close();}}throw e;}
 finally{if(live.open)live.close();if(recovery?.open)recovery.close();for(const suffix of ['','-wal','-shm','-journal'])rmSync(stage+suffix,{force:true});}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
