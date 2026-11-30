const Activity = require('../models/Activity');
const socket = require('../socket');

/** Persist an activity item and push it live to every connected client. */
async function record(user, type, message) {
  const item = await Activity.create({ user: user.id, userName: user.name, type, message });
  socket.broadcast('activity', item.toObject());
  return item;
}

module.exports = { record };
