const User = require('../models/User');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { sendEmail } = require('../config/email');
const { getDB } = require('../config/database');

const OTP_EXPIRY_MINUTES = 10;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;

const hashOtp = (otp, userId, email) => {
  if (!process.env.OTP_SECRET) {
    throw new Error('OTP_SECRET is not configured');
  }

  return crypto.createHmac('sha256', process.env.OTP_SECRET)
    .update(`${userId}:${email.toLowerCase()}:${otp}`)
    .digest('hex');
};

const createOtp = () => crypto.randomInt(100000, 1000000).toString();

const sendVerificationOtp = async (user, otp) => {
  return sendEmail({
    to: user.email,
    subject: 'Verify your PaperHub email',
    html: `<h2>PaperHub Email Verification</h2><p>Your verification code is <strong>${otp}</strong>.</p><p>This code expires in 10 minutes.</p>`
  });
};

const sendTokenResponse = (user, statusCode, res) => {
  const token = User.getSignedJwtToken(user);
  const production = process.env.NODE_ENV === 'production';

  return res.status(statusCode)
    .cookie('token', token, {
      expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      httpOnly: true,
      sameSite: production ? 'none' : 'lax',
      secure: production
    })
    .json({ success: true, token, data: user });
};

exports.register = async (req, res) => {
  try {
    const { name, email, password, role, college, course, branch, semester } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email and password are required' });
    }

    if (await User.findByEmail(email)) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }

    // Public registration always creates a Student account pending email verification.
    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'Student',
      college,
      course,
      branch,
      semester
    });

    const otp = createOtp();
    const db = getDB();
    const otpHash = hashOtp(otp, user.id, normalizedEmail);

    await db.execute(
      `UPDATE users
       SET emailVerificationOtpHash = ?,
           emailVerificationOtpExpiresAt = DATE_ADD(NOW(), INTERVAL ? MINUTE),
           emailVerificationLastSentAt = NOW(),
           emailVerificationAttempts = 0
       WHERE id = ?`,
      [otpHash, OTP_EXPIRY_MINUTES, user.id]
    );

    try {
      await sendVerificationOtp(user, otp);
    } catch (emailError) {
      console.error('Verification email error:', emailError.message);
      return res.status(201).json({
        success: true,
        verificationPending: true,
        message: 'Account created, but verification email could not be sent. Please use resend verification.'
      });
    }

    return res.status(201).json({
      success: true,
      verificationPending: true,
      message: 'Account created. Please check your email for the verification code.'
    });
  } catch (err) {
    console.error('Register error:', err.message);
    return res.status(err.code === 'ER_DUP_ENTRY' ? 400 : 500).json({
      success: false,
      message: err.code === 'ER_DUP_ENTRY' ? 'Email already registered' : (err.message === 'Password must be at least 6 characters' || err.message === 'Invalid user role' || err.message === 'Please provide name, email and password' ? err.message : 'Registration failed')
    });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findByEmail(email, true);
    if (!user || !user.password || !(await User.matchPassword(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (!user.isVerified && user.emailVerificationOtpHash) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email before logging in.'
      });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been blocked. Please contact support.'
      });
    }

    const { password: ignored, ...safeUser } = user;
    return sendTokenResponse(safeUser, 200, res);
  } catch (err) {
    console.error('Login error:', err.message);
    return res.status(500).json({ success: false, message: 'Login failed' });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    return res.status(200).json({ success: true, data: user });
  } catch (err) {
    console.error('Get profile error:', err.message);
    return res.status(500).json({ success: false, message: 'Could not fetch profile' });
  }
};

exports.updateDetails = async (req, res) => {
  try {
    const db = getDB();
    const { name, branch, semester, collegeName, courseName } = req.body;

    const fields = [];
    const values = [];

    if (name !== undefined) {
      fields.push('name = ?');
      values.push(name.trim());
    }

    if (branch !== undefined) {
      fields.push('branch = ?');
      values.push(branch.trim() || null);
    }

    if (semester !== undefined) {
      fields.push('semester = ?');
      values.push(semester === '' || semester === null ? null : Number(semester));
    }

    if (collegeName !== undefined) {
      const collegeValue = collegeName.trim();

      if (collegeValue) {
        const [colleges] = await db.execute(
          'SELECT id FROM colleges WHERE LOWER(name) = LOWER(?) LIMIT 1',
          [collegeValue]
        );

        let collegeId;

        if (colleges.length) {
          collegeId = colleges[0].id;
        } else {
          const [result] = await db.execute(
            'INSERT INTO colleges (name) VALUES (?)',
            [collegeValue]
          );
          collegeId = result.insertId;
        }

        fields.push('college = ?');
        values.push(collegeId);
      } else {
        fields.push('college = ?');
        values.push(null);
      }
    }

    if (courseName !== undefined) {
      const courseValue = courseName.trim();

      if (courseValue) {
        const [courses] = await db.execute(
          'SELECT id FROM courses WHERE LOWER(name) = LOWER(?) LIMIT 1',
          [courseValue]
        );

        let courseId;

        if (courses.length) {
          courseId = courses[0].id;
        } else {
          const [result] = await db.execute(
            'INSERT INTO courses (name) VALUES (?)',
            [courseValue]
          );
          courseId = result.insertId;
        }

        fields.push('course = ?');
        values.push(courseId);
      } else {
        fields.push('course = ?');
        values.push(null);
      }
    }

    if (fields.length) {
      values.push(req.user.id);

      await db.execute(
        `UPDATE users SET ${fields.join(', ')}, updatedAt = CURRENT_TIMESTAMP WHERE id = ?`,
        values
      );
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: user
    });

  } catch (err) {
    console.error('Update profile error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Could not update profile'
    });
  }
};

