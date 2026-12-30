const prisma = require('../prisma');

function fail(httpStatus, message) {
  throw Object.assign(new Error(message), { httpStatus });
}
function report(res, error) {
  if (error.httpStatus) return res.status(error.httpStatus).json({ success: false, message: error.message });
  console.error('Procurement operation failed', error);
  return res
    .status(500)
    .json({ success: false, message: 'Procurement operation failed. Reload and try again.' });
}

// All competing sends, replies, awards and BOQ edits repeat their reads on conflict.
async function runTransaction(work) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(work, { isolationLevel: 'Serializable', timeout: 20000 });
    } catch (error) {
      if (error.code !== 'P2034') throw error;
      if (attempt >= 3) fail(409, 'Concurrent update. Refresh and try again.');
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
    }
  }
}
module.exports = { runTransaction, fail, report };
