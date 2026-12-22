# Surgical department timesheet

Web timesheet for surgical department duty logs. Works on phone and desktop browsers.
Data is stored in Neon Postgres, with Neon Auth sign-in and row-level security.

- Staff create an account and add their details; an admin approves them.
- Staff see and download only their own entries. Admins can download everyone's.

## Run
`index.html` is the built site; host it on any static host and add that address to Neon Auth's trusted domains.

To rebuild: `npm install && npm run build`. To use your own database, change the two URLs in `app.js` and run `schema.sql`.

Make the first admin in the Neon SQL editor:

    UPDATE profiles SET is_admin = true, is_approved = true WHERE emp_id = 'YOUR_ID';
