# MediCred (CareVerified): National Verified Healthcare & Clinical Operations Platform
**Grant Application & Executive Presentation Document**

> **Executive Summary for Grant Committee:**
> **MediCred (CareVerified)** is a Malaysia-first, multi-stakeholder digital healthcare infrastructure platform uniting **Council-Verified Doctors (MMC)**, **Registered Nurses & Caregivers (LJM)**, **NPRA-Licensed Pharmacies**, **Act 586 Private Hospitals & Clinics**, **Malaysian & International Patients (MHTC)**, and **Statutory Board Administrators** on a single tamper-evident clinical and operational network.

---

## Slide 1: Title & Vision
### **MediCred — Building Malaysia’s Trusted Digital Healthcare Spine**
- **Platform Positioning:** Unified Clinical Credentialing, Telemedicine, E-Prescribing, Home Nursing, B2B Locum Staffing & Medical Travel Marketplace
- **Target Geography:** Malaysia (All 13 States & 3 Federal Territories) + ASEAN Cross-Border Medical Travel (MHTC Corridor)
- **Languages Supported:** English & Bahasa Malaysia (`ms-MY`) with full bilingual localisation
- **Grant Objective:** Accelerate nationwide public-private clinical interoperability, rural/home-care nursing access, and verified digital health record adoption.

---

## Slide 2: The Problem We Solve
Healthcare delivery in Malaysia and ASEAN suffers from **five critical fragmentation gaps**:

| # | Healthcare Gap | Impact on Patients & Providers | How MediCred Solves It |
| :--- | :--- | :--- | :--- |
| **1** | **Unverified Online Practitioners** | Patients cannot easily verify if a doctor, locum, or home nurse holds an active Annual Practising Certificate (APC). | **Real-Time Council Verification** against **MMC** (Doctors), **LJM** (Nurses), **MDC**, **LFM**, and a 3-tier **e-KYC Caregiver Verification** pipeline. |
| **2** | **Fragmented Patient Records & Prescription Fraud** | Paper prescriptions are easily forged or lost; doctors prescribe without visibility into patient drug allergies. | **Patient-Owned EHR with 30-Day Time-Bound Consent Grants** + **HMAC-SHA256 Digitally Signed QR E-Prescriptions** & automated drug-allergy/formulary safety checks. |
| **3** | **Hospital & Clinic Staffing Shortages** | Private clinics and hospitals struggle to fill urgent locum doctor and specialist nurse shifts with verified staff. | **Act 586 Facility Shift & Locum Exchange** with automated APC expiry gating, digital clock-in/out timesheets, and escrow payroll settlement. |
| **4** | **Elderly & Post-Discharge Home Care Gap** | Families lack a safe, structured way to book verified nurses or caregivers for post-op wound care, stroke rehab, and ADLs. | **Home Nursing & Family Home Care Engine** with structured care plans, visit check-in/out logs, vital sign telemetry, and family updates. |
| **5** | **Opaque Treatment Costs & Medical Travel Friction** | Local and international patients face unpredictable hospital bills and fragmented pre-arrival coordination. | **Upfront Hospital Package Marketplace & Pro-Forma Cost Quote Desk** with 10% deposit lock, Guarantee Letter (GL) tracking, and MHTC concierge support. |

---

## Slide 3: Complete Platform Services by Stakeholder Portal (6 Unified Workspaces)

