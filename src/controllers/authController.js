
const crypto = require("crypto");

const {
  supabase,
  supabaseAdmin
} = require("../../config/supabase");

const {
  sendPasswordResetOtp
} = require("../services/emailService");


/* =========================================================
   PASSWORD RESET HELPERS
========================================================= */

const getOtpHash = (otp, userId) => {
  const secret =
    process.env.PASSWORD_RESET_OTP_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!secret) {
    throw new Error("Password reset OTP secret is not configured");
  }

  return crypto
    .createHmac("sha256", secret)
    .update(`${userId}:${otp}`)
    .digest("hex");
};

const genericResetMessage =
  "If an account exists with that email address, a verification code has been sent. Please check your inbox.";


/* =========================================================
   SIGN UP
========================================================= */

const signup = async (req, res) => {
  try {
    const {
      full_name,
      email,
      password
    } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Full name, email and password are required"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters"
      });
    }

    const {
      data: authData,
      error: authError
    } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name
        }
      }
    });

    if (authError) {
      return res.status(400).json({
        success: false,
        message: authError.message
      });
    }

    const authUser = authData.user;

    if (!authUser) {
      return res.status(400).json({
        success: false,
        message: "Unable to create account"
      });
    }

    const {
      error: profileError
    } = await supabaseAdmin
      .from("users")
      .insert({
        id: authUser.id,
        full_name,
        email: email.toLowerCase().trim()
      });

    if (profileError) {
      console.error("Profile creation error:", profileError);

      await supabaseAdmin.auth.admin.deleteUser(
        authUser.id
      );

      return res.status(500).json({
        success: false,
        message: "Account could not be completed"
      });
    }

    const trialStart = new Date();

    const trialEnd = new Date(
      trialStart.getTime() +
      14 * 24 * 60 * 60 * 1000
    );

    const {
      data: subscription,
      error: subscriptionError
    } = await supabaseAdmin
      .from("subscriptions")
      .insert({
        user_id: authUser.id,
        plan: "trial",
        status: "trialing",
        trial_start: trialStart.toISOString(),
        trial_end: trialEnd.toISOString()
      })
      .select()
      .single();

    if (subscriptionError) {
      console.error(
        "Subscription creation error:",
        subscriptionError
      );

      await supabaseAdmin
        .from("users")
        .delete()
        .eq("id", authUser.id);

      await supabaseAdmin.auth.admin.deleteUser(
        authUser.id
      );

      return res.status(500).json({
        success: false,
        message: "Account could not be completed"
      });
    }

    const {
      error: settingsError
    } = await supabaseAdmin
      .from("settings")
      .insert({
        user_id: authUser.id
      });

    if (settingsError) {
      console.error(
        "Settings creation error:",
        settingsError
      );

      await supabaseAdmin
        .from("subscriptions")
        .delete()
        .eq("user_id", authUser.id);

      await supabaseAdmin
        .from("users")
        .delete()
        .eq("id", authUser.id);

      await supabaseAdmin.auth.admin.deleteUser(
        authUser.id
      );

      return res.status(500).json({
        success: false,
        message: "Account could not be completed"
      });
    }

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      user: {
        id: authUser.id,
        full_name,
        email: email.toLowerCase().trim()
      },
      subscription,
      session: authData.session
    });

  } catch (error) {
    console.error("Signup error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while creating the account"
    });
  }
};


/* =========================================================
   LOGIN
========================================================= */

const login = async (req, res) => {
  try {
    const {
      email,
      password
    } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const {
      data,
      error
    } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });

    if (error) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const {
      data: profile,
      error: profileError
    } = await supabaseAdmin
      .from("users")
      .select("*")
      .eq("id", data.user.id)
      .single();

    if (profileError) {
      console.error("Profile lookup error:", profileError);

      return res.status(500).json({
        success: false,
        message: "Unable to load user profile"
      });
    }

    const {
      data: subscription,
      error: subscriptionError
    } = await supabaseAdmin
      .from("subscriptions")
      .select("*")
      .eq("user_id", data.user.id)
      .single();

    if (subscriptionError) {
      console.error(
        "Subscription lookup error:",
        subscriptionError
      );

      return res.status(500).json({
        success: false,
        message: "Unable to load subscription"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Login successful",
      user: profile,
      subscription,
      session: data.session
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while logging in"
    });
  }
};


/* =========================================================
   REQUEST PASSWORD RESET OTP
========================================================= */

const requestPasswordReset = async (req, res) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email address is required"
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address"
      });
    }

    const {
      data: profile,
      error: profileError
    } = await supabaseAdmin
      .from("users")
      .select("id, full_name, email")
      .eq("email", email)
      .maybeSingle();

    if (profileError) {
      console.error("Password reset profile lookup error:", profileError);

      return res.status(500).json({
        success: false,
        message: "Password recovery is temporarily unavailable"
      });
    }

    // Do not reveal whether an account exists.
    if (!profile) {
      return res.status(200).json({
        success: true,
        message: genericResetMessage
      });
    }

    // Invalidate previous unused codes.
    const {
      error: invalidateError
    } = await supabaseAdmin
      .from("password_reset_otps")
      .update({
        used_at: new Date().toISOString()
      })
      .eq("user_id", profile.id)
      .is("used_at", null);

    if (invalidateError) {
      console.error("OTP invalidation error:", invalidateError);

      return res.status(500).json({
        success: false,
        message: "Unable to generate a verification code. Please try again."
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    const otpHash = getOtpHash(otp, profile.id);

    const expiresAt = new Date(
      Date.now() + 10 * 60 * 1000
    ).toISOString();

    const {
      data: otpRecord,
      error: insertError
    } = await supabaseAdmin
      .from("password_reset_otps")
      .insert({
        user_id: profile.id,
        email,
        otp_hash: otpHash,
        expires_at: expiresAt,
        attempts: 0
      })
      .select("id")
      .single();

    if (insertError) {
      console.error("OTP database insertion error:", insertError);

      return res.status(500).json({
        success: false,
        message: "Unable to generate a verification code. Please try again."
      });
    }

    try {
      await sendPasswordResetOtp({
        to: email,
        fullName: profile.full_name,
        otp
      });

    } catch (emailError) {
      console.error("Password reset OTP email error:", emailError);

      await supabaseAdmin
        .from("password_reset_otps")
        .update({
          used_at: new Date().toISOString()
        })
        .eq("id", otpRecord.id);

      return res.status(500).json({
        success: false,
        message: "Unable to send the verification code. Please try again."
      });
    }

    return res.status(200).json({
      success: true,
      message: genericResetMessage
    });

  } catch (error) {
    console.error("Password reset request error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again."
    });
  }
};


