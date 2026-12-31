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
async function setBotState(botId, status, detail = '') {
  await db.collection('bots').doc(botId).set({status,statusDetail:detail.slice(0,180),statusUpdatedAt:new Date()},{merge:true});
}
async function stopBot(botId) {
  const client=active.get(botId);
  if(client){active.delete(botId);try{client.destroy();}catch{}}
  await setBotState(botId,'stopped');
}
async function startBot(botId) {
  if(active.has(botId))return;
  const snap=await db.collection('bots').doc(botId).collection('secrets').doc('discord').get();
  if(!snap.exists)throw new Error('Add a Discord bot token in project settings first');
  const client=new Client({intents:[GatewayIntentBits.Guilds]});
  active.set(botId,client);
  client.once('ready',()=>{setBotState(botId,'online',client.user?.tag||'Connected').catch(e=>console.error(e.message));console.log('Bot online:',botId);});
  client.on('error',e=>console.error('Discord client error:',e.message));
  try{await client.login(decryptSecret(snap.data()));}
  catch{active.delete(botId);client.destroy();await setBotState(botId,'failed','Discord login failed. Check token and bot settings.');throw new Error('Discord login failed; token was not logged');}
}
async function handleCommand(command) {
  const ref=command.ref, botId=ref.parent.parent.id, data=command.data();
  await ref.update({status:'processing',startedAt:new Date()});
  try{
    if(data.action==='start')await startBot(botId);
    else if(data.action==='stop')await stopBot(botId);
    else if(data.action==='restart'){await stopBot(botId);await startBot(botId);}
    await ref.update({status:'completed',completedAt:new Date()});
  }catch(error){
    await ref.update({status:'failed',error:String(error.message||'Worker error').slice(0,180),completedAt:new Date()});
    console.error('Command failed:',command.id,error.message);
  }
}
console.log('ZENX trusted Node.js bot worker started');
while(true){
  try{
    const snap=await db.collectionGroup('commands').where('status','==','queued').limit(10).get();
    for(const command of snap.docs)await handleCommand(command);
  }catch(error){console.error('Queue polling error:',error.message);}
  await sleep(3000);
}
