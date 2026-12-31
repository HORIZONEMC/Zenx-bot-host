import express from 'express';
import { randomBytes, createCipheriv } from 'node:crypto';
import { getAdminAuth, getAdminDb } from './firebase-admin.js';

const app=express();
app.disable('x-powered-by');
app.use(express.json({limit:'8kb'}));
const PORT=process.env.PORT||3000;
const API_KEY=process.env.ZENX_RUNTIME_KEY;
const ALLOWED_ORIGINS=new Set(['https://zenx-bot-host.web.app','https://zenx-bot-host.firebaseapp.com']);

app.use((req,res,next)=>{
 const origin=req.headers.origin;
 if(origin&&ALLOWED_ORIGINS.has(origin)){
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Vary','Origin');
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');
 }
 if(req.method==='OPTIONS')return res.sendStatus(204);
 next();
});

async function requireUser(req,res,next){
 try{
  const header=req.get('authorization')||'';
  if(!header.startsWith('Bearer '))return res.status(401).json({error:'Sign-in required'});
  req.user=await getAdminAuth().verifyIdToken(header.slice(7));
  next();
 }catch{return res.status(401).json({error:'Invalid or expired sign-in. Please sign in again.'});}
}
function encryptionKey(){
 const hex=process.env.ZENX_TOKEN_ENCRYPTION_KEY||'';
 if(!/^[a-f0-9]{64}$/i.test(hex))throw new Error('Token encryption is not configured');
 return Buffer.from(hex,'hex');
}
function encryptSecret(value){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',encryptionKey(),iv);
 const ciphertext=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
 return {iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:ciphertext.toString('base64'),updatedAt:new Date()};
}
app.get('/',(_req,res)=>res.json({service:'ZENX Bot Host Runtime',status:'online',mode:'control-plane'}));
app.get('/health',(_req,res)=>res.json({ok:true,service:'zenx-runtime'}));
app.get('/api/capabilities',(_req,res)=>res.json({
 runtime:'online',trustedDiscordTemplate:true,encryptedTokenStorage:true,
 arbitraryUploadedCodeExecution:false,pythonExecution:false,queueWorker:'separate-render-background-worker'
}));
app.get('/api/status',(req,res)=>{
 if(!API_KEY||req.get('authorization')!==`Bearer ${API_KEY}`)return res.status(401).json({error:'Unauthorized'});
 res.json({runtime:'ready',controlPlane:'online'});
});

app.post('/api/bots/:id/discord-token',requireUser,async(req,res)=>{
 try{
  const token=typeof req.body?.token==='string'?req.body.token.trim():'';
  if(token.length<40||token.length>300) return res.status(400).json({error:'Token format is invalid'});
  const db=getAdminDb(),botRef=db.collection('bots').doc(req.params.id),bot=await botRef.get();
  if(!bot.exists||bot.data().ownerId!==req.user.uid)return res.status(404).json({error:'Project not found'});
  await botRef.collection('secrets').doc('discord').set(encryptSecret(token));
  res.json({ok:true,message:'Token encrypted and saved. It will never be shown again.'});
 }catch(error){res.status(500).json({error:error.message==='Token encryption is not configured'?'Server token encryption is not configured':'Could not save token securely'});}
});

app.get('/api/bots/:id/status',requireUser,async(req,res)=>{
 try{
  const db=getAdminDb(),ref=db.collection('bots').doc(req.params.id),snap=await ref.get();
  if(!snap.exists||snap.data().ownerId!==req.user.uid)return res.status(404).json({error:'Project not found'});
  const data=snap.data();
  res.json({status:data.status||'draft',detail:data.statusDetail||'',updatedAt:data.statusUpdatedAt?.toDate?.()||null});
 }catch{return res.status(500).json({error:'Could not load bot status'});}
});

app.listen(PORT,'0.0.0.0',()=>console.log(`ZENX runtime listening on ${PORT}`));
