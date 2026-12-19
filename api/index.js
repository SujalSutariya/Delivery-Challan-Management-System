// Catch app initialization errors, including missing environment variables or print assets.
let appPromise;
function getApp(){
 if(!appPromise)appPromise=import('../server/src/app.js').then(m=>m.default);
 return appPromise;
}
function json(res,status,data){
 res.statusCode=status;
 res.setHeader('Content-Type','application/json; charset=utf-8');
 res.setHeader('Cache-Control','no-store');
 res.end(JSON.stringify(data));
}
export default async function handler(req,res){
 try{
  const url=new URL(req.url,'http://internal.invalid');
  const routed=url.searchParams.get('spi_route');
  if(['/api','/api/index','/api/index.js'].includes(url.pathname)){
   if(!routed||!/^[-a-zA-Z0-9_]+(?:\/[-a-zA-Z0-9_]+)*$/.test(routed.replace(/^\//,'')))return json(res,404,{error:'API route not found'});
   url.pathname='/api/'+routed.replace(/^\//,'');
  }
  url.searchParams.delete('spi_route');
  req.url=url.pathname+url.search;
  const app=await getApp();
  return app(req,res);
 }catch(err){
  console.error('API initialization failed:',err?.code||err?.name||'UnknownError');
  if(!res.headersSent)return json(res,503,{error:'The server is temporarily unavailable. Please try again shortly.'});
  if(!res.writableEnded)res.destroy();
 }
}
