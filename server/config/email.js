const sendEmail = async ({ to, subject, html }) => {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not configured');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || 'PaperHub <onboarding@resend.dev>',
      to: [to],
      subject,
      html,
    }),
    signal: AbortSignal.timeout(15000),
  });

  const result = await response.json();

  if (!response.ok) {
    console.error('Resend API error:', response.status, result);
    throw new Error(result.message || result.name || 'Resend email failed');
  }

  console.log('Resend email accepted:', result.id);

  return result;
};

module.exports = { sendEmail };
