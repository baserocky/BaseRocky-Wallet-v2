import fs from 'fs';
import path from 'path';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';

async function main() {
  const now = Date.now();
  console.log('Now:', now, new Date(now).toISOString());

  const sgPair = {
    symbol: 'SG/USDT',
    baseSymbol: 'SG',
    name: 'SG Perpetual',
    maxLeverage: 50,
    fundingRate: 0.0001,
    volume24hUsd: '$850K',
    openInterestUsd: 250000,
    pricePrecision: 5,
    isPopular: true,
    networkId: 'solana',
    contractAddress: '',
    isCustom: true,
    createdAt: now,
    logoUrl: '/tokens/sg.png',
    isPriceLocked: true,
    priceMovementMode: 'organic'
  };

  const sgToken = {
    address: '0x5347000000000000000000000000000000000053',
    symbol: 'SG',
    name: 'SG',
    decimals: 18,
    networkId: 'base',
    priceUsd: 0.005,
    change24h: 0.0,
    logoUrl: '/tokens/sg.png',
    isCustom: true
  };

  // 1. Update data/server_db.json
  const dbPath = path.join(process.cwd(), 'data', 'server_db.json');
  let dbData = {};
  if (fs.existsSync(dbPath)) {
    try {
      dbData = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    } catch {}
  }

  // Merge customFuturesPairs
  const existingPairs = Array.isArray(dbData.customFuturesPairs) ? dbData.customFuturesPairs : [];
  const otherPairs = existingPairs.filter(p => p.symbol !== 'SG/USDT' && p.baseSymbol !== 'SG');
  const mergedPairs = [sgPair, ...otherPairs];
  dbData.customFuturesPairs = mergedPairs;

  // Merge priceOverrides
  dbData.priceOverrides = {
    ...(dbData.priceOverrides || {}),
    'SG': {
      priceUsd: 0.005,
      change24h: 0.0,
      isPriceLocked: true
    }
  };

  // Merge customTokens
  const existingTokens = Array.isArray(dbData.customTokens) ? dbData.customTokens : [];
  const otherTokens = existingTokens.filter(t => t.symbol !== 'SG');
  dbData.customTokens = [sgToken, ...otherTokens];

  dbData.savedAt = now;
  if (!dbData.config) dbData.config = {};
  dbData.config.updatedAt = now;

  fs.writeFileSync(dbPath, JSON.stringify(dbData, null, 2), 'utf8');
  console.log(`[Seed] Updated data/server_db.json with ${mergedPairs.length} pairs`);

  // 2. Mirror to public/api/config.json
  const pubPath = path.join(process.cwd(), 'public', 'api', 'config.json');
  if (fs.existsSync(pubPath)) {
    try {
      const pubData = JSON.parse(fs.readFileSync(pubPath, 'utf8'));
      pubData.customFuturesPairs = mergedPairs;
      pubData.customTokens = dbData.customTokens;
      pubData.updatedAt = now;
      fs.writeFileSync(pubPath, JSON.stringify(pubData, null, 2), 'utf8');
      console.log('[Seed] Updated public/api/config.json');
    } catch (e) {
      console.warn('Error updating public/api/config.json:', e);
    }
  }

  // 3. Update Cloud Firestore
  const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const app = !getApps().length ? initializeApp(config) : getApp();
    const dbId = config.firestoreDatabaseId || config.databaseId;
    const db = dbId ? getFirestore(app, dbId) : getFirestore(app);

    const tasks = [
      setDoc(doc(db, 'system_config', 'futures_pairs'), {
        pairs: mergedPairs,
        updatedAt: now
      }, { merge: true }),
      setDoc(doc(db, 'system_config', 'custom_tokens'), {
        tokens: dbData.customTokens,
        updatedAt: now
      }, { merge: true }),
      setDoc(doc(db, 'system_config', 'developer_control'), {
        customFuturesPairs: mergedPairs,
        customTokens: dbData.customTokens,
        updatedAt: now,
        savedAt: now
      }, { merge: true })
    ];

    await Promise.allSettled(tasks);
    console.log('[Seed] Updated Cloud Firestore (system_config/futures_pairs & developer_control) successfully');
  }

  console.log('SG/USDT successfully seeded globally!');
  process.exit(0);
}

main().catch(err => {
  console.error('Seed error:', err);
  process.exit(1);
});
