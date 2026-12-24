(()=>{
const ui=$('cloudState'),versions=$('versions'),connect=$('connect'),client=$('clientId')
const scope='https://www.googleapis.com/auth/drive.file',base='https://www.googleapis.com/drive/v3/',prefix='ereny-v2:'+location.pathname.replace(/index.html$/,'')
const get=k=>localStorage.getItem(prefix+k),set=(k,v)=>localStorage.setItem(prefix+k,v)
let token='',expiry=0,busy=false,again=false,account='',files=[],ready=false,epoch=0,show=false
const say=t=>ui.textContent=t
const rev=r=>r.rev||'legacy-'+r.time
const key=r=>r.id+':'+rev(r)
const categories=Array.from(category.options,o=>o.value)
client.value=get('client')||window.DRIVE_CLIENT_ID||''
function buttons(){
 connect.hidden=!!token
 for(const id of ['syncNow','historyBtn','disconnect'])$(id).hidden=!token
}
function reset(){
 epoch++;token='';files=[];account='';show=false;versions.replaceChildren();buttons()
 say('Local only · '+data.length+' entries. Connect to back up changes.')
}
function setup(){
 if(!client.value.trim())return
 if(window.google?.accounts?.oauth2)return
 const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client'
 s.onerror=()=>say('Google sign-in unavailable. Check your connection and retry.')
 document.head.append(s)
}
$('setClient').onclick=()=>{
 if(!/^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(client.value.trim()))return say('Enter the web client ID ending in .apps.googleusercontent.com')
 reset();set('client',client.value.trim());setup();say('ID saved. Tap Connect Drive.')
}
connect.onclick=()=>{
 const id=get('client')||window.DRIVE_CLIENT_ID
 if(!id){client.parentElement.open=true;client.focus();return say('Save your OAuth client ID first.')}
 if(!window.google?.accounts?.oauth2){setup();return say('Loading Google sign-in. Tap Connect again in a moment.')}
 const n=++epoch
 google.accounts.oauth2.initTokenClient({client_id:id,scope,include_granted_scopes:false,
 error_callback:()=>say('Sign-in closed. Entries remain local.'),
 callback:async res=>{
 if(n!==epoch)return
 if(!res.access_token)return say('Permission not granted. Local only.')
 token=res.access_token;expiry=Date.now()+Number(res.expires_in)*1000-30000
 try{
 const u=(await api('about?fields=user(emailAddress,permissionId)')).user
 if(n!==epoch)return
 if(!u.permissionId||!u.emailAddress)throw Error('Unable to identify Drive account.')
 if(get('owner')&&get('owner')!==u.permissionId)throw Error('Different account. Reconnect with the original account.')
 if(!get('owner')&&!confirm('Back up all local entries and photos to '+u.emailAddress+'? This browser will be paired with this account.'))return reset()
 set('owner',u.permissionId);account=u.emailAddress;buttons();sync()
 }catch(e){if(n===epoch){reset();say(e.message)}}
 }}).requestAccessToken({prompt:'select_account'})
}
async function api(path,options={}){
 const n=epoch
 if(!token||Date.now()>=expiry){reset();throw Error('Session ended. Reconnect Drive.')}
 const url=path.startsWith('upload/')?'https://www.googleapis.com/'+path:base+path
 const res=await fetch(url,{...options,signal:AbortSignal.timeout(90000),headers:{Authorization:'Bearer '+token,...options.headers}})
 if(n!==epoch)throw Error('Disconnected')
 if(res.status===401){reset();throw Error('Reconnect Drive to resume.')}
 if(!res.ok)throw Error('Drive error '+res.status+'. Check permissions and storage, then retry.')
 return res.json()
}
async function catalog(){
 let all=[],pageToken=''
 do{
 const params=new URLSearchParams({q:"trashed=false and appProperties has { key='book' and value='ereny2' }",fields:'nextPageToken,files(id,name,appProperties,createdTime)',pageSize:'1000',spaces:'drive'})
 if(pageToken)params.set('pageToken',pageToken)
 const p=await api('files?'+params);all.push(...p.files);pageToken=p.nextPageToken
 }while(pageToken)
 return all
}
async function folder(code,name,parent){
 const found=files.find(f=>f.appProperties.folder===code)
 if(found)return found.id
 const file=await api('files?fields=id,appProperties',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,mimeType:'application/vnd.google-apps.folder',parents:parent?[parent]:undefined,appProperties:{book:'ereny2',folder:code}})})
 files.push(file);return file.id
}
async function upload(r,parent){
 const boundary='ereny'+crypto.randomUUID()
 const meta={name:r.title.slice(0,90)+' · '+new Date(r.time).toISOString().slice(0,16).replace('T',' ')+'.json',parents:[parent],appProperties:{book:'ereny2',entry:r.id,version:rev(r),stamp:String(r.time)}}
 const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify(meta),'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n',JSON.stringify([r]),'\r\n--'+boundary+'--\r\n'],{type:'multipart/related; boundary='+boundary})
 return api('upload/drive/v3/files?uploadType=multipart&fields=id,name,appProperties,createdTime',{method:'POST',body})
}
function history(){
 versions.replaceChildren()
 if(!show)return
 el(versions,'h2','Drive versions')
 el(versions,'aside','Restore missing entries or open an older version as a separate copy. Times use the writing device’s clock.')
 const seen=new Set()
 for(const f of files.filter(f=>f.appProperties.entry).sort((a,b)=>+b.appProperties.stamp- +a.appProperties.stamp)){
 const p=f.appProperties,k=p.entry+':'+p.version
 if(seen.has(k))continue
 seen.add(k)
 const row=el(versions,'section');el(row,'div',f.name).dir='auto'
 if(data.some(r=>key(r)===k)){el(row,'aside','On this device');continue}
 const exists=data.some(r=>r.id===p.entry)
 const button=el(row,'button',exists?'Restore as copy':'Restore')
 button.onclick=async()=>{
 button.disabled=true
 try{
 const [r]=await api('files/'+encodeURIComponent(f.id)+'?alt=media')
 if(!account||r.id!==p.entry||rev(r)!==p.version||typeof r.title!=='string'||!Array.isArray(r.images)||!r.images.every(s=>/^data:image\/jpeg;base64,/.test(s)))throw Error('Invalid entry')
 if(data.some(a=>key(a)===k))return history()
 if(data.some(a=>a.id===r.id)){r.id=crypto.randomUUID();r.rev=crypto.randomUUID();r.title+=' (restored)'}
 const tx=db.transaction('entries','readwrite');tx.objectStore('entries').add(r);tx.oncomplete=loadEntries;tx.onabort=()=>say('Restore failed. Check space or refresh.')
 }catch(e){say(e.message);button.disabled=false}
 }
 }
 if(!seen.size)el(versions,'p','No Drive versions found.')
}
async function sync(){
 if(!account||!ready)return
 if(busy){again=true;return}
 if(!navigator.onLine)return say('Offline. Changes saved locally. Reconnect to resume.')
 busy=true;const n=epoch
 try{
 say('Checking Drive…')
 const all=await catalog()
 if(n!==epoch)return
 files=all
 const known=new Set(files.map(f=>f.appProperties.entry+':'+f.appProperties.version))
 const pending=data.filter(r=>!known.has(key(r)))
 if(pending.length){
 const root=await folder('root','Ereny’s Notebook')
 for(const [i,r] of pending.entries()){
 if(n!==epoch)return
 say('Backing up '+(i+1)+' of '+pending.length+'…')
 const cat=categories.includes(r.cat)?r.cat:'Personal'
 const parent=await folder('cat-'+cat,cat,root)
 if(n!==epoch)return
 files.push(await upload(r,parent))
 }}
 if(n!==epoch)return
 history();say(account+' · Backup checked at '+new Date().toLocaleTimeString()+'. '+data.length+' local entries. Use Restore from Drive for other versions.')
 }catch(e){if(n===epoch)say('Backup incomplete. '+e.message+' Local data retained.')}
 finally{busy=false;if(again){again=false;sync()}}
}
localChanged=()=>{ready=true;if(account)sync();else say('Local only · '+data.length+' entries. Connect Drive to back up or restore.')}
$('syncNow').onclick=sync
$('disconnect').onclick=reset
$('historyBtn').onclick=()=>{show=!show;history();if(show)sync()}
window.addEventListener('online',()=>{setup();sync()})
window.addEventListener('offline',()=>{if(account)say('Offline · local only until reconnected.')})
setInterval(()=>{if(account&&Date.now()>=expiry)reset()},15000)
buttons();setup()
})()
