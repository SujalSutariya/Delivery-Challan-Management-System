import {verifyDeploymentDb} from './verifyDeploymentDb.js';
import Database from 'better-sqlite3';
const path=process.argv[2];
console.log(JSON.stringify(verifyDeploymentDb(path)));
const db=new Database(path,{readonly:true,fileMustExist:true});
try{if(!db.prepare("SELECT id FROM spi_users WHERE role='admin' AND active=1").get())throw Error('No active administrator; select your current database.');}finally{db.close();}
