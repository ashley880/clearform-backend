
const cron = require("node-cron");

const { supabaseAdmin } = require("../../config/supabase");

const {
  sendSubscriptionReminder
} = require("./emailService");

const TIMEZONE = "Africa/Nairobi";


/* =========================================================
   DATE HELPERS
========================================================= */

const getNairobiDate = (date = new Date()) => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
};


const getDaysDifference = (targetDate) => {
  const today = getNairobiDate();
  const target = getNairobiDate(new Date(targetDate));

  const todayUTC = new Date(`${today}T00:00:00Z`);
  const targetUTC = new Date(`${target}T00:00:00Z`);

  return Math.round(
    (targetUTC - todayUTC) / (1000 * 60 * 60 * 24)
  );
};


/* =========================================================
   DETERMINE REMINDER TYPE
========================================================= */

const getReminderType = (subscription) => {
  const isTrial =
    subscription.plan === "trial" &&
    subscription.status === "trialing";

  const expiryDate = isTrial
    ? subscription.trial_end
    : subscription.current_period_end;

  if (!expiryDate) return null;

  if (!isTrial && subscription.status !== "active") {
    return null;
  }

  const daysRemaining = getDaysDifference(expiryDate);

  const prefix = isTrial ? "trial_" : "";

  if (daysRemaining === 7) return `${prefix}7_day`;
  if (daysRemaining === 3) return `${prefix}3_day`;
  if (daysRemaining === 1) return `${prefix}1_day`;
  if (daysRemaining === 0) {
    return isTrial ? "trial_expired" : "expired";
  }

  return null;
};


/* =========================================================
   SEND ONE REMINDER
========================================================= */

const processReminder = async (subscription, user) => {
  const reminderType = getReminderType(subscription);

  if (!reminderType || !user?.email) {
    return;
  }

  const isTrial = reminderType.startsWith("trial_");

  const expiryDate = isTrial
    ? subscription.trial_end
    : subscription.current_period_end;

  const periodEnd = new Date(expiryDate).toISOString();

  // Check whether this reminder was already sent.

  const { data: existing, error: lookupError } =
    await supabaseAdmin
      .from("subscription_email_reminders")
      .select("id")
      .eq("subscription_id", subscription.id)
      .eq("reminder_type", reminderType)
      .eq("period_end", periodEnd)
      .maybeSingle();

  if (lookupError) {
    throw lookupError;
  }

  if (existing) {
    return;
  }

  // Send the email.

  await sendSubscriptionReminder({
    to: user.email,
    fullName: user.full_name,
    plan: isTrial ? "Premium Trial" : subscription.plan,
    reminderType,
    expiryDate
  });

  // Record successful delivery.

  const { error: insertError } = await supabaseAdmin
    .from("subscription_email_reminders")
    .insert({
      user_id: subscription.user_id,
      subscription_id: subscription.id,
      reminder_type: reminderType,
      period_end: periodEnd
    });

  // Another scheduler instance may have recorded it already.
  if (insertError && insertError.code !== "23505") {
    throw insertError;
  }

  console.log(
    `Subscription reminder sent: ${reminderType} to ${user.email}`
  );
};


/* =========================================================
   DAILY SUBSCRIPTION CHECK
========================================================= */

const runSubscriptionReminderCheck = async () => {
  console.log("Checking subscription email reminders...");

  const { data: subscriptions, error } = await supabaseAdmin
    .from("subscriptions")
    .select(`
      id,
      user_id,
      plan,
      status,
      trial_end,
      current_period_end
    `);

  if (error) {
    throw error;
  }

  for (const subscription of subscriptions || []) {
    try {
      const { data: user, error: userError } = await supabaseAdmin
        .from("users")
        .select("id, full_name, email")
        .eq("id", subscription.user_id)
        .maybeSingle();

      if (userError) {
        throw userError;
      }

      if (!user) continue;

      await processReminder(subscription, user);

    } catch (error) {
      console.error(
        `Reminder failed for subscription ${subscription.id}:`,
        error.message
      );
    }
  }

  console.log("Subscription reminder check completed.");
};


/* =========================================================
   START DAILY SCHEDULER
========================================================= */

const startSubscriptionReminderScheduler = () => {
  cron.schedule(
    "0 9 * * *",
    async () => {
      try {
        await runSubscriptionReminderCheck();
      } catch (error) {
        console.error(
          "Subscription reminder scheduler error:",
          error
        );
      }
    },
    {
      timezone: TIMEZONE
    }
  );

  console.log(
    "Subscription reminder scheduler started (9:00 AM Nairobi time)."
  );

  // Also check immediately when the server starts.
  runSubscriptionReminderCheck().catch((error) => {
    console.error(
      "Initial subscription reminder check failed:",
      error
    );
  });
};


module.exports = {
  startSubscriptionReminderScheduler,
  runSubscriptionReminderCheck
};
