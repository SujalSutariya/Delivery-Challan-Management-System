import {registerAuthRoutes} from './authRoutes.js';
import { registerBackupRoutes } from './backupRoutes.js';
import { registerSettingsRoutes } from './settingsRoutes.js';
import express from 'express';
import cors from 'cors';
import { db, getSettings, nextPreview } from './database.js';

import { getChallan, saveChallan } from './challans.js';
import { registerMasterRoutes } from './masterRoutes.js';
import { registerReportRoutes } from './reportRoutes.js';
import { registerHistoryRoutes } from './historyRoutes.js';
import { registerPrintRoutes } from './printRoutes.js';
import {
    lanGuard,
    registerLanFrontend,
    startSpiServer
} from './lanProduction.js';
const app = express();
app.disable('x-powered-by');
app.use(lanGuard);
app.use(cors({
    origin: [
        'http://127.0.0.1:5175',
        'http://localhost:5175'
    ],
    credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (_req,res)=>res.json({ok:true,service:'SPI Delivery Challan API'}));
registerAuthRoutes(app);
app.get('/api/settings', (_req,res)=>res.json(getSettings()));
app.get('/api/challans/next-preview', (req,res)=>{const d=req.query.date ? new Date(String(req.query.date)+'T12:00:00') : new Date(); if(isNaN(d.getTime()))return res.status(400).json({error:'Invalid date'});res.json(nextPreview(d));});
app.get('/api/dashboard', (_req,res)=>{
 const total=db.prepare("SELECT COUNT(*) AS count FROM challans WHERE status <> 'draft'").get().count;
 const today=db.prepare("SELECT COUNT(*) AS count FROM challans WHERE status IN ('pending','completed') AND date=date('now','localtime')").get().count;
 const month=db.prepare("SELECT COUNT(*) AS count FROM challans WHERE status IN ('pending','completed') AND substr(date,1,7)=strftime('%Y-%m','now','localtime')").get().count;
 const pending=db.prepare("SELECT COUNT(*) AS count FROM challans WHERE status='pending'").get().count;
 const completed=db.prepare("SELECT COUNT(*) AS count FROM challans WHERE status='completed'").get().count;
 const recent=db.prepare("SELECT id,challan_number,date,customer_name,status FROM challans WHERE status <> 'draft' ORDER BY id DESC LIMIT 8").all();
 res.json({total,today,month,pending,completed,recent});
});
app.get('/api/challans', (req,res)=>{
 const search=String(req.query.search || '').trim().slice(0,100);
 const results=db.prepare(`SELECT id,challan_number,date,customer_name,vehicle_number,status
 FROM challans WHERE challan_number LIKE ? OR customer_name LIKE ? OR vehicle_number LIKE ?
 OR date LIKE ? ORDER BY id DESC LIMIT 100`)
 .all(...Array(4).fill(`%${search}%`));
 res.json(results);
});
registerBackupRoutes(app);
registerSettingsRoutes(app);
registerReportRoutes(app);
registerHistoryRoutes(app);
registerMasterRoutes(app);
registerPrintRoutes(app);
app.get('/api/challans/:id', (req,res)=>res.json(getChallan(Number(req.params.id))));
app.post('/api/challans', (req,res)=>res.json(saveChallan.immediate(req.body)));
registerLanFrontend(app);
app.use((err,_req,res,_next)=>{
 console.error(err);
 res.status(err.status || 500).json({error:err.status ? err.message : 'Unexpected server error'});
});
const PORT=Number(process.env.PORT || 4000);
startSpiServer(app, PORT);
