const assert=require('node:assert/strict');
let sent=0,stored=0;
const endpoint='https://web.push.apple.com/test';
Object.assign(process.env,{VAPID_PUBLIC_KEY:'sample',VAPID_PRIVATE_KEY:'sample',VAPID_SUBJECT:'mailto:test@example.com'});
require.cache[require.resolve('web-push')]={loaded:true,exports:{setVapidDetails(){},sendNotification:async(s,m)=>{assert.equal(s.endpoint,endpoint);assert.equal(JSON.parse(m).tab,'assigned');sent++}}};
require.cache[require.resolve('../src/prisma')]={exports:{$executeRaw:async()=>stored++,$queryRaw:async(q,id)=>id==='sample'?[{endpoint}]:[]}};
const {subscription,notifyVendor,validEndpoint}=require('../src/services/vendorPush');
(async()=>{
assert(!validEndpoint('https://invalid.example.org/test'));
await subscription({method:'POST',vendorId:'sample',body:{endpoint,keys:{p256dh:'a'.repeat(87),auth:'a'.repeat(22)}}},{json:()=>{}});
await notifyVendor('sample','assigned');
assert.equal(stored,1);assert.equal(sent,1);console.log('Mock push OK')
})();