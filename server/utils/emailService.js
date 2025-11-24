const nodemailer = require('nodemailer');

// Email configuration (use environment variables in production)
const emailConfig = {
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
};

// Create transporter (configure with your email service)
let transporter = null;

const initEmailService = () => {
  if (emailConfig.auth.user && emailConfig.auth.pass) {
    transporter = nodemailer.createTransport(emailConfig);
    console.log('Email service initialized');
  } else {
    console.warn('Email service not configured. Set SMTP_USER and SMTP_PASS environment variables.');
  }
};

/**
 * Send email
 */
const sendEmail = async (to, subject, html, text = null) => {
  if (!transporter) {
    // In development, just log that email would be sent
    if (process.env.NODE_ENV !== 'production') {
      console.warn(`📧 Email service not configured. Email would be sent to: ${to}`);
      console.warn(`   Subject: ${subject}`);
    }
    return { success: false, error: 'Email service not configured' };
  }

  try {
    const info = await transporter.sendMail({
      from: `"E-Commerce" <${emailConfig.auth.user}>`,
      to,
      subject,
      text: text || html.replace(/<[^>]*>/g, ''),
      html,
    });
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Email send error:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Send OTP email for email verification
 */
const sendOTPEmail = async (email, otp) => {
  // In development mode, log OTP to console
  if (process.env.NODE_ENV !== 'production' || !transporter) {
    console.log('\n========================================');
    console.log('📧 EMAIL VERIFICATION OTP (DEVELOPMENT MODE)');
    console.log('========================================');
    console.log(`To: ${email}`);
    console.log(`OTP Code: ${otp}`);
    console.log('This code expires in 15 minutes.');
    console.log('========================================\n');
  }

  const subject = 'Email Verification - OTP Code';
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .otp-box { background: #f4f4f4; padding: 20px; text-align: center; border-radius: 5px; margin: 20px 0; }
        .otp-code { font-size: 32px; font-weight: bold; color: #007bff; letter-spacing: 5px; }
        .footer { margin-top: 20px; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <h2>Email Verification</h2>
        <p>Thank you for signing up! Please use the following OTP code to verify your email address:</p>
        <div class="otp-box">
          <div class="otp-code">${otp}</div>
        </div>
        <p>This code will expire in 15 minutes.</p>
        <p>If you didn't create an account, please ignore this email.</p>
        <div class="footer">
          <p>This is an automated message, please do not reply.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail(email, subject, html);
};

/**
 * Send password reset email
 */
const sendPasswordResetEmail = async (email, resetToken, resetUrl) => {
  // In development mode, log reset link to console
  if (process.env.NODE_ENV !== 'production' || !transporter) {
    const resetLink = `${resetUrl}?token=${resetToken}`;
    console.log('\n========================================');
    console.log('🔐 PASSWORD RESET LINK (DEVELOPMENT MODE)');
    console.log('========================================');
    console.log(`To: ${email}`);
    console.log(`Reset Link: ${resetLink}`);
    console.log(`Token: ${resetToken}`);
    console.log('This link expires in 1 hour.');
    console.log('========================================\n');
  }

  const subject = 'Password Reset Request';
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .button { display: inline-block; padding: 12px 24px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { margin-top: 20px; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <div class="container">
        <h2>Password Reset Request</h2>
        <p>You requested to reset your password. Click the button below to reset it:</p>
        <a href="${resetUrl}?token=${resetToken}" class="button">Reset Password</a>
        <p>Or copy and paste this link into your browser:</p>
        <p>${resetUrl}?token=${resetToken}</p>
        <p>This link will expire in 1 hour.</p>
        <p>If you didn't request a password reset, please ignore this email.</p>
        <div class="footer">
          <p>This is an automated message, please do not reply.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail(email, subject, html);
};

/**
 * Send signup confirmation email
 */
const sendSignupConfirmationEmail = async (email, name) => {
  const subject = 'Welcome to E-Commerce!';
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
      </style>
    </head>
    <body>
      <div class="container">
        <h2>Welcome, ${name}!</h2>
        <p>Thank you for signing up with us. Your account has been created successfully.</p>
        <p>Please verify your email address to complete the registration.</p>
        <p>Happy shopping!</p>
      </div>
    </body>
    </html>
  `;

  return sendEmail(email, subject, html);
};

module.exports = {
  initEmailService,
  sendEmail,
  sendOTPEmail,
  sendPasswordResetEmail,
  sendSignupConfirmationEmail,
};

