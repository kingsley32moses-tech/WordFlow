# WordFlow — Smart Document Workspace

A responsive document workspace with a rich-text editor, writing/editing modes, browser voice input, document templates, local autosave, document library, DOCX/PDF/TXT/HTML export, DOCX/TXT/HTML/PDF import, optional Supabase authentication/cloud sync, and an AI provider gateway for OpenAI or Gemini.

## Run locally

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env` and fill in the values you want to use.
3. Run `npm install`.
4. Run `npm run dev`.
5. Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

For production-style local testing, run `npm run build` then `NODE_ENV=production npm start`.

## Deploy to Render

This repository includes `render.yaml` for a Node web service. Render build command: `npm install && npm run build`; start command: `npm start`; health check: `/api/health`.

Set these environment variables in Render:

- `NODE_ENV=production`
- `VITE_SUPABASE_URL` — your Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — your Supabase anon/public key
- `AI_PROVIDER=auto` (or `openai` / `gemini`)
- `OPENAI_API_KEY` and/or `GEMINI_API_KEY`
- Optional model overrides: `OPENAI_MODEL`, `GEMINI_MODEL`

Vite variables are embedded at build time. If you change `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` in Render, trigger a new deploy.

## Supabase setup

1. Create a Supabase project.
2. Open SQL Editor.
3. Run `supabase/schema.sql`.
4. Copy the project URL and anon key into the environment variables.
5. Enable the desired email authentication settings in Supabase Auth.

The current frontend uses local browser storage for documents when Supabase is not configured or the user is not signed in. Signed-in document upsert is enabled. For a production migration, add a one-time local-to-cloud migration flow and implement full cloud list/realtime synchronization before relying on multiple devices.

## Voice behaviour

The current release uses the browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) where supported. It is not universally supported across browsers and devices, and availability can vary by region and browser. Chrome-based browsers are recommended for initial testing. The UI reports unsupported browsers and microphone permission errors. A production-grade server speech provider (for example, a managed speech-to-text API with streaming support) can be added behind the speech adapter; it is not falsely represented as already configured.

Writing mode inserts recognized speech directly into the document. Editing mode requires selected text and sends the spoken instruction to the configured AI provider. AI edits are applied to the selected range; use the editor undo control to reverse an edit. Review AI-generated content before relying on it.

## Current scope and honest limitations

- Local autosave is active. Supabase sign-in and per-document cloud upsert are implemented; full cloud library hydration, realtime multi-device sync, and robust conflict resolution remain integration work.
- Browser speech recognition is implemented; a managed streaming speech provider and provider failover are not included yet.
- AI rewriting/proofreading routes are implemented for OpenAI and Gemini, but require API credentials and incur provider charges.
- PDF import extracts selectable text. OCR for scanned/image-only PDFs is not included.
- DOCX import/export and PDF/TXT/HTML export are included. Complex Word layout fidelity, tables, embedded images, headers/footers and page-perfect PDF rendering need further QA.
- Sharing UI and database schema are included, but sending invitations and collaborative editing are not yet implemented.
- Version history UI is included; automatic cloud snapshot creation/restore is not yet implemented.
- Browser-only local mode is not a substitute for a server backup. Export important documents until cloud backup is configured.

## Security notes

Never put provider API keys in `VITE_` variables. Keep OpenAI/Gemini keys on the server. Keep Supabase RLS enabled. Review policies and storage rules before opening the service to public users. Add rate limiting, abuse protection, email verification, backups and monitoring before commercial launch.
