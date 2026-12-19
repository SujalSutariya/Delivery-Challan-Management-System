// All JSON API calls should use this helper. Binary downloads keep their own fetch.
export class ApiError extends Error {
  constructor(message, {status=0, retryable=false}={}) {
    super(message); this.name='ApiError'; this.status=status; this.retryable=retryable;
  }
}
const unavailable='The server is temporarily unavailable. Please try again shortly.';
function statusError(status, body) {
  if(status===401)return new ApiError(body?.error || 'Please sign in again.',{status});
  if(status===429)return new ApiError('Too many requests. Please wait a minute before trying again.',{status});
  if(status===404)return new ApiError(body?.error || 'The requested service or record could not be found.',{status});
  if(status>=500)return new ApiError(unavailable,{status,retryable:[502,503,504].includes(status)});
  return new ApiError(typeof body?.error==='string' && body.error ? body.error : 'The request could not be completed. Please check your details.',{status});
}
async function once(path, options, timeoutMs) {
  const controller=new AbortController();
  const upstream=options.signal;
  const cancel=()=>controller.abort(upstream.reason);
  if(upstream?.aborted)cancel();else upstream?.addEventListener('abort',cancel,{once:true});
  let timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;controller.abort();},timeoutMs);
  try {
    const r=await fetch(path,{credentials:'same-origin',...options,signal:controller.signal});
    let data=null;
    if(/(?:application\/json|\+json)(?:\s*;|$)/i.test(r.headers.get('content-type')||'')){
      try {data=await r.json();} catch(e) {
        if(controller.signal.aborted)throw e;
        if(!r.ok)throw statusError(r.status,null);
        throw new ApiError('The server returned an incomplete response. Please try again.',{status:r.status});
      }
    }
    if(!r.ok)throw statusError(r.status,data);
    if(data===null || typeof data!=='object')throw new ApiError('The server returned an unexpected response. Please try again.',{status:r.status});
    return data;
  } catch(e) {
    if(upstream?.aborted)throw upstream.reason || e;
    if(e instanceof ApiError)throw e;
    if(timedOut)throw new ApiError('The server is taking too long. Please try again.',{retryable:true});
    throw new ApiError('Connection interrupted. Check your internet connection and try again.',{retryable:true});
  } finally {
    clearTimeout(timer);upstream?.removeEventListener('abort',cancel);
  }
}
export async function requestJson(path, options={}, {timeoutMs=65000}={}) {
  const safe=(options.method||'GET').toUpperCase()==='GET';
  try {return await once(path,options,timeoutMs);}
  catch(e) {
    // Never automatically repeat a write, login, cancellation or finalization.
    if(!safe || !e.retryable || options.signal?.aborted)throw e;
    await new Promise(resolve=>setTimeout(resolve,400));
    if(options.signal?.aborted)throw options.signal.reason;
    return once(path,options,timeoutMs);
  }
}
