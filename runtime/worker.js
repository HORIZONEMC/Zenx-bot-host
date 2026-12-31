import { createDecipheriv } from 'node:crypto';
import { Client, GatewayIntentBits } from 'discord.js';
import { getAdminDb } from './firebase-admin.js';

const db = getAdminDb();
const keyHex = process.env.ZENX_TOKEN_ENCRYPTION_KEY || '';
if (!/^[a-f0-9]{64}$/i.test(keyHex)) throw new Error('ZENX_TOKEN_ENCRYPTION_KEY must be 32-byte hex');
const key = Buffer.from(keyHex, 'hex');
const active = new Map();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function decryptSecret(record) {
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(record.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(record.tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(record.ciphertext, 'base64')), decipher.final()]).toString('utf8');
}
async function log(botId, level, message) {
  const safe = String(message || '').replace(/\s+/g, ' ').slice(0, 500);
  await db.collection('bots').doc(botId).collection('logs').add({level, message:safe, createdAt:new Date()});
  console.log('['+botId+']', level.toUpperCase()+':', safe);
}
async function setBotState(botId, status, detail = '') {
  await db.collection('bots').doc(botId).set({status,statusDetail:detail.slice(0,180),statusUpdatedAt:new Date()},{merge:true});
  await log(botId, status==='failed'?'error':'info', 'Bot status: '+status+(detail?' — '+detail:''));
}
async function stopBot(botId) {
  const client=active.get(botId);
  if(client){active.delete(botId);try{client.destroy();}catch{}}
  await setBotState(botId,'stopped');
}
async function startBot(botId) {
  if(active.has(botId)) { await log(botId,'info','Bot is already running.'); return; }
  const snap=await db.collection('bots').doc(botId).collection('secrets').doc('discord').get();
  if(!snap.exists)throw new Error('Add a Discord bot token in project settings first');
  const client=new Client({intents:[GatewayIntentBits.Guilds]});
  active.set(botId,client);
  client.once('ready',()=>{setBotState(botId,'online',client.user?.tag||'Connected').catch(e=>console.error(e.message));});
  client.on('error',e=>log(botId,'error','Discord client error: '+e.message).catch(()=>{}));
  client.on('shardDisconnect',()=>log(botId,'warn','Discord gateway disconnected.').catch(()=>{}));
  client.on('shardReconnecting',()=>log(botId,'warn','Reconnecting to Discord gateway...').catch(()=>{}));
  try {
    await client.login(decryptSecret(snap.data()));
    await log(botId,'info','Discord login accepted; waiting for ready event.');
  } catch {
    active.delete(botId); client.destroy();
    await setBotState(botId,'failed','Discord login failed. Check token and bot settings.');
    throw new Error('Discord login failed; token was not logged');
  }
}
async function claimCommand(ref) {
  return db.runTransaction(async tx=>{
    const snap=await tx.get(ref);
    if(!snap.exists||snap.data().status!=='queued')return null;
    tx.update(ref,{status:'processing',startedAt:new Date(),workerId:process.env.RENDER_INSTANCE_ID||'worker'});
    return snap.data();
  });
}
async function handleCommand(command) {
  const ref=command.ref, botId=ref.parent.parent.id;
  const data=await claimCommand(ref);
  if(!data)return;
  await log(botId,'info','Received '+String(data.action||'unknown')+' request.');
  try {
    if(data.action==='start')await startBot(botId);
    else if(data.action==='stop')await stopBot(botId);
    else if(data.action==='restart'){await stopBot(botId);await startBot(botId);}
    else throw new Error('Unsupported lifecycle action');
    await ref.update({status:'completed',completedAt:new Date()});
    await log(botId,'info',String(data.action).toUpperCase()+' request completed.');
  } catch(error) {
    await ref.update({status:'failed',error:String(error.message||'Worker error').slice(0,180),completedAt:new Date()});
    await log(botId,'error','Request failed: '+String(error.message||'Worker error'));
  }
}
console.log('ZENX trusted Discord runtime worker started');
while(true) {
  try {
    const snap=await db.collectionGroup('commands').where('status','==','queued').limit(10).get();
    for(const command of snap.docs)await handleCommand(command);
  } catch(error) { console.error('Queue polling error:',error.message); }
  await sleep(3000);
}