exports.logout = async (req, res) => {
  const production = process.env.NODE_ENV === 'production';
  res.clearCookie('token', {
    httpOnly: true,
    sameSite: production ? 'none' : 'lax',
    secure: production
  });
  return res.status(200).json({ success: true, message: 'Logged out successfully' });
};

exports.forgotPassword = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required.' });
    }

    const db = getDB();
    const [rows] = await db.execute(
      'SELECT id, name, email, passwordResetLastSentAt FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    const user = rows[0];

    const genericMessage = 'If an account exists with this email, a password reset code will be sent.';

    if (!user) {
      return res.status(200).json({ success: true, message: genericMessage });
    }

    if (user.passwordResetLastSentAt) {
      const [cooldownRows] = await db.execute(
        'SELECT TIMESTAMPDIFF(SECOND, passwordResetLastSentAt, NOW()) AS elapsed FROM users WHERE id = ?',
        [user.id]
      );

      if (Number(cooldownRows[0]?.elapsed) < OTP_RESEND_COOLDOWN_SECONDS) {
        return res.status(429).json({
          success: false,
          message: 'Please wait 60 seconds before requesting another reset code.'
        });
      }
    }

    const otp = createOtp();
    const otpHash = hashOtp(otp, user.id, email);

    await db.execute(
      `UPDATE users
       SET passwordResetOtpHash = ?,
           passwordResetOtpExpiresAt = DATE_ADD(NOW(), INTERVAL ? MINUTE),
           passwordResetLastSentAt = NOW(),
           passwordResetAttempts = 0
       WHERE id = ?`,
      [otpHash, OTP_EXPIRY_MINUTES, user.id]
    );

    try {
      await sendEmail({
        to: user.email,
        subject: 'PaperHub password reset code',
        html: `<h2>PaperHub Password Reset</h2><p>Your password reset code is <strong>${otp}</strong>.</p><p>This code expires in 10 minutes. If you did not request this, ignore this email.</p>`
      });
    } catch (emailError) {
      console.error('Password reset email error:', emailError.message);
      await db.execute(
        `UPDATE users SET passwordResetOtpHash = NULL,
         passwordResetOtpExpiresAt = NULL,
         passwordResetLastSentAt = NULL,
         passwordResetAttempts = 0 WHERE id = ?`,
        [user.id]
      );
      return res.status(500).json({ success: false, message: 'Could not send reset email. Please try again later.' });
    }

    return res.status(200).json({ success: true, message: genericMessage });
  } catch (err) {
    console.error('Forgot password error:', err.message);
    return res.status(500).json({ success: false, message: 'Password reset request failed.' });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();
    const password = String(req.body.password || '');

    if (!email || !/^\d{6}$/.test(otp) || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'A valid email, 6-digit code and password of at least 6 characters are required.'
      });
    }

    const db = getDB();
    const [rows] = await db.execute(
      `SELECT id, email, passwordResetOtpHash, passwordResetOtpExpiresAt,
       passwordResetAttempts,
       (passwordResetOtpExpiresAt > NOW()) AS otpIsActive
       FROM users WHERE email = ? LIMIT 1`,
      [email]
    );
    const user = rows[0];

    if (!user || !user.passwordResetOtpHash || !Number(user.otpIsActive)) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset code. Please request a new one.' });
    }

    if (Number(user.passwordResetAttempts) >= OTP_MAX_ATTEMPTS) {
      return res.status(429).json({ success: false, message: 'Too many incorrect attempts. Please request a new reset code.' });
    }

    const expectedHash = hashOtp(otp, user.id, email);
    const actualHash = String(user.passwordResetOtpHash);
    const valid = expectedHash.length === actualHash.length &&
      crypto.timingSafeEqual(Buffer.from(expectedHash), Buffer.from(actualHash));

    if (!valid) {
      await db.execute(
        'UPDATE users SET passwordResetAttempts = passwordResetAttempts + 1 WHERE id = ?',
        [user.id]
      );
      return res.status(400).json({ success: false, message: 'Incorrect reset code.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await db.execute(
      `UPDATE users SET password = ?,
       passwordResetOtpHash = NULL,
       passwordResetOtpExpiresAt = NULL,
       passwordResetLastSentAt = NULL,
       passwordResetAttempts = 0
       WHERE id = ?`,
      [hashedPassword, user.id]
    );

    return res.status(200).json({ success: true, message: 'Password reset successfully. Please log in with your new password.' });
  } catch (err) {
    console.error('Reset password error:', err.message);
    return res.status(500).json({ success: false, message: 'Password reset failed.' });
  }
};


