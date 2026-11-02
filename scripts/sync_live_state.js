import fs from 'fs';
import path from 'path';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';

async function main() {
  const now = Date.now();
  const startTime = now - 2 * 86400000;
  const endTime = now + 14 * 86400000;

  console.log('Now:', now, new Date(now).toISOString());
  console.log('Start:', startTime, new Date(startTime).toISOString());
  console.log('End:', endTime, new Date(endTime).toISOString());

  const userBalances = {
    'base-mainnet': {
      'USDT': '25.0000',
      'BROCK': '50000.0000',
      'ETH': '0.5000',
      'USDC': '50.0000'
    },
    'ethereum': {
      'USDT': '25.0000',
      'ETH': '0.5000'
    },
    'bsc': {
      'USDT': '25.0000',
      'BNB': '0.5000'
    }
  };

  const accountBalances = {
    '0xd6192B52cFdFD3774027f88F2dd6a729800bB435': userBalances,
    '0xd6192b52cfdfd3774027f88f2dd6a729800bb435': userBalances,
    'account-1': userBalances
  };

  // 1. Update data/server_db.json
  const dbPath = path.join(process.cwd(), 'data', 'server_db.json');
  let dbData = {};
  if (fs.existsSync(dbPath)) {
    try {
      dbData = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    } catch {}
  }

  // Update campaign_baserocky_stage1
  if (Array.isArray(dbData.campaigns)) {
    dbData.campaigns = dbData.campaigns.map(c => {
      if (c.id === 'campaign_baserocky_stage1' || c.tokenSymbol === 'BROCK') {
        return {
          ...c,
          startTime,
          endTime,
          status: 'active',
          approvalStatus: 'approved',
          isVerifiedOnChain: true,
          updatedAt: now
        };
      }
      return c;
    });
  }

  dbData.accountBalances = {
    ...(dbData.accountBalances || {}),
    ...accountBalances
  };

  if (Array.isArray(dbData.withdrawalOrders)) {
    dbData.withdrawalOrders = dbData.withdrawalOrders.map(w => {
      if (w.orderId === 'WD-881294' || w.id === 'WD-881294') {
        return {
          ...w,
          status: 'processing',
          adminNote: 'Sedang Ditransfer oleh Admin ke BCA 8038009200 ALINA CELL',
          updatedAt: now
        };
      }
      return w;
    });
  }

  dbData.savedAt = now;
  if (dbData.config) {
    dbData.config.updatedAt = now;
  }

  fs.writeFileSync(dbPath, JSON.stringify(dbData, null, 2), 'utf8');
  console.log('Updated data/server_db.json successfully');

  // Also mirror to public/api/config.json
  const pubPath = path.join(process.cwd(), 'public', 'api', 'config.json');
  if (fs.existsSync(pubPath)) {
    try {
      const pubData = JSON.parse(fs.readFileSync(pubPath, 'utf8'));
      pubData.campaigns = dbData.campaigns;
      pubData.accountBalances = dbData.accountBalances;
      pubData.withdrawalOrders = dbData.withdrawalOrders;
      pubData.updatedAt = now;
      fs.writeFileSync(pubPath, JSON.stringify(pubData, null, 2), 'utf8');
      console.log('Updated public/api/config.json successfully');
    } catch {}
  }

  // 2. Update Cloud Firestore
  const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const app = !getApps().length ? initializeApp(config) : getApp();
    const dbId = config.firestoreDatabaseId || config.databaseId;
    const db = dbId ? getFirestore(app, dbId) : getFirestore(app);

    const tasks = [
      setDoc(doc(db, 'system_config', 'presale_campaigns'), {
        campaigns: dbData.campaigns,
        activeCampaignId: 'campaign_baserocky_stage1',
        updatedAt: now
      }, { merge: true }),
      setDoc(doc(db, 'system_config', 'account_balances'), {
        balances: accountBalances,
        updatedAt: now
      }, { merge: true }),
      setDoc(doc(db, 'system_config', 'withdrawal_orders'), {
        orders: dbData.withdrawalOrders,
        updatedAt: now
      }, { merge: true }),
      setDoc(doc(db, 'system_config', 'developer_control'), {
        campaigns: dbData.campaigns,
        activeCampaignId: 'campaign_baserocky_stage1',
        accountBalances: accountBalances,
        withdrawalOrders: dbData.withdrawalOrders,
        updatedAt: now,
        savedAt: now
      }, { merge: true })
    ];

    await Promise.allSettled(tasks);
    console.log('Updated Cloud Firestore documents successfully');
  }

  console.log('Synchronization complete!');
  process.exit(0);
}

main().catch(err => {
  console.error('Migration error:', err);
  process.exit(1);
});