### 1. Patient & Member Workspace (`patient`)
- **Identity & Dependent Management:** Malaysian **MyKad (12-digit NRIC)** parser (auto-extracting DOB, age, state) and **International Passport** intake with E.164 phone validation and Next-of-Kin emergency contacts.
- **My Care & Appointments:** Scheduled in-person, video telehealth, and home-visit bookings with automated 15-minute slot holds, Stripe/FPX payment integration, and statutory >24-hour full refund protection.
- **24/7 Instant On-Call Doctor & AI Symptom Triage:** Red-flag emergency detection (routing life-threatening symptoms to `999`), specialty matching engine, and live WebRTC video/chat consultation queue with a 10-minute SLA auto-refund guarantee.
- **Patient-Owned Electronic Health Record (EHR):**
  - Self-logged & clinician-verified **Allergies** (including explicit *"No Known Allergies"* attestation), **Chronic Conditions**, and **Medications**.
  - **Vitals Telemetry & Trend Charts:** Blood pressure (systolic/diastolic sparklines & hypertension staging), blood glucose, heart rate, SpO2, temperature, and weight with automated urgent threshold alerts.
  - **Granular 30-Day Consent Grants:** Patients control which doctors/pharmacists can view their health record and can revoke access at any time.
- **Digital Prescriptions (e-Rx), Medical Certificates (MC) & Lab Results:**
  - Tamper-evident **HMAC-SHA256 signed e-Prescriptions** with 10-character verification codes (`RX-YYYY-XXXX`), one-click routing to NPRA-licensed partner pharmacies, and live fill-status tracking (`received` -> `preparing` -> `ready` / `dispensed`).
  - **QR-Verifiable Medical Certificates (MC)** and **Specialist Referral Letters**.
- **Family Home Care & Nursing Visits:** Book LJM-verified nurses or e-KYC vetted caregivers for elderly relatives, define ADL tasks, and track live visit check-ins and caregiver notes.
- **SOS Emergency Dispatch:** One-tap emergency modal surfacing Malaysian emergency numbers (`999`) and immediate triage guidance.

### 2. Medical Practitioner Workspace (`practitioner` — Doctors & Specialists)
- **Multi-Regulator Credentialing & Licensing (`practice_compliance`):** Supports **MMC**, **MDC**, **LFM**, and international registers; tracks Full, Provisional, Conditional, TPC, and **National Specialist Register (NSR)** credentials, APC expiry dates, and CPD points.
- **Clinical Consultation & SOAP Encounter Terminal (`onboard`):** Structured **SOAP Notes**, **Clinical Decision Support (CDS) & Formulary Safety Engine**, **NPRA Registration Validation** (`MAL12345678A`), and Digital MC/Referral/Lab Order issuance.
- **24/7 On-Call Duty Roster & Emergency Dispatch:** Weekly hour-by-hour on-call availability grid and live emergency/tele-triage queue acceptance.
- **Locum & Shift Marketplace (`recruitment`):** Browse and apply for verified hospital/clinic locum shifts with automated APC validity and specialty eligibility checks, plus digital clock-in/out timesheets.
- **Earnings, Escrow Payouts & Quality Reputation (`performance_profile`):** Real-time consultation and locum payout ledger, bank settlement tracking, and verified patient review responses.

### 3. Nurse & Caring Attendant Workspace (`nurse`)
- **Dual-Tier Credentialing (`nurse_credentials`):** Registered Nurses verified against **Lembaga Jururawat Malaysia (LJM)** with active APC expiry tracking; Caregivers verified via **e-KYC Identity Check**, certificate expiry validation, and mandatory professional references.
- **Home Care Visits & ADL Roster (`nurse_care`):** Manage assigned home nursing visits, timestamped **Visit Check-In / Check-Out**, vital sign logging, and structured **SOAP / Nursing Encounter Notes**.
- **Nursing Shifts & Locum Board (`nurse_shifts`):** Apply to ICU, ward, and clinic nursing shifts posted by Act 586 licensed facilities, manage locum availability profiles, and track shift payouts.

