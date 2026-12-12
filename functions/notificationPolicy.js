'use strict';

// A newly-created pending payment is the durable notification source. This
// avoids depending on the secondary/best-effort audit write and guarantees
// that expenses and later approval/status changes remain silent.
function shouldPushPayment(payment) {
  return Boolean(
    payment
    && payment.status === 'pending'
    && payment.isAdminAdjustment !== true
    && typeof payment.fromMemberId === 'string'
    && payment.fromMemberId.length > 0
    && typeof payment.toMemberId === 'string'
    && payment.toMemberId.length > 0
    && payment.fromMemberId !== payment.toMemberId
    && Number.isFinite(payment.amount)
    && payment.amount > 0
  );
}

function messageForPayment(payment, actor, currency = '₹') {
  if (!shouldPushPayment(payment)) return null;
  const amount = Math.round(payment.amount * 100) / 100;
  return `${actor} sent you a ${currency}${amount.toFixed(2)} payment request. Tap to review.`;
}

function isEligibleRecipient(member, payment) {
  if (!member || !shouldPushPayment(payment) || member.isActive !== true) return false;
  if (member.id !== payment.toMemberId || member.id === payment.fromMemberId) return false;
  if (typeof member.pushToken !== 'string' || member.pushToken.length === 0) return false;
  return true;
}

module.exports = { shouldPushPayment, messageForPayment, isEligibleRecipient };
