const webpush = require('web-push');
const db = require('../prisma');
const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = process.env;
let configured = false;
if(publicKey && privateKey && subject) {
  try { webpush.setVapidDetails(subject, publicKey, privateKey); configured=true; }
  catch { console.warn('Invalid vendor push configuration'); }
}

function validEndpoint(endpoint) {
  try {
    const u=new URL(endpoint);
    return endpoint.length<2048 && !u.username && !u.password && !u.port && u.protocol==='https:' &&
      ['fcm.googleapis.com','web.push.apple.com','updates.push.services.mozilla.com'].includes(u.hostname);
  } catch { return false; }
}

async function subscription(req,res) {
  if(!configured && req.method!=='DELETE') return res.status(503).json({success:false});
  if(req.method==='GET') return res.json({publicKey});
  const {endpoint,keys}=req.body || {};
  if (!validEndpoint(endpoint)) return res.status(400).json({success:false});
  try {
    if(req.method==='DELETE') {
      await db.$executeRaw`DELETE FROM "VendorPush" WHERE endpoint=${endpoint} AND "vendorId"=${req.vendorId}`;
    } else {
      if (!/^[\w-]{87}$/.test(keys?.p256dh) || !/^[\w-]{22}$/.test(keys?.auth))
        return res.status(400).json({success:false});
      await db.$executeRaw`INSERT INTO "VendorPush" (endpoint, "vendorId", p256dh, auth)
        VALUES (${endpoint},${req.vendorId},${keys.p256dh},${keys.auth})
        ON CONFLICT (endpoint) DO UPDATE SET "vendorId"=EXCLUDED."vendorId", p256dh=EXCLUDED.p256dh, auth=EXCLUDED.auth`;
    }
    return res.json({success:true});
  } catch { return res.status(503).json({success:false}); }
}

async function notifyVendor(vendorId,tab) {
  if(!configured || !vendorId) return;
  try {
    const subscriptions=await db.$queryRaw`SELECT endpoint,p256dh,auth FROM "VendorPush" WHERE "vendorId"=${vendorId}`;
    await Promise.all(subscriptions.map(async ({endpoint,p256dh,auth})=>{
      if(!validEndpoint(endpoint)) return;
      try {
        await webpush.sendNotification({endpoint,keys:{p256dh,auth}},JSON.stringify({tab}),{TTL:86400,timeout:7000,urgency:'high'});
      } catch(err) {
        if([404,410].includes(err.statusCode)) await db.$executeRaw`DELETE FROM "VendorPush" WHERE endpoint=${endpoint} AND "vendorId"=${vendorId}`;
        else console.warn('Vendor notification failed',err.statusCode);
      }
    }));
  } catch { console.warn('Vendor notifications unavailable'); }
}

module.exports={subscription,notifyVendor,validEndpoint};
