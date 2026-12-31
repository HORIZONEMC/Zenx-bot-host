import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,doc,getDocs,setDoc,deleteDoc,addDoc,serverTimestamp,query,orderBy,limit} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const db=()=>getFirestore(getApp());
const runtime='https://zenx-bot-host.onrender.com';
export function openWorkspace(uid,id,name){
 const root=document.getElementById('workspace');root.replaceChildren();root.hidden=false;
 const el=(tag,t)=>{const n=document.createElement(tag);n.textContent=t;return n};
 const status=el('p',''),list=el('div',''),editor=document.createElement('textarea');
 editor.rows=12;editor.style.width='100%';editor.placeholder='Select a file to edit';
 let current='';
 const col=()=>collection(db(),'bots',id,'files');
 const commands=()=>collection(db(),'bots',id,'commands');
 const cleanName=n=>String(n||'').split(/[\\/]/).pop().normalize('NFKC').trim().replace(/[^A-Za-z0-9_.-]/g,'_');
 const valid=n=>/^[A-Za-z0-9_.-]{1,100}$/.test(n)&&n!=='.'&&n!=='..';
 const save=async(n,content)=>{if(!valid(n))throw Error('Invalid filename');if(new TextEncoder().encode(content).length>100000)throw Error('Maximum 100 KB per file');await setDoc(doc(col(),n),{content});};
 const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=async()=>{try{await fn()}catch(e){status.textContent=e.message}};return b};
 const authHeader=async()=>{const user=getAuth(getApp()).currentUser;if(!user)throw Error('Sign in again');return {Authorization:'Bearer '+await user.getIdToken()}};
 const refresh=async()=>{list.replaceChildren();const snap=await getDocs(col());for(const d of snap.docs){list.append(button(d.id,async()=>{current=d.id;editor.value=d.data().content;status.textContent='Editing '+current}));}};
 const queue=async(action)=>{
  if(!uid)throw Error('Sign in again to continue.');
  await addDoc(commands(),{ownerId:uid,action,status:'queued',createdAt:serverTimestamp()});
  status.textContent=action.toUpperCase()+' request queued. Check bot status below for the worker result.';
  await refreshCommands();
 };
 const refreshCommands=async()=>{
  const snap=await getDocs(query(commands(),orderBy('createdAt','desc'),limit(8)));
  commandList.replaceChildren();
  if(snap.empty){commandList.textContent='No lifecycle requests yet.';return;}
  for(const d of snap.docs){const v=d.data();commandList.append(el('p',(v.action||'').toUpperCase()+' · '+v.status+(v.error?' · '+v.error:'')));}
 };
 const commandPanel=el('section','');
 const commandList=el('div','No lifecycle requests yet.');
 const tokenInput=document.createElement('input');tokenInput.type='password';tokenInput.autocomplete='off';tokenInput.placeholder='Paste Discord bot token here (never share it in chat)';
 const botStatus=el('p','Status: checking...');
 const refreshBotStatus=async()=>{
  try{const h=await authHeader();const r=await fetch(runtime+'/api/bots/'+encodeURIComponent(id)+'/status',{headers:h});const d=await r.json();if(!r.ok)throw Error(d.error||'Status unavailable');botStatus.textContent='Bot status: '+d.status+(d.detail?' · '+d.detail:'');}
  catch(e){botStatus.textContent='Bot status unavailable: '+e.message;}
 };
 const saveToken=button('Save token securely',async()=>{
  const token=tokenInput.value.trim();if(!token)throw Error('Paste your Discord bot token first');
  const h=await authHeader();const r=await fetch(runtime+'/api/bots/'+encodeURIComponent(id)+'/discord-token',{method:'POST',headers:{...h,'Content-Type':'application/json'},body:JSON.stringify({token})});
  const d=await r.json();if(!r.ok)throw Error(d.error||'Could not save token');
  tokenInput.value='';status.textContent='Discord token encrypted and saved. It will not be displayed again.';
 });
 commandPanel.append(el('h3','Discord bot connection'));
 commandPanel.append(el('p','This first version runs a trusted Discord connection template only. Uploaded JavaScript files are not executed.'));
 commandPanel.append(tokenInput,saveToken,el('p','Bot status'),botStatus,button('Refresh bot status',refreshBotStatus));
 commandPanel.append(el('h3','Bot controls'));
 commandPanel.append(el('p','Requests are processed by the separate Render background worker.'));
 const logList=el('div','No runtime logs yet.');
 const refreshLogs=async()=>{
  const snap=await getDocs(query(collection(db(),'bots',id,'logs'),orderBy('createdAt','desc'),limit(20)));
  logList.replaceChildren();
  if(snap.empty){logList.textContent='No runtime logs yet.';return;}
  for(const d of snap.docs){const v=d.data();const when=v.createdAt?.toDate?.()?.toLocaleString?.()||'';logList.append(el('p','['+(v.level||'info').toUpperCase()+'] '+(v.message||'')+(when?' · '+when:'')));}
 };
 commandPanel.append(button('▶ Start bot',()=>queue('start')),button('■ Stop bot',()=>queue('stop')),button('↻ Restart bot',()=>queue('restart')),el('h4','Recent requests'),commandList,button('Refresh requests',refreshCommands),el('h4','Runtime console'),logList,button('Refresh logs',refreshLogs));
 root.append(el('h2',name+' — Bot workspace'),commandPanel,el('h3','Cloud files'),el('p','Cloud text files · 100 KB per file. Do not upload tokens or passwords here.'));
 const input=document.createElement('input');input.type='file';input.accept='.js,.ts,.py,.json,.txt,.md,.yml,.yaml';
 input.onchange=async()=>{try{const f=input.files[0];if(!f)return;if(f.size>100000)throw Error('Maximum 100 KB per file');const filename=cleanName(f.name);if(!valid(filename))throw Error('Unsupported filename. Use letters, numbers, dot, dash or underscore.');await save(filename,await f.text());await refresh();status.textContent='Uploaded to cloud: '+filename;}catch(e){status.textContent=e.message}finally{input.value=''}};
 root.append(input,list,editor,button('Save file',async()=>{if(!current)throw Error('Select a file first');await save(current,editor.value);status.textContent='Saved to cloud'}),button('New file',async()=>{const raw=prompt('File name (e.g. index.js)');if(!raw)return;const n=cleanName(raw);if(!valid(n))throw Error('Unsupported filename. Use letters, numbers, dot, dash or underscore.');const snap=await getDocs(col());if(snap.docs.some(d=>d.id===n))throw Error('File already exists');await save(n,'');current=n;editor.value='';await refresh();status.textContent='Created '+n}),button('Delete selected',async()=>{if(!current||!confirm('Delete '+current+'?'))return;await deleteDoc(doc(col(),current));current='';editor.value='';await refresh();status.textContent='Deleted'}),status,button('Close workspace',()=>{root.hidden=true;root.replaceChildren()}));
 refresh().catch(e=>status.textContent=e.message);
 refreshCommands().catch(e=>status.textContent=e.message);
 refreshLogs().catch(e=>status.textContent=e.message);
 refreshBotStatus();
}
