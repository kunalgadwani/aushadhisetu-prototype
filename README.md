# AushadhiSetu — Standalone Prototype

A small, independent prototype of AushadhiSetu built with:

- HTML, CSS and vanilla JavaScript
- Node.js and Express
- MongoDB with Mongoose
- JWT authentication and bcrypt password hashing

This project is separate from the existing Next.js + Firebase application. It does not modify or depend on that repository.

## Prototype features

1. Doctor registration and login
2. Automatically assigned smallest available unique clinic IDs (`CLN-000001`, `CLN-000002`, ...)
3. Dashboard with patient and prescription counts
4. Patient registration, listing, search, editing and manual ID assignment, with age calculated from the patient's DD/MM/YYYY birthdate
5. Patient deletion when no prescriptions are linked; patient history is preserved otherwise
6. Prescription creation with multiple medicines
7. Clinic-scoped API queries: the clinic ID is taken from the authenticated doctor on the server, not trusted from the browser
8. Searchable reference catalogues for medicines, symptoms and tests
9. Printable consent, medical fitness and medical sickness forms combining Marathi, Hindi and English text in that order, with saved clinic and doctor details in the header and add-on-demand identification marks on certificates
10. Doctor profile management from the sidebar, including account and clinic-record deletion

## Requirements

- Node.js 18 or later (Node.js 20/22 recommended)
- npm
- MongoDB running locally, or a MongoDB Atlas connection string

## Run locally

1. Extract the ZIP and open the project folder in VS Code.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env`.
4. Set `MONGODB_URI` to your local MongoDB URI or MongoDB Atlas connection string.
5. Replace `JWT_SECRET` with a long, random secret.
6. Start the app:

   ```bash
   npm run dev
   ```

7. Open `http://localhost:5000` in your browser.
8. Register a doctor account, then add patients and prescriptions.

Clinic address, clinic hours and medical registration number can be added during registration or updated from the Forms page before printing clinic documents. Clinic hours use numeric 12-hour start/end fields with AM/PM selectors and are saved as `1:00 p.m. - to - 6:00 p.m.`; minutes are fixed at `:00`.

## Example MongoDB settings

Local MongoDB:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/aushadhisetu_prototype
```

MongoDB Atlas:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-host>/aushadhisetu_prototype?retryWrites=true&w=majority
```

Use your actual Atlas database user and cluster host. Do not commit `.env` or share database credentials.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register doctor and create clinic |
| POST | `/api/auth/login` | Doctor login |
| GET | `/api/auth/profile` | Get the authenticated doctor's profile |
| PUT | `/api/auth/profile` | Update the authenticated doctor's profile |
| DELETE | `/api/auth/account` | Delete the doctor's account and all clinic patients and prescriptions |
| PUT | `/api/auth/clinic-profile` | Update the clinic details printed on forms |
| GET | `/api/dashboard/summary` | Dashboard counts and recent patients |
| GET | `/api/patients` | List this clinic's patients |
| POST | `/api/patients` | Add a patient to this clinic |
| GET | `/api/patients/:id` | Get a patient belonging to this clinic |
| GET | `/api/patients/:id/prescriptions` | Patient visit history |
| GET | `/api/prescriptions` | List this clinic's prescriptions |
| POST | `/api/prescriptions` | Create a prescription for this clinic |

Protected endpoints require:

```http
Authorization: Bearer <JWT>
```

## Important prototype limitations

- This is a learning/demo prototype, not a production-ready medical records system.
- Use dummy patient information only. Before any real-world use, arrange a security and privacy review, HTTPS, secure token storage, audit logs, backups, access controls, retention policies and applicable legal/compliance review.
- The demo stores the JWT in browser `localStorage`; production authentication should use a carefully designed secure session approach.
- Clinic isolation is applied in API queries, but a production system needs comprehensive automated authorization tests for every endpoint and operation.
- Patient numbering uses a latest-ID lookup and may still collide under concurrent registrations; use a dedicated atomic sequence per clinic for production.
- Prescription records are a basic demonstration and are not a validated clinical prescribing workflow.
- No PDF printing, file uploads, patient portal, appointment scheduling or role-based staff access is included yet.

## Project structure

```text
aushadhisetu-prototype/
├── backend/
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   └── server.js
├── frontend/
│   ├── css/
│   ├── js/
│   │   ├── forms.js
│   │   └── profile.js
│   ├── index.html
│   ├── register.html
│   ├── dashboard.html
│   ├── profile.html
│   ├── patients.html
│   ├── prescriptions.html
│   ├── reference.html
│   └── forms.html
├── .env.example
├── .gitignore
└── package.json
```
