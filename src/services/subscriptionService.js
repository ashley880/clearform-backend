
const { supabaseAdmin } = require("../../config/supabase");

/* =========================================================
   GET USER SUBSCRIPTION
========================================================= */

const getUserSubscription = async (userId) => {
  const {
    data: subscription,
    error
  } = await supabaseAdmin
    .from("subscriptions")
    .select("*")
    .eq("user_id", userId)
    .single();

  if (error || !subscription) {
    throw new Error("Unable to load subscription");
  }

  return subscription;
};


/* =========================================================
   CHECK ACTIVE TRIAL
========================================================= */

const isActiveTrial = (subscription) => {
  if (
    subscription.plan !== "trial" ||
    subscription.status !== "trialing" ||
    !subscription.trial_end
  ) {
    return false;
  }

  return new Date(subscription.trial_end).getTime() > Date.now();
};


/* =========================================================
   GET EFFECTIVE PLAN
========================================================= */

const getEffectivePlan = (subscription) => {
  if (isActiveTrial(subscription)) {
    return "premium";
  }

  if (
    subscription.plan === "trial" &&
    subscription.status === "trialing"
  ) {
    return "expired";
  }

  if (subscription.status !== "active") {
    return "expired";
  }

  return subscription.plan;
};


/* =========================================================
   EXPORT
========================================================= */

module.exports = {
  getUserSubscription,
  isActiveTrial,
  getEffectivePlan
};
