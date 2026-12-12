const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { logger } = require('firebase-functions');
const admin = require('firebase-admin');
const { shouldPushPayment, messageForPayment, isEligibleRecipient } = require('./notificationPolicy');

admin.initializeApp();

const { onRequest } = require('firebase-functions/v2/https');
const { financialAction, ApiError } = require('./lib/functions/server');
const { createFinancialHandler } = require('./httpHandler');
exports.financialApi = onRequest(
  { region: 'us-central1', timeoutSeconds: 60, memory: '256MiB', maxInstances: 10 },
  createFinancialHandler({ auth: admin.auth(), db: admin.firestore(), financialAction, ApiError, logger })
);

const {sendLedgerNotification}=require('./ledgerNotifications');
exports.notifyRoomAudit=onDocumentCreated({document:'rooms/{roomId}/payments/{paymentId}',region:'us-central1'},event=>sendLedgerNotification(admin.firestore(),admin.messaging(),event.params.roomId,'payment',event.params.paymentId));
exports.notifyLoan=onDocumentCreated({document:'rooms/{roomId}/expenses/{expenseId}',region:'us-central1'},event=>event.data?.data()?.kind==='loan'?sendLedgerNotification(admin.firestore(),admin.messaging(),event.params.roomId,'loan',event.params.expenseId):null);

const { onSchedule } = require('firebase-functions/v2/scheduler');
const { sendDueReminders } = require('./dueReminders');
exports.remindUnpaidDues = onSchedule({ schedule: '0 12 * * *', timeZone: 'Asia/Kolkata', region: 'us-central1', timeoutSeconds: 540, memory: '512MiB', maxInstances: 1 }, async () => {
  const result = await sendDueReminders(admin.firestore(), admin.messaging());
  logger.info('Unpaid reminders processed', result);
});
