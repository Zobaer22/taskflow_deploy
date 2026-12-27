
require('./config/env');

const { sendPasswordResetEmail } = require('./services/emailService');

async function testEmail() {
  try {
    await sendPasswordResetEmail(
      'YOUR_GMAIL@gmail.com',
      'http://localhost:3000/reset-password/test-token'
    );

    console.log('Test email sent successfully!');
  } catch (error) {
    console.error('Email sending failed:', error.message);
  }
}

testEmail();