/* =========================================================
   RESET PASSWORD USING OTP
========================================================= */

const resetPassword = async (req, res) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();

    const otp = String(req.body.otp || "").trim();

    const password = req.body.password;

    if (!email || !otp || !password) {
      return res.status(400).json({
        success: false,
        message: "Email, verification code and new password are required"
      });
    }

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid six-digit verification code"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters"
      });
    }

    const {
      data: profile,
      error: profileError
    } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    if (profileError || !profile) {
      return res.status(400).json({
        success: false,
        message: "The verification code is invalid or has expired. Please request a new code."
      });
    }

    const {
      data: otpRecord,
      error: otpError
    } = await supabaseAdmin
      .from("password_reset_otps")
      .select("*")
      .eq("user_id", profile.id)
      .eq("email", email)
      .is("used_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (otpError || !otpRecord) {
      return res.status(400).json({
        success: false,
        message: "The verification code is invalid or has expired. Please request a new code."
      });
    }

    if (
      new Date(otpRecord.expires_at).getTime() <= Date.now() ||
      otpRecord.attempts >= 5
    ) {
      await supabaseAdmin
        .from("password_reset_otps")
        .update({
          used_at: new Date().toISOString()
        })
        .eq("id", otpRecord.id);

      return res.status(400).json({
        success: false,
        message: "The verification code has expired. Please request a new code."
      });
    }

    const submittedHash = getOtpHash(otp, profile.id);

    const storedBuffer = Buffer.from(
      otpRecord.otp_hash,
      "hex"
    );

    const submittedBuffer = Buffer.from(
      submittedHash,
      "hex"
    );

    const isCorrect =
      storedBuffer.length === submittedBuffer.length &&
      crypto.timingSafeEqual(storedBuffer, submittedBuffer);

    if (!isCorrect) {
      const nextAttempts = otpRecord.attempts + 1;

      const updateValues = {
        attempts: nextAttempts
      };

      if (nextAttempts >= 5) {
        updateValues.used_at = new Date().toISOString();
      }

      await supabaseAdmin
        .from("password_reset_otps")
        .update(updateValues)
        .eq("id", otpRecord.id)
        .is("used_at", null);

      return res.status(400).json({
        success: false,
        message: nextAttempts >= 5
          ? "Too many incorrect attempts. Please request a new verification code."
          : `Incorrect verification code. ${5 - nextAttempts} attempts remaining.`
      });
    }

    // Consume the OTP before updating the password.
    // This prevents the same code from being reused.
    const {
      data: consumedOtp,
      error: consumeError
    } = await supabaseAdmin
      .from("password_reset_otps")
      .update({
        used_at: new Date().toISOString()
      })
      .eq("id", otpRecord.id)
      .eq("otp_hash", submittedHash)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .lt("attempts", 5)
      .select("id")
      .maybeSingle();

    if (consumeError || !consumedOtp) {
      return res.status(400).json({
        success: false,
        message: "The verification code is invalid or has expired. Please request a new code."
      });
    }

    const {
      error: updateError
    } = await supabaseAdmin.auth.admin.updateUserById(
      profile.id,
      {
        password
      }
    );

    if (updateError) {
      console.error("Password update error:", updateError);

      return res.status(400).json({
        success: false,
        message: "Unable to update your password. Please request a new verification code and try again."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Your password has been updated successfully. You can now log in."
    });

  } catch (error) {
    console.error("Reset password error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while resetting your password"
    });
  }
};


/* =========================================================
   GET CURRENT USER
========================================================= */

const getMe = async (req, res) => {
  try {
    const userId = req.user.id;

    const {
      data: profile,
      error: profileError
    } = await supabaseAdmin
      .from("users")
      .select("*")
      .eq("id", userId)
      .single();

    if (profileError) {
      console.error("Profile lookup error:", profileError);

      return res.status(500).json({
        success: false,
        message: "Unable to load user profile"
      });
    }

    const {
      data: subscription,
      error: subscriptionError
    } = await supabaseAdmin
      .from("subscriptions")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (subscriptionError) {
      console.error(
        "Subscription lookup error:",
        subscriptionError
      );

      return res.status(500).json({
        success: false,
        message: "Unable to load subscription"
      });
    }

    return res.status(200).json({
      success: true,
      user: profile,
      subscription
    });

  } catch (error) {
    console.error("Get me error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load account"
    });
  }
};


module.exports = {
  signup,
  login,
  getMe,
  requestPasswordReset,
  resetPassword
};
