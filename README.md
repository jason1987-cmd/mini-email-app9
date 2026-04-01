# Mini Email App Full

A simple Netlify project that can:
- send email using Gmail SMTP
- read inbox headers using Gmail IMAP
- open and read a selected email

## Setup

1. Install dependencies
   npm install

2. Create .env from .env.example

3. Run locally
   netlify dev

## Required environment variables
- GMAIL_USER
- GMAIL_APP_PASSWORD

## Notes
- Enable 2-Step Verification in your Google account
- Generate a Gmail App Password
- Make sure IMAP access is enabled in Gmail
