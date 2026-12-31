const router = require('express').Router();
const db = require('../prisma');
const {authenticate, requireAdmin} = require('../middleware/auth');
const {hasPin, canShare} = require('../services/vendorPin');

router.use(authenticate, requireAdmin);
router.route('/:kind/:id').get(handle).patch(handle);
async function handle(req,res,next) {
  try {
    res.set('Cache-Control','private, no-store');
    const table = req.params.kind === 'booking' ? db.directBooking :
      req.params.kind === 'inspection' ? db.serviceRequest : null;
    if (!table) return res.sendStatus(404);
    const where = {id:req.params.id};
    const select = {status:true,shareVendorPin:true,latitude:true,longitude:true};
    let item = await table.findUnique({where,select});
    if (!item) return res.status(404).json({message:'Record not found.'});
    if (req.method === 'PATCH') {
      const enabled = req.body?.enabled;
      if (typeof enabled !== 'boolean') return res.status(400).json({message:'Select on or off.'});
      if (enabled && !canShare(item)) return res.status(409).json({message:'An open job with a GPS pin is required.'});
      const result = await table.updateMany({
        where: enabled ? {...where,status:item.status,latitude:item.latitude,longitude:item.longitude} : where,
        data:{shareVendorPin: enabled}
      });
      if (!result.count) return res.status(409).json({message:'Job changed. Reopen the details.'});
      item = {...item,shareVendorPin:enabled};
      req.app.get('io')?.to('vendor_job_updates').emit('job_pin_changed');
    }
    return res.json({enabled:item.shareVendorPin && canShare(item),available:canShare(item),hasPin:hasPin(item)});
  } catch (error) {next(error);}
}
module.exports = router;
