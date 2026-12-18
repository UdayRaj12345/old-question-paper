const nodemailer = require('nodemailer');

const createTransporter = () => {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not configured');
  }

  return nodemailer.createTransport({
    host: 'smtp.resend.com',
    port: 465,
    secure: true,
    auth: {
      user: 'resend',
      pass: apiKey
    }
  });
};

const sendEmail = async ({ to, subject, html }) => {
  const transporter = createTransporter();

  return transporter.sendMail({
    from: process.env.EMAIL_FROM || 'PaperHub <onboarding@resend.dev>',
    to,
    subject,
    html
  });
};

module.exports = { sendEmail };
