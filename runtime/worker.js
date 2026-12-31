import { createDecipheriv } from 'node:crypto';
import { Client, GatewayIntentBits } from 'discord.js';
import { db } from './firebase-admin.js';

const keyHex = process.env.ZENX_TOKEN_ENCRYPTION_KEY || '';
if (!/^[a-f0-9]{64}$/i.test(keyHex)) {
  throw new Error('ZENX_TOKEN_ENCRYPTION_KEY must be 32-byte hex');
}
const key = Buffer.from(keyHex, 'hex');
const active = new Map();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function decryptSecret(record) {
  const iv = Buffer.from(record.iv, 'base64');
  const tag = Buffer.from(record.tag, 'base64');
  const data = Buffer.from(record.ciphertext, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

async function setBotState(botId, status, detail = '') {
  await db.collection('bots').doc(botId).set({
    status, statusDetail: detail.slice(0, 180), statusUpdatedAt: new Date()
  }, { merge: true });
}

async function stopBot(botId) {
  const client = active.get(botId);
  if (client) {
    active.delete(botId);
    try { await client.destroy(); } catch {}
  }
  await setBotState(botId, 'stopped');
}

async function startBot(botId) {
  if (active.has(botId)) return;
  const secretSnap = await db.collection('bots').doc(botId)
    .collection('secrets').doc('discord').get();
  if (!secretSnap.exists) throw new Error('Add a Discord bot token in project settings first');

  const token = decryptSecret(secretSnap.data());
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  active.set(botId, client);
  client.once('ready', async () => {
    await setBotState(botId, 'online', client.user?.tag || 'Connected');
    console.log('Bot online:', botId);
  });
  client.on('error', error => console.error('Discord client error:', error.message));
  try {
    await client.login(token);
  } catch (error) {
    active.delete(botId);
    client.destroy();
    await setBotState(botId, 'failed', 'Discord login failed. Check token and bot settings.');
    throw new Error('Discord login failed; token was not logged');
  }
}

async function handleCommand(doc) {
  const data = doc.data();
  const ref = doc.ref;
  await ref.update({ status: 'processing', startedAt: new Date() });
  try {
    if (data.action === 'start') await startBot(doc.ref.parent.parent.id);
    else if (data.action === 'stop') await stopBot(doc.ref.parent.parent.id);
    else if (data.action === 'restart') {
      await stopBot(doc.ref.parent.parent.id);
      await startBot(doc.ref.parent.parent.id);
    }
    await ref.update({ status: 'completed', completedAt: new Date() });
  } catch (error) {
    await ref.update({
      status: 'failed', error: String(error.message || 'Worker error').slice(0, 180),
      completedAt: new Date()
    });
    console.error('Command failed:', doc.id, error.message);
  }
}

console.log('ZENX trusted Node.js bot worker started');
while (true) {
  try {
    const snap = await db.collectionGroup('commands')
      .where('status', '==', 'queued').limit(10).get();
    for (const doc of snap.docs) await handleCommand(doc);
  } catch (error) {
    console.error('Queue polling error:', error.message);
  }
  await sleep(3000);
}
