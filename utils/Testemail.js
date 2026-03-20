// Quick email test script
// Run: node utils/testEmail.js
require('dotenv').config();
const nodemailer = require('nodemailer');

console.log('Testing email with:');
console.log('GMAIL_USER:', process.env.GMAIL_USER);
console.log('GMAIL_PASS:', process.env.GMAIL_PASS ? '✅ Set (' + process.env.GMAIL_PASS.length + ' chars)' : '❌ NOT SET');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS
  }
});

transporter.verify((error, success) => {
  if (error) {
    console.log('\n❌ CONNECTION FAILED:');
    console.log(error.message);
    console.log('\nFix:');
    if (error.message.includes('Invalid login') || error.message.includes('Username and Password')) {
      console.log('→ Your Gmail App Password is wrong or not set');
      console.log('→ Go to: https://myaccount.google.com/apppasswords');
      console.log('→ Create app password for "StudySync"');
      console.log('→ Copy the 16-char password to GMAIL_PASS in .env');
    }
    if (error.message.includes('Less secure')) {
      console.log('→ Enable 2-Step Verification first at: https://myaccount.google.com/security');
    }
  } else {
    console.log('\n✅ Gmail connection successful! Sending test email...');
    transporter.sendMail({
      from: `"StudySync" <${process.env.GMAIL_USER}>`,
      to: process.env.GMAIL_USER,
      subject: '✅ StudySync Email Test',
      html: '<h2>Email is working! 🎉</h2><p>Your StudySync app can now send emails.</p>'
    }, (err, info) => {
      if (err) {
        console.log('❌ Send failed:', err.message);
      } else {
        console.log('✅ Test email sent! Check your inbox:', process.env.GMAIL_USER);
        console.log('Message ID:', info.messageId);
      }
    });
  }
});