exports.verifyEmail = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();

    if (!email || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: 'A valid email and 6-digit verification code are required.'
      });
    }

    const db = getDB();
    const [rows] = await db.execute(
      `SELECT *, (emailVerificationOtpExpiresAt > NOW()) AS otpIsActive
       FROM users WHERE email = ? LIMIT 1`,
      [email]
    );
    const user = rows[0];

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid email or verification code.' });
    }

    if (user.isVerified) {
      return res.status(400).json({ success: false, message: 'Email is already verified.' });
    }

    if (!user.emailVerificationOtpHash || !user.emailVerificationOtpExpiresAt) {
      return res.status(400).json({ success: false, message: 'No active verification code. Please request a new one.' });
    }

    if (!Number(user.otpIsActive)) {
      return res.status(400).json({ success: false, message: 'Verification code has expired. Please request a new one.' });
    }

    if (Number(user.emailVerificationAttempts) >= OTP_MAX_ATTEMPTS) {
      return res.status(429).json({ success: false, message: 'Too many incorrect attempts. Please request a new code.' });
    }

    const expectedHash = hashOtp(otp, user.id, email);
    const actualHash = String(user.emailVerificationOtpHash);
    const valid = expectedHash.length === actualHash.length &&
      crypto.timingSafeEqual(Buffer.from(expectedHash), Buffer.from(actualHash));

    if (!valid) {
      await db.execute(
        `UPDATE users
         SET emailVerificationAttempts = emailVerificationAttempts + 1
         WHERE id = ? AND isVerified = FALSE`,
        [user.id]
      );

      return res.status(400).json({ success: false, message: 'Incorrect verification code.' });
    }

    await db.execute(
      `UPDATE users
       SET isVerified = TRUE,
           emailVerificationOtpHash = NULL,
           emailVerificationOtpExpiresAt = NULL,
           emailVerificationLastSentAt = NULL,
           emailVerificationAttempts = 0
       WHERE id = ? AND isVerified = FALSE`,
      [user.id]
    );

    const verifiedUser = await User.findById(user.id);
    return sendTokenResponse(verifiedUser, 200, res);
  } catch (err) {
    console.error('Email verification error:', err.message);
    return res.status(500).json({ success: false, message: 'Email verification failed.' });
  }
};

exports.resendVerification = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required.' });
    }

    const db = getDB();
    const [rows] = await db.execute(
      'SELECT id, name, email, isVerified, emailVerificationLastSentAt FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    const user = rows[0];

    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    if (user.isVerified) {
      return res.status(400).json({ success: false, message: 'Email is already verified.' });
    }

    if (user.emailVerificationLastSentAt) {
      const lastSent = new Date(user.emailVerificationLastSentAt).getTime();
      const elapsed = Date.now() - lastSent;
      const remaining = OTP_RESEND_COOLDOWN_SECONDS * 1000 - elapsed;

      if (remaining > 0) {
        return res.status(429).json({
          success: false,
          message: `Please wait ${Math.ceil(remaining / 1000)} seconds before requesting another code.`
        });
      }
    }

    const otp = createOtp();
    const otpHash = hashOtp(otp, user.id, email);

    await db.execute(
      `UPDATE users
       SET emailVerificationOtpHash = ?,
           emailVerificationOtpExpiresAt = DATE_ADD(NOW(), INTERVAL ? MINUTE),
           emailVerificationLastSentAt = NOW(),
           emailVerificationAttempts = 0
       WHERE id = ? AND isVerified = FALSE`,
      [otpHash, OTP_EXPIRY_MINUTES, user.id]
    );

    try {
      await sendVerificationOtp(user, otp);
    } catch (emailError) {
      console.error('Resend verification email error:', emailError.message);
      return res.status(502).json({ success: false, message: 'Could not send verification email. Please try again later.' });
    }

    return res.status(200).json({
      success: true,
      message: 'A new verification code has been sent to your email.'
    });
  } catch (err) {
    console.error('Resend verification error:', err.stack || err);
    return res.status(500).json({ success: false, message: 'Could not resend verification code.' });
  }
};

