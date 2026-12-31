import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getFirestore,collection,doc,getDocs,setDoc,deleteDoc,addDoc,serverTimestamp,query,orderBy,limit} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const db=()=>getFirestore(getApp());
export function openWorkspace(uid,id,name){
 const root=document.getElementById('workspace');root.replaceChildren();root.hidden=false;
 const el=(tag,t)=>{const n=document.createElement(tag);n.textContent=t;return n};
 const status=el('p',''),list=el('div',''),editor=document.createElement('textarea');
 editor.rows=12;editor.style.width='100%';editor.placeholder='Select a file to edit';
 let current='';const col=()=>collection(db(),'bots',id,'files');
 const commands=()=>collection(db(),'bots',id,'commands');
 const valid=n=>/^[-\\w.]{1,100}$/.test(n)&&n!=='.'&&n!=='..';
 const save=async(n,content)=>{if(!valid(n))throw Error('Invalid filename');if(new TextEncoder().encode(content).length>100000)throw Error('Maximum 100 KB per file');await setDoc(doc(col(),n),{content});};
 const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=async()=>{try{await fn()}catch(e){status.textContent=e.message}};return b};
 const refresh=async()=>{list.replaceChildren();const snap=await getDocs(col());for(const d of snap.docs){list.append(button(d.id,async()=>{current=d.id;editor.value=d.data().content;status.textContent='Editing '+current}));}};
 const queue=async(action)=>{
  if(!uid)throw Error('Sign in again to continue.');
  await addDoc(commands(),{ownerId:uid,action,status:'queued',createdAt:serverTimestamp()});
  status.textContent=action.toUpperCase()+' request queued. Execution worker is not connected yet; the bot has NOT started.';
  await refreshCommands();
 };
 const commandPanel=el('section','');
 const commandList=el('div','No lifecycle requests yet.');
 const refreshCommands=async()=>{
  const snap=await getDocs(query(commands(),orderBy('createdAt','desc'),limit(8)));
  commandList.replaceChildren();
  if(snap.empty){commandList.textContent='No lifecycle requests yet.';return;}
  for(const d of snap.docs){
   const v=d.data(),when=v.createdAt?.toDate?.().toLocaleString()||'just now';
   commandList.append(el('p',v.action.toUpperCase()+' · '+v.status+' · '+when));
  }
 };
 commandPanel.append(el('h3','Bot controls'));
 commandPanel.append(el('p','Lifecycle request queue. These buttons submit commands; they do not start a bot until the isolated execution worker is deployed.'));
 commandPanel.append(button('▶ Request Start',()=>queue('start')),button('■ Request Stop',()=>queue('stop')),button('↻ Request Restart',()=>queue('restart')),el('h4','Recent requests'),commandList);
 root.append(el('h2',name+' — Bot workspace'),commandPanel,el('h3','Cloud files'),el('p','Cloud text files · 100 KB per file. Do not upload tokens or passwords.'));
 const input=document.createElement('input');input.type='file';input.accept='.js,.ts,.py,.json,.txt,.md,.yml,.yaml';
 input.onchange=async()=>{try{const f=input.files[0];if(!f)return;if(f.size>100000)throw Error('Maximum 100 KB per file');await save(f.name,await f.text());await refresh();status.textContent='Uploaded to cloud: '+f.name;}catch(e){status.textContent=e.message}finally{input.value=''}};
 root.append(input,list,editor,button('Save file',async()=>{if(!current)throw Error('Select a file first');await save(current,editor.value);status.textContent='Saved to cloud'}),button('New file',async()=>{const n=prompt('File name (e.g. index.js)');if(!n)return;if(!valid(n))throw Error('Invalid filename');const snap=await getDocs(col());if(snap.docs.some(d=>d.id===n))throw Error('File already exists');await save(n,'');current=n;editor.value='';await refresh();status.textContent='Created '+n}),button('Delete selected',async()=>{if(!current||!confirm('Delete '+current+'?'))return;await deleteDoc(doc(col(),current));current='';editor.value='';await refresh();status.textContent='Deleted'}),status,button('Close workspace',()=>{root.hidden=true;root.replaceChildren()}));
 refresh().catch(e=>status.textContent=e.message);
 refreshCommands().catch(e=>status.textContent=e.message);
}
