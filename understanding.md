# MedSys AI — Complete Project Understanding

> A shared-care platform where **doctors and patients work from one synchronized medical record**, supported by AI that reads that record, plus triage, lab OCR, symptom tracking, nearby-care search and appointment emails.

---

## Abstract

Healthcare data is usually split across doctors, labs and apps, so the doctor and the patient rarely look at the same, up-to-date picture. **MedSys AI** is a full-stack web platform that removes this gap. It gives every doctor and patient a dedicated portal and connects them through **one shared, bidirectionally synchronized care record**. Prescriptions, doctor notes, diet advice, follow-ups, symptoms, conditions, allergies and dose logs are written once and appear on both sides immediately; edits made on one side are written back to the original collections so every page stays consistent.

On top of this record the system adds **grounded AI assistance** (retrieval-augmented chat over the patient's own data, a symptom knowledge graph, lab-report OCR with trend extraction, specialty-routed medical models), **safety features** (emergency red-flag triage, medication-safety checks, AI guardrails, audit logging) and **clinical workflow tools** (command center, patient workspace, AI-assisted consultation suite with PDF prescriptions, analytics, appointment booking with email notification). Patients stay in control: they choose which registered doctors join their care team and can stop sharing at any time.

The platform is built with **React 19 + TypeScript + Vite + Tailwind v4** on the front end, **FastAPI + Pydantic v2** on the back end, **MongoDB Atlas** (separate doctor and patient databases) for storage, **Clerk** for authentication, and a multi-provider AI layer (**Ollama/MedGemma, Groq, Gemini**) with **Pinecone** (vector search) and **Supermemory** (memory graph).

**Keywords:** shared care record, patient-doctor synchronization, RAG, clinical decision support, triage, OCR, FastAPI, React, MongoDB.

---

## Table of Contents

- [Abstract](#abstract)
1. [Introduction](#1-introduction)
2. [The Problem (a real-world scenario)](#2-the-problem-a-real-world-scenario)
3. [The Solution We Proposed](#3-the-solution-we-proposed)
4. [How It Works (user journeys)](#4-how-it-works-user-journeys)
5. [Features in Detail (what each one does and how it works)](#5-features-in-detail-what-each-one-does-and-how-it-works)
6. [Architecture and Tech Stack](#6-architecture-and-tech-stack)
7. [Environment Variables (from `.env`)](#7-environment-variables-from-env)
8. [Data Model (MongoDB)](#8-data-model-mongodb)
9. [Security, Roles and Privacy](#9-security-roles-and-privacy)
10. [Backend: File-by-File](#10-backend-file-by-file)
11. [API Endpoint Reference](#11-api-endpoint-reference)
12. [Frontend: File-by-File](#12-frontend-file-by-file)
13. [Design System ("Nocturne")](#13-design-system-nocturne)
14. [Scripts and Tests](#14-scripts-and-tests)
15. [Running the Project](#15-running-the-project)
16. [Known Limitations and Notes](#16-known-limitations-and-notes)
17. [Glossary](#17-glossary)

---

## 1. Introduction

### Background

Modern care is delivered by many people over many months, but the information that describes a patient is stored in separate silos: the clinic's software, the lab's portal, the pharmacy's app and the patient's own notes. When one of these changes, the others do not. The result is repeated history-taking, outdated medication lists, missed symptoms between visits and AI tools that give generic answers because they cannot see the patient's real data.

### Motivation

The goal of MedSys AI is to make the *record* behave like the *conversation* it represents: when a doctor prescribes, the patient sees it; when the patient reports a symptom or takes a dose, the doctor sees it. AI is then added *on top of* that trusted record instead of being a disconnected chatbot.

### Objectives

1. Provide separate, role-appropriate **Doctor** and **Patient** portals.
2. Keep a **single synchronized record** with strict, patient-controlled access.
3. Offer **AI that is grounded in the record** and clearly defers to the doctor.
4. Detect **emergencies** early and guide the user to immediate help.
5. Reduce **clinical admin work** (notes, prescriptions, PDFs, lab reading, scheduling, email).
6. Keep the product **secure, auditable and easy to extend**.

### Scope

| In scope | Out of scope (current version) |
|---|---|
| Doctor and patient portals, shared record, care-team linking | Insurance, billing, e-pharmacy |
| AI chat, symptom graph, lab OCR, triage, document upload | Real-time video consultation |
| Appointments with email notification, nearby-facility map | Native mobile apps |
| Audit log, role-based access, dual-role accounts | Regulatory certification (HIPAA / similar) |

### Intended users

- **Patients** who want one place for their medicines, reports, symptoms, doctors and questions.
- **Doctors** who want an up-to-date, patient-reported record, AI assistance and faster documentation.
- **Developers / reviewers** who need a clear map of the system (this document).

### How to read this document

Sections 2-5 explain the *why* and *what* (problem, solution, journeys, features). Sections 6-9 explain the *how* (stack, configuration, data, security). Sections 10-17 are a technical reference (files, functions, endpoints, design system, scripts, running, limitations, glossary).

---

## 2. The Problem (a real-world scenario)

### Meet Ravi

Ravi is 42. He has **type 2 diabetes** and **hypertension**. In one month he:

- sees his **cardiologist**, who prescribes *Amlodipine*;
- sees a **general physician**, who prescribes *Metformin* and writes a note;
- uploads a **blood report PDF** to an app that nobody else can see;
- notices headaches and dizziness at home, and writes them in a notes app;
- asks a generic chatbot "is this dizziness normal?" — the chatbot knows nothing about his medicines or lab results.

### What goes wrong

| Pain point | What actually happens |
|---|---|
| **Fragmented records** | Each doctor, lab and app holds a different piece of the story. No one sees all of it. |
| **Stale information** | A doctor stops a medicine, but the patient's list still shows it. The patient adds a symptom, but the doctor only learns about it at the next visit. |
| **Re-entry and delay** | Patients re-explain their history at every visit. Doctors re-type notes into separate systems. |
| **Silent non-adherence** | Doctors cannot see whether doses were actually taken between visits. |
| **Unsafe or generic AI** | General chatbots are not grounded in the patient's own record and may give dosing advice or miss emergencies. |
| **Lab reports are opaque** | A scanned report is a picture. Trends (rising HbA1c over three readings) are invisible. |
| **Appointments are friction** | Booking is a phone call; the doctor may not notice the request. |
| **Emergencies are missed** | Words like "chest tightness with left arm pain" need an immediate emergency prompt, not a normal answer. |

### The core issue in one sentence

> **Care is a conversation between two people, but the *record* of that conversation lives in separate places that never stay in sync.**

---

## 3. The Solution We Proposed

**MedSys AI** is a web platform with **two portals (Doctor and Patient)** built on **one shared, continuously-synchronized care record**.

### Key ideas

1. **One shared record (`care_records`)** — prescriptions, doctor notes, diet advice, symptoms, conditions, allergies and dose logs live in a single collection that **both sides read and write**. Changes are also written back to the original collections so every page stays consistent.
2. **Patient-controlled care team** — a patient browses *all registered doctors*, adds the ones they trust and can **stop sharing at any time**.
3. **Grounded AI** — the chat assistant answers using the patient's own medicines, doctor notes, symptoms and uploaded documents (RAG + memory), and **defers to the doctor** for dosing/diagnosis.
4. **Safety first** — keyword and LLM **emergency triage** show a red-flag emergency card (call emergency services, nearest ER).
5. **Clinical tooling for doctors** — a command center, patient workspace, AI-assisted consultation suite (differential diagnosis, drug-safety checks, voice dictation, diet generation, PDF prescriptions), analytics and a clinical copilot.
6. **Operational glue** — appointment requests with availability slots, **email to the doctor** (Gmail API), lab-report OCR with trend charts, symptom knowledge graph, weather/AQI-aware tips and a nearby-facility map.

---

## 4. How It Works (user journeys)

### 3.1 Sign-up and role selection

```mermaid
flowchart LR
  A[Landing page] --> B[Sign in / Create account - Clerk]
  B --> C{Account has a profile?}
  C -- No --> D[Choose: Doctor or Patient]
  D --> E[Registration form -> POST /api/auth/register-*]
  C -- One role --> F[Open that portal]
  C -- Both roles --> G[Choose portal for this tab]
  E --> F
```

- There is **one** sign-in screen (no role chosen before login).
- After login, `GET /api/auth/me` returns which profiles exist (`roles: ["doctor","patient"]`).
- No profile -> asked once "Doctor or Patient?" -> the matching registration form creates the MongoDB record.
- One account may hold **both** a doctor and a patient profile; the *Switch portal* button chooses which one is active.

### 3.2 The shared care record (the heart of the project)

```mermaid
sequenceDiagram
  participant D as Doctor portal
  participant API as FastAPI
  participant DB as MongoDB (care_records + original collections)
  participant P as Patient portal
  D->>API: Finalize consultation (diagnosis, Rx, notes, diet, follow-up)
  API->>DB: Write prescriptions / consultations / patient_diet / appointments
  API->>DB: Mirror each item into care_records (idempotent)
  P->>API: GET medications, dashboard, shared records
  API-->>P: Same data (prescription, note, diet, follow-up)
  P->>API: Log dose / add symptom / edit profile
  API->>DB: Write original collections + mirror into care_records
  D->>API: GET shared records for the patient
  API-->>D: Dose logs, symptoms, self-reported medicines
```

**Two-way sync rules**

| Action | Primary write | Also visible via |
|---|---|---|
| Doctor finalizes a consultation | `prescriptions`, `consultations`, `patient_diet`, `appointments` | `care_records` (prescription, doctor_note, diet_advice, follow_up) |
| Doctor stops/resumes a prescription | `care_records` **and** `prescriptions.status` (write-back) | Patient's medication schedule |
| Patient logs a dose | `medication_logs` | `care_records` (medication_log) -> doctor sees adherence |
| Patient saves profile | `profiles` | `care_records` (self_reported_med, condition) |
| Patient adds a symptom | `symptoms` (+ Supermemory graph) | `care_records` (symptom) |
| Patient adds a medicine on the Doctors page | `care_records` **and** `profiles.medications` | Profile page, AI chat context |
| Doctor adds a note/diet on the Doctors page | `care_records` **and** a finalized `consultations` row / `patient_diet` | Patient dashboard, Diet page, PDF |

### 3.3 Patient "Doctors" page

1. Shows a **card for every registered doctor** (linked doctors first, with active-Rx count, next visit, shared record count).
2. Search filters by name, specialty or hospital.
3. Click a card -> doctor's page with profile, **Shared care record** panel (doctor-authored vs patient-authored items, add / stop / resume) and appointments.
4. Unlinked doctor -> **Add to my care team** (creates an active `doctor_patient` link). **Stop sharing** sets it inactive (the doctor loses access immediately).

### 3.4 Consultation workflow (doctor)

1. Open **Patients** -> pick a patient -> **Patient Workspace** (overview, timeline, labs, AI pre-brief, "what's new" since last visit).
2. **Start consultation** -> **Active Consultation Suite**: vitals, symptoms, voice dictation (Whisper), lab upload (OCR), AI decision support (differentials, drug interactions), diet generation, prescription builder with safety checks.
3. **Finalize** -> data syncs to the patient; a follow-up appointment is auto-created; a **PDF prescription** can be downloaded.

### 3.5 AI chat

- Patient chat sessions store messages in MongoDB; **Pinecone** stores document chunks for retrieval (RAG); **Supermemory** stores symptoms/documents/chat as a memory graph.
- `model_router` picks the LLM provider (local **Ollama/MedGemma**, **Groq**, or **Gemini**).
- `domain_adapter` can route a question to a specialty adapter (radiology, dermatology, cardiology, ...).
- `emergency_triage` / `triage` flag red-flag symptoms and the UI shows emergency actions.
- `med_safety` adds guardrails to prompts (never replace the doctor).

### 3.6 Appointments and email

1. Patient picks a linked doctor, a date and an available slot (`/api/appointments/availability`).
2. `POST /api/appointments/request` stores the request (`status: requested`) and, in the background, **emails the doctor** through the **Gmail API**.
3. The email's *From* shows "Patient Name via MedSys AI" and **Reply-To** is the patient's address.
4. The doctor confirms/declines from the Doctor Appointments page; the patient sees live status.

### 3.7 Other features

| Feature | What it does |
|---|---|
| **Home** | System status (Stable / Moderate / Serious from the symptom graph), weather and AQI, tips, symptom knowledge graph. |
| **MyData** | Upload medical documents; text is OCR'd, embedded, stored and citable in chat. |
| **Lab Reports** | OCR -> structured lab metrics -> trend charts for doctors. |
| **FindCare** | TomTom-powered map of nearby hospitals/clinics with filters and distance. |
| **Command Palette** | `Ctrl + K` quick navigation. |

---

## 5. Features in Detail (what each one does and how it works)

Each feature below lists **what it does**, **how it works** (step by step, with the main files), and **why it matters**.

### F1. Authentication and role onboarding

- **What it does:** One sign-in / sign-up screen; after login the user is asked once whether they are a **Doctor** or **Patient**; an account may hold both profiles.
- **How it works:**
  1. `AuthPage.tsx` renders Clerk's `<SignIn>` / `<SignUp>` themed with the Nocturne palette.
  2. After login `ProtectedLayout.tsx` calls `GET /api/auth/me`; the backend (`clerk_auth.get_current_user`) verifies the Clerk JWT against Clerk's JWKS and looks up `clerk_id` in `doctors` and `patients`.
  3. No record -> `ProfileSetup.tsx` -> `POST /api/auth/register-doctor` or `register-patient` creates the MongoDB document.
  4. One record -> straight to that portal; both -> a portal chooser; `NavShell` offers a *Switch portal* button.
- **Why it matters:** The role always comes from the server (which collection holds a record), never from the browser.

### F2. Care team (doctor directory and linking)

- **What it does:** The patient sees a card for every registered doctor, can search, add a doctor to their care team and stop sharing later.
- **How it works:** `GET /api/patient/doctors/directory/all` returns all doctors with a `linked` flag; `POST /api/patient/doctors/{id}/link` upserts an **active** row in `doctor_patient`; `DELETE` sets it to **inactive**. `verify_patient_access()` allows a doctor to read a patient only while the link is active, so unlinking removes access immediately.
- **Why it matters:** Consent is explicit and reversible.

### F3. Shared care record (the synchronization engine)

- **What it does:** Keeps doctor and patient views identical for prescriptions, notes, diet advice, follow-ups, dose logs, symptoms, conditions, allergies and self-reported medicines.
- **How it works:**
  1. **Mirror:** whenever an existing flow writes a primary record (finalize consultation, log dose, save profile, log symptom), `care_record_service.mirror()` upserts a matching document in `care_records`, keyed by `source.collection + source.id` (unique index) so repeating the call never creates duplicates.
  2. **Create from the shared UI:** `POST /api/shared/patients/{id}/records` calls `create_record()`, which also writes the matching primary collection (for example a new prescription inserts into `prescriptions`; a doctor note inserts a finalized `consultations` row; diet advice upserts `patient_diet`; a patient medicine is pushed into `profiles.medications`).
  3. **Edit / stop / resume:** `PATCH /api/shared/records/{id}` updates the record, increments `version`, writes an audit event and calls `_write_back()` so the original collection reflects the change (for example `prescriptions.status`).
  4. **Role rules:** doctors can write every type; patients only patient-side types and only edit their own entries.
  5. The `SharedRecordsPanel.tsx` UI polls every 20 seconds so each side sees the other's changes.
- **Why it matters:** One source of truth without breaking the older pages that still read the original collections.

### F4. Patient Home: system status and symptom knowledge graph

- **What it does:** Shows a Stable / Moderate / Serious status, a graph of logged symptoms, today's weather and AQI and a tip.
- **How it works:** `GET /home/snapshot` combines `weather.get_environment_snapshot()`, `model_router.generate_general_tip()` and `supermemory_client.build_graph()`. Symptoms stored in Supermemory become graph **nodes** (frequency, dates, category) and **edges** (co-occurrence / precedes, with a day gap). `describe_status()` asks the LLM to judge severity (with a keyword fallback) and returns the banner text; `ai_graph_builder` enriches the graph with clinical knowledge. The frontend draws it in `KnowledgeGraphCard.tsx` as an SVG.
- **Why it matters:** Patterns across days (headache + dizziness + chest tightness) become visible.

### F5. Symptom logging

- **What it does:** Patient adds or removes a symptom from Home, chat or the Doctors page.
- **How it works:** `POST /symptoms` -> `normalize_symptom_name()` (LLM turns "my head is pounding" into "headache") -> `supermemory_client.log_symptom()` stores it with the date and frequency -> graph enrichment runs in the background -> the symptom is mirrored into `care_records` so the doctor sees it. Delete marks the shared record *resolved*.

### F6. AI chat (patient) - the RAG pipeline

- **What it does:** Answers health questions using the patient's own context, with citations to selected documents.
- **How it works** (`chat.post_session_message`):
  1. **Adapter resolution** (`domain_adapter.resolve_adapter`): an `@radiology`-style tag, the UI choice, keyword scoring or an LLM classifier picks a specialty adapter.
  2. **Emergency triage** (`triage.eval_triage`): if a red flag is detected, a high-priority emergency message is stored and returned immediately and normal answers are suppressed.
  3. **Optional web search:** the user's *Deep search* toggle, or `model_router.decide_web_search`, runs `web_search.deep_search` (DuckDuckGo + Firecrawl scrape); results are stored for retrieval.
  4. **Context assembly:** patient profile and conditions, medicines (profile **plus doctor-prescribed**), longitudinal symptom memory (knowledge graph), live environment snapshot and **RAG excerpts** retrieved from the user's Pinecone namespace (`rag.retrieve`).
  5. **Generation:** the focused question goes to the remote **MedGemma** specialty adapter when configured; the main model (`model_router.generate_reply`) writes the final answer with a specialty preamble and `med_safety` guardrails.
  6. **After-answer work:** `quick_options.generate_quick_options` creates reply chips; entities are extracted to track symptoms/medications; the session title is refined by the LLM; messages are stored in MongoDB and Pinecone for future recall.
- **Why it matters:** The assistant knows the patient's medicines and doctor notes, and never replaces the doctor.

### F7. MyData (document upload)

- **What it does:** Upload reports or prescriptions and use them as sources in chat.
- **How it works:** `POST /mydata/upload` -> `ocr.extract_text_from_file()` (native PDF text via PyMuPDF, or a vision model for images/scans) -> `model_router.classify_document()` -> `generate_report()` summary -> `rag.ingest_report()` chunks (800 chars, 150 overlap) into Pinecone under the user's namespace and logs the document to Supermemory -> a `sources` card appears in the UI.

### F8. Lab reports, OCR and trends

- **What it does:** Turns a lab PDF/image into structured metrics (value, unit, reference range, abnormal flag) and charts changes over time for the doctor.
- **How it works:** `POST /api/documents/upload` runs `hybrid_db_service.ingest_unified_medical_document()` (save file -> OCR -> LLM report -> `extract_lab_metrics`) and stores `raw_lab_documents`, `lab_reports`, `lab_metrics`. `GET /api/doctor/patient/{id}/lab-trends` groups metrics by name into time series with a trend direction.

### F9. Medication tracker and adherence

- **What it does:** Patient sees active prescriptions as a schedule and logs each dose as *taken* or *skipped*; the doctor sees adherence.
- **How it works:** `GET /api/patient/medications` maps active `prescriptions` to schedules (`_map_prescription_to_schedule`); `POST /medications/log` writes `medication_logs` and mirrors a `medication_log` shared record; `patient_context_service.compute_adherence_rate()` computes taken / logged for the doctor's workspace and "what's new" view.

### F10. Diet manager

- **What it does:** Shows the doctor's diet plan and lets the patient log meals.
- **How it works:** The doctor's recommendations are stored in `patient_diet` (from sign-off or from the Doctors page); `GET /api/patient/diet` returns the plan and recent `meal_logs`; doctors can also generate a plan with `POST /api/doctor/generate-diet-plan` (LLM).

### F11. Appointments with email notification

- **What it does:** Patient books a slot with a linked doctor; the doctor is emailed and confirms or declines.
- **How it works:**
  1. `GET /api/appointments/availability` marks the doctor's default daily slots as available or booked for the chosen date.
  2. `POST /api/appointments/request` stores the request (`status: requested`) and queues a background task.
  3. `email_service` exchanges the **Gmail OAuth refresh token** for an access token and calls the Gmail `messages.send` API. *From* = "Patient Name via MedSys AI"; *Reply-To* = the patient; the HTML is escaped; placeholder addresses are skipped; the outcome is saved as `email_status`.
  4. The doctor acts through `POST /api/appointments/{id}/action`; the patient's page polls for status changes.

### F12. Emergency triage and safety guardrails

- **What it does:** Detects possible emergencies (chest pain with arm pain, stroke signs...) and shows an emergency card with "Call emergency" and "Nearest ER" actions.
- **How it works:** `emergency_triage.evaluate_emergency_triage` (keyword rules) and `triage.eval_triage` (LLM classification) set `isRedFlag`; `MessageBubble.tsx` renders the red-flag card. `med_safety.apply_safety_guardrails` adds "you are not a doctor" rules to every prompt.

### F13. Find Care (nearby facilities)

- **What it does:** Interactive map and list of hospitals/clinics with specialty and type filters and distance.
- **How it works:** `GET /facilities` -> `facilities_service.search_nearby_facilities()` merges seeded Bengaluru locations with live **TomTom** POI search, computes distance with `haversine_km`; `MapView.tsx` draws MapLibre markers and `FacilityCard.tsx` lists results.

### F14. Environment awareness

- **What it does:** Shows temperature, humidity, AQI category and pollutants, plus a personalized tip.
- **How it works:** `weather.get_environment_snapshot()` fetches OpenWeather weather + air pollution concurrently (cached ~10 minutes), converts PM2.5/PM10 to an AQI and `tip_for()` adapts the advice to AQI and active symptoms.

### F15. Profiles (patient and doctor)

- **Patient:** editable demographics, vitals, emergency contact; BMI is computed from height/weight; conditions and medicines found in uploaded documents are merged in (`_dedupe_*`); saving mirrors medicines and conditions into the shared record.
- **Doctor:** bio, title, hours, specializations and certifications stored in `doctor_profiles`; shown to patients on the doctor's page.

### F16. Doctor Command Center

- **What it does:** Landing dashboard with KPI tiles (patients, today's appointments, pending lab reviews, triage alerts), a **priority queue** of alerts and today's schedule.
- **How it works:** `GET /api/doctor/command-center` aggregates the doctor's patients (`_get_doctor_patient_ids`), counts, `alerts` sorted by severity and today's `appointments`.

### F17. Patient Workspace (360-degree view)

- **What it does:** One page per patient: overview, shared record, timeline, lab trends, AI pre-consultation brief, "what's new since last visit", evidence trace and custom history summary.
- **How it works:** Endpoints under `/api/doctor/patient/{id}/...` call `build_patient_context()` and the LLM: `pre-brief` writes concerns and discussion topics, `timeline-analysis` explains changes over time, `whats-new` compares events since the last finalized consultation, `evidence` returns the records behind an insight, `custom-summary` summarizes the last N consultations or days.

### F18. Active Consultation Suite

- **What it does:** Guides a visit from intake to sign-off.
- **How it works:**
  1. `POST /consultations` creates a draft with symptoms and vitals.
  2. Voice: the browser records audio -> `/chat/transcribe` (Groq Whisper) -> `POST /voice-parse` structures it.
  3. `POST /consultations/{id}/ai-assist` -> `doctor_ai_service` returns differentials, drug-interaction warnings and lifestyle advice.
  4. `GET /patient/{id}/safety-check` screens proposed medicines against allergies and current medication.
  5. Diet plan generation and lab orders are available inline.
  6. `POST /finalize` stores diagnosis, notes, prescriptions, diet and follow-up, auto-books the follow-up, mirrors everything to the shared record and writes an audit event.
  7. `GET /consultations/{id}/pdf` builds the prescription PDF with ReportLab.

### F19. Clinical Copilot

- **What it does:** A doctor-facing AI chat for general clinical questions (not tied to one patient).
- **How it works:** `POST /api/doctor/copilot/chat` and the shared chat pipeline use the doctor's profile as context; sessions are stored in `ai_chat_sessions` / `ai_chat_messages` and insights in `ai_generated_insights`.

### F20. Analytics and multi-patient comparison

- **What it does:** Practice-level numbers (patients, weekly consultations, pending labs, alerts, trends) and side-by-side patient cards.
- **How it works:** `GET /api/doctor/analytics` aggregates only this doctor's panel; `GET /api/doctor/compare` builds comparison cards and an AI summary for the selected patients.

### F21. Patient onboarding wizard and invitations

- **What it does:** A doctor can create a patient in three steps (identity, medical history, clinical notes) and send an invitation; the patient activates the account from an email token.
- **How it works:** `POST /api/auth/add-patient-wizard` creates the patient, link, conditions, allergies and first consultation; `GET /api/auth/invitation/{token}` and `POST /api/auth/activate-patient` let the patient claim it. Self-registration with the same email *claims* a doctor-created record.

### F22. Productivity and observability

- **Command Palette (`Ctrl + K`):** quick navigation in `CommandPalette.tsx`.
- **Audit log:** `audit_service.log_audit_event` records who did what to which patient (logins to data, creates, edits, exports).
- **Error handling:** `ErrorBoundary`, `LoadError` and retry screens keep failures visible and recoverable.

---

## 6. Architecture and Tech Stack

```mermaid
flowchart TB
  subgraph Browser
    FE[React 19 + TypeScript + Vite + Tailwind v4]
  end
  subgraph Backend[FastAPI backend - Python]
    R[Routers] --> S[Services]
    S --> M[(MongoDB Atlas<br/>medsys_doctor + medsys_patient)]
  end
  FE -- REST + Clerk JWT --> R
  S --> LLM[Ollama MedGemma / Groq / Gemini]
  S --> PC[Pinecone vector DB]
  S --> SM[Supermemory]
  S --> OW[OpenWeather]
  S --> TT[TomTom]
  S --> FC[Firecrawl / DuckDuckGo]
  S --> GM[Gmail API]
  FE --> CK[Clerk auth]
  R --> CK
```

### Technology table

| Layer | Technology | Purpose |
|---|---|---|
| Frontend framework | **React 19**, **TypeScript 6**, **Vite 8** | SPA, fast dev server, typed code |
| Styling | **Tailwind CSS v4** (`@theme` tokens), custom CSS | Design system "Nocturne" |
| Animation | **framer-motion 13** + CSS 3D + Canvas | Scroll-driven 3D landing, animated backdrop |
| Icons | **lucide-react** | Icon set (no emojis) |
| Routing | **react-router-dom 7** | Pages, protected routes |
| Markdown | **react-markdown**, **remark-gfm** | Rich chat replies (tables, lists) |
| Maps | **maplibre-gl**, **@tomtom-org/maps-sdk** | FindCare map |
| Auth (client) | **@clerk/clerk-react** | Sign-in/up UI, session tokens |
| Fonts | Space Grotesk, Inter, IBM Plex Mono (`@fontsource`) | Typography |
| Backend framework | **FastAPI 0.115**, **Uvicorn** | Async REST API |
| Validation | **Pydantic v2** | Request/response models |
| Database | **MongoDB Atlas** via **PyMongo 4.10** | Two logical DBs: doctor + patient |
| Auth (server) | **PyJWT (crypto)** + Clerk JWKS | Verify Clerk tokens, role resolution |
| HTTP client | **httpx** | Calls to LLMs, Gemini, Gmail, TomTom, etc. |
| LLMs | **Ollama** (local, MedGemma), **Groq**, **Gemini** | Chat, reports, extraction, classification |
| Vector search | **Pinecone** (+ records plugin) | RAG retrieval |
| Memory graph | **Supermemory** | Symptom graph, chat/document memory |
| OCR | **PyMuPDF**, **pypdf**, vision LLM (Groq/Ollama) | Read scanned reports |
| PDF | **ReportLab** | Prescription / consultation PDF |
| Web search | **ddgs** (DuckDuckGo), **Firecrawl** | "Deep search" in chat |
| Weather/AQI | **OpenWeather** | Environment card + tips |
| Facilities | **TomTom Search API** | Nearby hospitals/clinics |
| Email | **Gmail API** (OAuth2 refresh token) | Appointment request emails |
| Lint/types | **oxlint**, **tsc** | Code quality |

---

## 7. Environment Variables (from `.env`)

> Only variable **names** are listed here, never secret values.

### Backend (`backend/.env`)

| Variable | Used for |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `MONGODB_DOCTOR_DB` | Database holding doctor accounts/profiles only (`doctors`, `doctor_profiles`) |
| `MONGODB_PATIENT_DB` | Database holding everything patient-related |
| `CORS_ORIGINS` | Allowed frontend origins |
| `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY` | Clerk token verification (issuer is derived from the publishable key) |
| `OLLAMA_HOST`, `OLLAMA_MODEL`, `OLLAMA_VISION_MODEL` | Local LLM (MedGemma) and local vision/OCR model |
| `MEDGEMMA_ADAPTER_URL` | Remote specialty-adapter endpoint for `domain_adapter` |
| `GROQ_API_KEY`, `GROQ_MODEL` | Groq cloud LLM (fallback when no Ollama model) and Whisper speech-to-text |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Google Gemini provider |
| `PINECONE_API_KEY`, `PINECONE_INDEX` | Vector database for RAG |
| `SUPERMEMORY_API_KEY`, `SUPERMEMORY_CONTAINER_TAG` | Symptom graph / memory store |
| `FIRECRAWL_API_KEY` | Full-page scraping for deep search |
| `OPENWEATHER_API_KEY` | Weather and air quality |
| `TOMTOM_API_KEY` | Nearby facility search |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER` | Gmail API email sending (all four required) |
| *(optional)* `GMAIL_SENDER_NAME`, `APP_BASE_URL`, `MEDSYS_DEMO_MODE`, `LOCATION_*` | Email display name, link base URL, demo mode, default location |

### Frontend (`frontend/.env`)

| Variable | Used for |
|---|---|
| `VITE_API_BASE_URL` | Backend base URL (if unset the client throws; no mock data) |
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk provider |
| `VITE_TOMTOM_API_KEY` | Map tiles/SDK |

---

## 8. Data Model (MongoDB)

Two databases on one cluster. **Doctor identity data never lives in the patient DB**; patient documents may carry a plain `doctor_id` reference.

### `medsys_doctor`

| Collection | Content |
|---|---|
| `doctors` | `id`, `name`, `email`, `phone`, `specialization`, `license_number`, `hospital_name`, `experience_years`, `clerk_id` |
| `doctor_profiles` | Editable doctor profile keyed by `clerkUserId` (bio, title, hours, certifications) |

### `medsys_patient`

| Collection | Content |
|---|---|
| `patients` | Demographics, `patient_id_code`, `clerk_id`, emergency contact |
| `doctor_patient` | **Care-team link**: `doctor_id`, `patient_id`, `status` (`active`/`inactive`) |
| `care_records` | **Shared record**: `type`, `payload`, `patient_id`, `doctor_id`, `created_by_role`, `status`, `source`, `version` |
| `consultations` | Sessions: symptoms, doctor notes, diagnosis, diet advice, follow-up, status |
| `prescriptions` | Medication orders linked to a consultation |
| `medication_logs` | Patient dose events (taken/skipped) |
| `patient_diet`, `meal_logs` | Doctor diet plan, patient meal logs |
| `appointments` | Requests/bookings incl. `email_status` |
| `alerts` | Triage alerts for doctors |
| `lab_reports`, `lab_metrics`, `raw_lab_documents` | OCR'd reports and structured metrics |
| `vitals`, `allergies`, `patient_conditions`, `patient_snapshots` | Clinical facts |
| `profiles` | Patient profile (legacy shape: `clerkUserId`, `conditions[]`, `medications[]`) |
| `symptoms`, `sources`, `chat_sessions`, `chat_messages` | Symptom log, RAG sources, chat history |
| `ai_chat_sessions`, `ai_chat_messages`, `ai_generated_insights` | Doctor copilot / AI insights |
| `audit_logs` | Who did what to whose data |

### `care_records` types

`prescription`, `doctor_note`, `diet_advice`, `follow_up` (doctor-authored) and `medication_log`, `self_reported_med`, `condition`, `allergy`, `symptom`, `vital` (patient-authored; doctors can also add them).

---

## 9. Security, Roles and Privacy

- **Authentication:** Clerk issues JWTs. `clerk_auth.py` verifies them with Clerk's JWKS and maps `clerk_id` to a doctor and/or patient record. Role is decided by **which collection has a record**, never by a client claim.
- **Dual roles:** if both records exist, `X-User-Role` only *chooses between existing records*; it can never grant a role the account lacks.
- **Authorization:** `require_role("doctor"|"patient")` guards routes; `verify_patient_access()` lets a patient see only themselves and a doctor see only **actively linked** patients.
- **Audit:** `log_audit_event` writes create/update/read actions to `audit_logs`.
- **Patient consent:** the patient chooses and can end each doctor link.
- **Demo mode:** with `MEDSYS_DEMO_MODE`, sessions without Clerk get isolated per-browser demo accounts (used for testing).
- **Email safety:** header injection is neutralised, patient text is HTML-escaped, placeholder addresses are skipped.
- **AI safety:** guardrails in prompts, emergency triage, "AI is not a doctor" messaging.

---

## 10. Backend: File-by-File

Root: `backend/`

| File | Purpose |
|---|---|
| `requirements.txt` | Python dependencies |
| `run.ps1` | Starts Uvicorn with the project's `.venv` (`--reload --port 8000`) |
| `medsys.db`, `medsys_backup.json` | Legacy SQLite/JSON from before the MongoDB migration (not used by the running app) |
| `uploads/` | Uploaded files served at `/uploads` |
| `.env`, `.env.example` | Configuration (example has empty placeholders) |

### 8.1 Core (`backend/app/`)

| File | What it does |
|---|---|
| `main.py` | Creates the FastAPI app, calls `init_collections()`, mounts `/uploads`, adds CORS, registers all routers (health, facilities, auth public; doctor/patient/appointments/documents/shared self-authenticating; home/chat/profile/symptoms/mydata behind `require_clerk_auth`). `root()` returns a status message. |
| `config.py` | `Settings` class reads every environment variable; `_clerk_issuer_from_publishable_key()` decodes the Clerk frontend domain to build the JWT issuer URL. |
| `db.py` | `_get_client()` lazy singleton `MongoClient`; `get_doctor_db()` / `get_patient_db()` return the two databases; `init_collections()` creates unique `id` indexes, extra indexes (including `care_records`) at startup. **No sample data is seeded.** |
| `models.py` | Legacy Pydantic models: environment snapshot, symptom graph (`GraphNode`, `GraphEdge`, `KnowledgeGraph`), `HomeSnapshot`, chat (`ChatSource`, `ChatMessage`, `ChatSession`), `Facility`, patient `ProfileIn/ProfileRecord`, `DoctorProfileRecord`. |
| `models_v2.py` | Clinical Pydantic models: auth/registration (`DoctorRegistrationIn`, `PatientSelfRegistrationIn`, wizard steps), appointments (`AppointmentCreateIn`, `AppointmentRecord` with `email_status`), medications/diet, `ConsultationCreateIn/FinalizeIn/Session`, labs (`LabMetric`, `LabReportRecord`, `LabMetricTrend`), analytics, comparison, command-center, copilot, audit log record. |

### 8.2 Routers (`backend/app/routers/`)

| File | Endpoints / responsibility |
|---|---|
| `health.py` | `GET /health` — model provider reachability (`ModelStatus`). |
| `auth.py` | `get_me()` -> `{role, roles, hasProfile}`; `register_patient_account()` (also claims doctor-created records by email, and currently links the new patient to existing doctors); `register_doctor_account()`; `add_patient_wizard()` (doctor creates a patient + invitation); `get_invitation_details()`, `activate_patient_account()` (invite-token activation); `calculate_age()` helper. |
| `profile.py` | Patient profile `GET/PUT /profile` (`get_profile` merges profile with documents/graph-extracted conditions and medicines; `save_profile` computes BMI, syncs `patients`, then `_mirror_profile()` mirrors medicines/conditions into `care_records`); doctor profile `GET/PUT /profile/doctor`; `_dedupe_*` helpers. |
| `home.py` | `GET /home/snapshot` — builds status, environment, tips and knowledge graph for the Home page. |
| `symptoms.py` | `GET/POST/DELETE /symptoms` — normalizes a symptom with the LLM, stores it, enriches the graph in the background, mirrors to `care_records`; delete marks the shared record resolved. |
| `chat.py` | Chat sessions and messages (`list/create/delete_session`, `get_session_messages`, `post_session_message` = the main RAG + memory + tools pipeline), `_aggregate_patient_ehr_context()` (builds patient/doctor grounding), sources CRUD, `transcribe_audio()` (Whisper). |
| `mydata.py` | `POST /mydata/upload` — OCR + classify + report + RAG ingest of a document. |
| `documents.py` | `GET /api/documents/lab-reports`, `POST /api/documents/upload` (lab report pipeline); `_target_patient()` enforces patient-self / linked-doctor access. |
| `facilities.py` | `GET /facilities` — nearby facilities via TomTom. |
| `appointments.py` | `get_doctor_availability()` (time slots), `request_appointment()` (stores + `_notify_doctor()` background email), `list_doctor_appointments()`, `list_patient_appointments()`, `process_appointment_action()` (confirm/decline/etc.), `get_patient_latest_appointment_update()`. |
| `patient.py` | Patient portal: `_doctor_card()`, `list_my_doctors()`, `doctor_directory()`, `link_doctor()`, `unlink_doctor()`, `get_my_doctor()`, `get_patient_dashboard()`, `get_patient_medications()`, `log_medication_dose()`, `get_patient_diet_plan()`, `log_patient_meal()`, `patient_clarification_chat()` (grounded Q&A with triage), `download_patient_consultation_pdf()`. |
| `doctor.py` | Doctor portal (largest file): `get_doctor_command_center()`, assigned-patient list/search/link, `get_whats_new()`, `get_evidence_explanation()`, `parse_structured_voice_notes()`, `get_doctor_analytics()`, `compare_patients()`, workspace overview/timeline/pre-brief/lab-trends, copilot chat, consultation `create` / `ai-assist` / `finalize` (writes prescriptions, diet, follow-up and mirrors to `care_records`), PDF download, medication `safety-check`, diet-plan generation, lab orders, custom history summary. |
| `shared.py` | **Shared record API**: `list_records()`, `add_record()` (symptoms also feed the Home graph), `patch_record()` (edit/stop/resume with role rules). `_resolve()` maps `me` to the signed-in patient. |

### 8.3 Services (`backend/app/services/`)

| File | Functions (rough idea) |
|---|---|
| `clerk_auth.py` | `AuthenticatedUser`; `_decode_bearer_token()` verify JWT; `get_current_user()` resolve user/role (supports dual roles + demo mode); `require_verified_clerk_session()` for registration; `require_role()`; `verify_patient_access()`; `_provision_demo_account()`. |
| `care_record_service.py` | `mirror()` idempotent copy of a primary row into `care_records`; `create_record()` (also writes the matching primary collection: prescription, consultation, diet, allergy, profile); `update_record()` (+ `_write_back()` to prescriptions/profile); `list_records()`; `can_write_type()` role rules. |
| `email_service.py` | `is_configured()`; `send_email()` (OAuth refresh-token -> Gmail send, never raises); `send_appointment_request_email()` builds the HTML + text message. |
| `audit_service.py` | `log_audit_event()` writes an audit row. |
| `model_router.py` | Central LLM gateway: `active_provider()`, `check_reachable()`, `complete_gemini()`, `_complete()` (Ollama/Groq/Gemini), `generate_reply()`, `generate_completion()`, `generate_report()`, `classify_document()`, `extract_lab_metrics()`, `extract_medical_history()`, `extract_chat_entities()`, `generate_chat_title()`, `generate_general_tip()`, `decide_web_search()`. |
| `domain_adapter.py` | Specialty routing: `parse_explicit_adapter_tag()` (`@radiology`), `score_adapter_keywords()`, `classify_implicit_adapter()`, `classify_adapter_with_llm()`, `resolve_adapter()`, `call_remote_medgemma_adapter()`, `build_specialty_prompt_preamble()`. |
| `rag.py` | `_chunk_text()`, `ingest_report()`, `store_web_content()`, `store_chat_message()`, `retrieve()` (Pinecone). |
| `pinecone_client.py` | `get_index()`, `upsert_records()`, `delete_by_source()`, `search()`. |
| `supermemory_client.py` | Symptom/medication/document/chat memory (`log_symptom`, `delete_symptom`, `list_all_symptoms`, `log_document`, ...), `build_graph()`, `describe_status()` (LLM severity with keyword fallback), `reachable()`. |
| `ai_graph_builder.py` | `normalize_symptom_name()`, `build_llm_knowledge_graph()`, `enrich_graph_with_clinical_knowledge()`, cached knowledge helpers. |
| `symptom_tracker.py` | Symptom state for chat memory: `update_symptom_state()`, `resolve_symptom()`, `get_patient_symptom_summary()`, `format_medical_memory_block()`. |
| `hybrid_db_service.py` | `ingest_unified_medical_document()` (OCR -> report -> metrics -> Mongo + Pinecone + Supermemory), `process_and_store_lab_report()`, `store_ai_chat_message()`, `save_ai_insight()`, `finalize_doctor_clinical_decision()`. |
| `patient_context_service.py` | `build_patient_context()` (single aggregate of demographics, conditions, Rx, vitals, labs, alerts), `compute_adherence_rate()`, `get_whats_new_changes()`, `get_evidence_trace()`. |
| `doctor_ai_service.py` | `generate_doctor_ai_support()` — differentials, drug interactions, lifestyle advice for a consultation. |
| `emergency_triage.py` / `triage.py` | `evaluate_emergency_triage()` keyword red-flag check; `eval_triage()` LLM-assisted triage. |
| `med_safety.py` | `apply_safety_guardrails()` appended to system prompts. |
| `quick_options.py` | `generate_quick_options()` — suggested reply chips. |
| `ocr.py` | `extract_text_from_file()`, `images_from_upload()`, `extract_text()` using vision models (Groq/Ollama). |
| `pdf_service.py` | `generate_consultation_pdf()` — ReportLab prescription/summary PDF. |
| `facilities_service.py` | `haversine_km()`, `search_nearby_facilities()` (TomTom categories). |
| `weather.py` | `get_environment_snapshot()`, AQI sub-index calculators, `tip_for()`. |
| `web_search.py` | `deep_search()` — DuckDuckGo + page scrape for the chat "Deep search". |
| `mock_data.py` | Blank defaults (profile, doctor profile) and a few static strings. |

---

## 11. API Endpoint Reference

| Prefix | Notable endpoints |
|---|---|
| `/health` | `GET /health` |
| `/api/auth` | `GET /me`, `POST /register-patient`, `POST /register-doctor`, `POST /add-patient-wizard`, `GET /invitation/{token}`, `POST /activate-patient` |
| `/api/doctor` | `GET /command-center`, `/patients`, `/patients/search`, `POST /patients/link`, `GET /patient/{id}/overview|timeline|timeline-analysis|pre-brief|lab-trends|whats-new|evidence|safety-check`, `POST /consultations`, `POST /consultations/{id}/ai-assist|finalize`, `GET /consultations/{id}/pdf`, `GET /analytics`, `GET /compare`, `POST /copilot/chat`, `POST /voice-parse`, `POST /generate-diet-plan`, `POST /lab-orders`, `POST /patient/{id}/custom-summary` |
| `/api/patient` | `GET /doctors`, `/doctors/directory/all`, `/doctors/{id}`, `POST|DELETE /doctors/{id}/link`, `GET /dashboard`, `/medications`, `POST /medications/log`, `GET /diet`, `POST /diet/meals`, `POST /chat`, `GET /consultations/{id}/pdf` |
| `/api/shared` | `GET|POST /patients/{id|me}/records`, `PATCH /records/{id}` |
| `/api/appointments` | `GET /availability`, `POST /request`, `GET /doctor-queue`, `/patient-queue`, `POST /{id}/action`, `GET /patient-latest-update` |
| `/api/documents` | `GET /lab-reports`, `POST /upload` |
| `/home` `/chat` `/profile` `/symptoms` `/mydata` `/facilities` | Home snapshot, chat sessions/messages/sources/transcribe, profile get/put (+doctor), symptoms CRUD, document upload, facilities search |

---

## 12. Frontend: File-by-File

Root: `frontend/` — `package.json` (scripts: `dev`, `build` = `tsc -b && vite build`, `lint` = `oxlint`), `vite.config.ts` (React + Tailwind plugins, `@` alias to `src`, port 5173), `tsconfig*.json`, `index.html`.

### 10.1 Entry and routing

| File | Purpose |
|---|---|
| `src/main.tsx` | Mounts React, `BrowserRouter`, `ClerkProvider`, global `ErrorBoundary`. |
| `src/App.tsx` | Route table: public (`/`, `/sign-in/*`, `/sign-up/*`, `/activate-account`, `/sso-callback`), protected shell (doctor, patient and shared routes), catch-all redirect. |
| `src/index.css` | Design tokens (`@theme`), base styles, shared primitives (`.vs-card`, `.vs-btn`, `.vs-btn-ghost`, `.vs-chip`, `.vs-input`, perimeter-trace hover). |
| `src/types/index.ts` | Shared TypeScript types. |

### 10.2 Auth and layout

| File | Purpose |
|---|---|
| `components/auth/ProtectedLayout.tsx` | Gatekeeper: waits for Clerk, calls `/api/auth/me`, shows role setup / portal chooser / error-retry, enforces doctor-vs-patient routes. |
| `components/auth/AuthFrame.tsx` | Full-bleed two-panel frame (brand + animated art | form) for auth screens. |
| `components/auth/AuthTokenBridge.tsx` | Gives the API client access to Clerk's `getToken`. |
| `pages/auth/AuthPage.tsx` | Single sign-in / sign-up screen with Clerk themed via `appearance`. |
| `pages/auth/ProfileSetup.tsx` | "Doctor or Patient?" + `DoctorForm` / `PatientForm` registration. |
| `pages/auth/PatientActivationPage.tsx` | Activates an invited patient from an email token. |
| `components/layout/NavShell.tsx` | Top navigation bar (role-aware tabs, search, switch portal, sign-out, mobile bottom bar) + animated backdrop. |
| `components/PageHeader.tsx` | Consistent page title block. |
| `components/CommandPalette.tsx` | `Ctrl + K` navigation palette. |
| `components/SyncField.tsx` | Canvas background: ECG pulses + patient/doctor node network with sync packets. |
| `components/ErrorBoundary.tsx`, `LoadError.tsx` | Error containment and retry UI. |

### 10.3 Public page

| File | Purpose |
|---|---|
| `pages/Landing.tsx` + `pages/landing.css` | Scroll-driven 3D landing (hero stack, exploded layers, two-portal scene, feature ring, trust cards, call to action). |

### 10.4 Shared (both roles)

| File | Purpose |
|---|---|
| `pages/Profile.tsx` | Chooses patient vs doctor profile view; edit/save. |
| `components/profile/ProfileForm.tsx`, `ProfileUI.tsx`, `Field.tsx`, `DoctorProfileView.tsx` | Edit form, avatar/stat/BMI-gauge widgets, doctor profile. |
| `components/SharedRecordsPanel.tsx` | The two-column **shared care record** UI (add, stop, resume, auto-refresh every 20 s). |
| `pages/FindCare.tsx` + `components/findcare/*` | Facility map and filters (`MapView`, `FacilityCard`, `LocationControl`, `SpecialtyChips`, `TypeFilter`). |

### 10.5 Patient portal

| File | Purpose |
|---|---|
| `pages/Home.tsx` + `components/home/*` | Status banner, environment card, tips, symptom knowledge graph. |
| `pages/Chat.tsx`, `pages/patient/PatientChat.tsx` + `components/chat/*` | AI chat: sessions list, composer (voice, image, deep search, source picker), message bubbles (red-flag card, quick options), markdown, grounding panel, model indicator. |
| `pages/MyData.tsx` + `components/mydata/*` | Document upload and library. |
| `pages/patient/MyDoctors.tsx` | Doctor card grid, search, link/unlink. |
| `pages/patient/DoctorDetail.tsx` | One doctor's profile, shared record panel, appointments. |
| `pages/patient/Appointments.tsx` | Book (doctor picker, date, slot) and track appointments. |
| `pages/patient/MedicationTracker.tsx`, `DietManager.tsx`, `LabReports.tsx`, `PatientDashboard.tsx` | Medication schedule + dose logging, diet plan and meals, lab upload/OCR, doctor advice dashboard. |

### 10.6 Doctor portal

| File | Purpose |
|---|---|
| `pages/doctor/DoctorCommandCenter.tsx` | KPI tiles, priority triage queue, today's schedule. |
| `pages/doctor/MyPatients.tsx`, `AddPatientWizard.tsx` | Patient directory, link existing, 3-step create-patient wizard. |
| `pages/doctor/PatientWorkspace.tsx` | 360-degree patient view (shared record, timeline, labs, AI brief, custom summary). |
| `pages/doctor/ActiveConsultationSuite.tsx`, `ConsultationSessionModal.tsx` | Full consultation: vitals, AI support, safety checks, diet, prescriptions, sign-off, PDF. |
| `pages/doctor/ClinicalCopilot.tsx` | General clinical AI chat for doctors. |
| `pages/doctor/DoctorAnalytics.tsx`, `MultiPatientCompare.tsx`, `DoctorAppointments.tsx` | Practice analytics, side-by-side comparison, appointment approvals. |
| `pages/doctor/DoctorDashboard.tsx` | Older dashboard view (not routed). |

### 10.7 Services, hooks and lib

| File | Purpose |
|---|---|
| `services/client.ts` | `apiFetch`, `apiUpload`, `downloadPdfBlob`, `authHeaders` (Clerk token + role headers), `ApiError`, role override helpers. |
| `services/clinicalService.ts` | Typed wrappers for doctor/patient/shared/appointment/lab/doctor-directory endpoints (`fetchMyDoctors`, `fetchCareRecords`, `finalizeConsultation`, ...). |
| `services/chat.ts`, `home.ts`, `profile.ts`, `symptoms.ts`, `mydata.ts`, `facilities.ts` | Feature-specific API calls. |
| `services/mocks.ts` | Legacy mock constants (not served as app data). |
| `hooks/useReducedMotion.ts` | Respects the OS reduced-motion setting. |
| `lib/appointmentDate.ts` | Parses/format appointment dates ("2026-12-19T09:00 AM"). |
| `lib/geo.ts`, `lib/motion.ts`, `lib/sourceKinds.ts` | Distance math, animation variants, source type icons/labels. |

---

## 13. Design System ("Nocturne")

- **Exactly three accent colours:** violet `#8b5cf6` (primary), coral `#ff6b81` (alert/critical), amber `#ffc66b` (highlight/caution) on a deep violet-black background with off-white text.
- **Status mapping:** stable = violet, moderate = amber, serious = coral.
- **No emojis**; icons come from `lucide-react`.
- **Full-width layouts** with a sticky top bar.
- **Perimeter-trace hover:** a conic-gradient arc travels around a border on hover/focus (`.vs-trace`, clickable `.vs-card`, `.vs-btn-ghost`, `.vs-chip`, inputs, nav tabs).
- **Motion:** scroll-linked 3D (landing), animated canvas backdrop, all respecting `prefers-reduced-motion`.

---

## 14. Scripts and Tests

All in `backend/scripts/` (plain Python scripts run from `backend/`; they hit the configured MongoDB).

| Script | Purpose |
|---|---|
| `test_shared_scenario.py` | End-to-end doctor/patient scenario (85 checks): sync, permissions, directory, write-back, cleanup. |
| `test_care_records.py` | Service-level checks for `care_records`. |
| `test_email.py` | Gmail email tests against a mocked Google transport (22 checks). |
| `backfill_care_records.py` | Idempotently copies existing prescriptions/notes/logs into `care_records`. |
| `purge_seed_data.py` | Dry-run listing (and `--apply` deletion) of the old seeded demo rows. |
| `gmail_get_refresh_token.py` | One-time OAuth helper that prints `GMAIL_REFRESH_TOKEN`. |
| `export_data.py`, `import_data.py`, `seed_symptoms.py` | Data utilities. |
| `test_all_phases.py`, `test_pipeline.py`, `test_triage.py`, `test_pdf_export.py`, `test_namespace_isolation.py`, `verify_*.py`, `audit_keys_and_services.py` | Earlier verification scripts for pipelines, triage, PDF, isolation and key/service health. |

---

## 15. Running the Project

**Backend**

```powershell
cd backend
# create .venv and install: pip install -r requirements.txt
./run.ps1            # uvicorn app.main:app --reload --port 8000
```

**Frontend**

```powershell
cd frontend
npm install
npm run dev          # http://localhost:5173
```

**Optional setup**

- Gmail emails: add the four `GMAIL_*` variables, run `python backend/scripts/gmail_get_refresh_token.py`, restart the backend.
- Local AI: run Ollama with the MedGemma model named in `OLLAMA_MODEL` (otherwise the router falls back to Groq/Gemini).
- Tests: `python scripts/test_shared_scenario.py` and `python scripts/test_email.py` from `backend/`.

---

## 16. Known Limitations and Notes

1. **Auto-assignment on patient self-registration:** `register-patient` currently links every existing doctor to a new patient. This conflicts with the "patient chooses their doctors" model and is a recommended change.
2. **Gmail "Testing" mode:** while the Google OAuth app is in *Testing*, refresh tokens can expire after about 7 days.
3. **Email From address:** the real sender is the MedSys mailbox (spoofing a patient address would be rejected by mail providers); the patient's name is shown and Reply-To is the patient.
4. **FindCare map tiles** use a light TomTom/OpenStreetMap style (markers use the palette).
5. **Legacy files:** `backend/medsys.db`, `medsys_backup.json`, `detailed_readme.md`, `frontend/src/services/mocks.ts` and `pages/doctor/DoctorDashboard.tsx` are historical and not part of the live flow.
6. **Old seeded demo rows** may still exist in a database created earlier; use `purge_seed_data.py` to review/remove them.
7. **Vitals** added on the Doctors page are stored as shared records only (no other page reads free-form vitals yet).
8. **Dev-mode Clerk** shows a "Development mode" footer until production keys are used.

---

## 17. Glossary

| Term | Meaning |
|---|---|
| **RAG** | Retrieval-Augmented Generation: fetch relevant text chunks (from Pinecone) and give them to the LLM so answers are grounded. |
| **OCR** | Optical Character Recognition: turn scanned images/PDF into text. |
| **JWT / JWKS** | Signed login token / the public keys used to verify it. |
| **Clerk** | Third-party authentication service. |
| **Mirror / write-back** | Copying a primary record into `care_records` (mirror) and pushing shared edits back to the original collection (write-back). |
| **Idempotent** | Running the same operation twice produces the same result (no duplicates). |
| **Care team** | The set of doctors a patient has an active link with. |
| **Triage** | Quickly deciding how urgent a symptom is. |
| **Adherence** | How consistently a patient takes prescribed doses. |
| **Knowledge graph** | Nodes (symptoms) and edges (relationships over time) shown on the Home page. |
| **MedGemma** | Medical-tuned Gemma model, run locally through Ollama. |
| **Perimeter trace** | The hover animation where a bright arc travels around an element's border. |
