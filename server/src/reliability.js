// Keep operational checks read-only. Never modify the production schema at runtime.
const tables=['challans','challan_items','challan_revisions','customers','customer_addresses','products','number_sequences','settings','save_requests','audit_events','spi_users','spi_sessions','spi_login_limits'];
const unavailable='The server is temporarily unavailable. Please try again shortly.';
export function apiErrorHandler(err, _req, res, next) {
  if(res.headersSent)return next(err);
  console.error('Request failed:',err?.code || err?.type || err?.name || 'UnknownError');
  const code=String(err?.code||'');
  if(err?.type==='entity.parse.failed')return res.status(400).json({error:'Invalid request data.'});
  if(err?.type==='entity.too.large')return res.status(413).json({error:'Request too large. Reduce the number of items and try again.'});
  if(['55P03','40001','40P01','57014'].includes(code))return res.status(409).json({error:'The database is busy. Please retry without changing your form.'});
  if(code==='23505')return res.status(409).json({error:'A conflicting record already exists. Refresh the record and check before retrying.'});
  if(code.startsWith('08') || ['ECONNRESET','ECONNREFUSED','ETIMEDOUT','ENOTFOUND','EAI_AGAIN','57P01','57P02','57P03','53300','42P01','42703'].includes(code))return res.status(503).json({error:unavailable});
  const status=Number(err?.status||err?.statusCode);
  if(Number.isInteger(status)&&status>=400&&status<500)return res.status(status).json({error:typeof err.message==='string'?err.message:'Request failed.'});
  return res.status(status===503?503:500).json({error:unavailable});
}
export function readinessHandler(db){
 return async (_req,res)=>{
  try {
    // Fixed table names; no user input. This checks connectivity and known schema objects.
    const row=await db.prepare('SELECT '+tables.map(t=>"to_regclass('public."+t+"') IS NOT NULL AS "+t).join(', ')).get();
    const missing=tables.filter(t=>row?.[t]!==true);
    if(missing.length){console.error('Readiness missing tables:',missing.join(','));return res.status(503).json({ok:false,error:unavailable});}
    const admin=await db.prepare("SELECT EXISTS(SELECT 1 FROM spi_users WHERE role='admin' AND active=1) AS ready").get();
    if(!admin?.ready){console.error('Readiness: no active administrator');return res.status(503).json({ok:false,error:unavailable});}
    return res.json({ok:true,service:'SPI Delivery Challan API',storage:'postgresql'});
  } catch(err) {
    console.error('Readiness failed:',err?.code||err?.name||'UnknownError');
    return res.status(503).json({ok:false,error:unavailable});
  }
 };
}