### 4. Licensed Community Pharmacy Workspace (`pharmacy`)
- **NPRA & Type A Poison Licence Verification:** Board-verified pharmacies with active pharmacist registration (`RPh`) and valid licences.
- **Live E-Prescription Inbox & Counter Lookup (`pharmacy_dispensing`):** Real-time digital prescription inbox, walk-in **10-character Rx Code + Pharmacy PIN** lookup, cryptographic signature verification, patient allergy safety view, and atomic single-dispense locking.
- **Pharmacy Operations, Cold-Chain & Team Management (`pharmacy_operations`):** Specialized clinical services (24-hour dispensary, **Cold-Chain Insulin/Biologics Delivery**, HbA1c testing, MTM blister packing), courier options, panel insurer Guarantee Letters (GL), and pharmacist staff logins.

### 5. Clinic & Hospital Facility Workspace (`facility`)
- **Act 586 Facility Onboarding & Accreditation Profile (`facility_profile`):** MOH licence verification (`KKM-BPP/...`), **JCI** / **MSQH** accreditations, **MHTC** membership, clinical departments, and diagnostic equipment.
- **Clinical Staffing, Shifts & Locum Management (`facility_staffing`):** Publish dated locum and shift vacancies, review applicant MMC/LJM credentials, verify digital **Clock-In / Clock-Out Timesheets**, and release shift payouts.
- **Medical Packages, Promotions & Referral Desk (`facility_care`):** Publish upfront screening, maternity, and surgical packages, promotional voucher codes, and respond to pro-forma cost-quote enquiries and 10% package deposit reservations.

### 6. Statutory Board Admin Console (`admin` — 5-Tier RBAC Governance)
- **Executive Board Registrar (`super_admin`):** Full statutory oversight across all 4 governance groups and runtime package controls.
- **Council Medical Registrar (`registrar`):** Practitioner & caregiver credential approvals, live MMC/LJM registry adapter checks, disciplinary sanctions, and immutable audit trail review.
- **Chief Financial Controller (`finance`):** 30-day SQLite SLA & settlement telemetry, escrow releases, refund adjudication, Malaysian vs. International SST/FPX fee schedule, and support quality desk.
- **Hospital Relations Lead (`facilities`):** Act 586 hospital & clinic registration approvals, MOH licence verification, pharmacy onboarding, and national shift fill-rate monitoring.
- **Medical Tourism & Evidence Director (`growth`):** MHTC cross-border medical tourism case desk, **PubMed Literature Moderation** (bilingual EN/BM clinical library), and Schema.org SEO indexing.

---

## Slide 4: Statutory Compliance, Security & Data Governance
1. **Medical Act 1971 (Act 50) & Nurses Act 1950:** Strict role & unexpired-APC enforcement separating Doctor clinical prescribing/MC authority from Nursing home-care operations.
2. **Private Healthcare Facilities & Services Act 1998 (Act 586):** Mandatory MOH facility licence check before shift or package publishing.
3. **Poisons Act 1952 & NPRA Standards:** Controlled-medicine block, NPRA `MAL` number validation, and automated allergy/interaction safety warnings.
4. **Personal Data Protection Act 2010 (PDPA):** Versioned consent ledger, 30-day patient record grants, one-click JSON data export (`/api/me/export`), and statutory 21-day deletion/anonymisation workflow.
5. **Cybersecurity:** `scrypt` hashing, TOTP 2FA, `HttpOnly` signed session cookies, CSRF origin validation, Helmet CSP, rate limiting, and immutable SQLite `audit_log`.

---

## Slide 5: Grant Funding Allocation & 12-Month Roadmap
- **Phase 1 (Months 1–3):** Production Regulator APIs (MMC/LJM/LFM), MyKad e-KYC gateway, and HL7 FHIR record adapters (**35% of grant**).
- **Phase 2 (Months 4–6):** Onboarding 250+ clinics/hospitals, 100+ pharmacies, and 1,500+ verified clinicians (**25% of grant**).
- **Phase 3 (Months 7–9):** ISO 27001 / MOH security audit, high-availability cloud & WebRTC infrastructure (**20% of grant**).
- **Phase 4 (Months 10–12):** Bilingual (EN/BM) patient health literacy & elderly home-care community expansion (**20% of grant**).
