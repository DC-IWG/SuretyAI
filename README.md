SuretyAI QA Regression - ShipItAnyway Checks
README for the automated checks recorded in ShipItAnyway (SIA) against the SuretyAI staging site. Last updated 2026-12-17.
1. What this covers
SuretyAI is an AI-assisted platform that helps surety underwriters assess contractors for bonding. Contractors upload a CQ (Contractor Questionnaire), CPA financial statements (FS) and WIP schedules; the platform ingests them and shows a contractor profile. Roles are Super Admin, Admin and Underwriter.
These checks cover the Super Admin flow: document ingestion, the unapproved-data export warning, field overrides and their approval, and contractor approval.
2. Where the checks live
Item	Value
SIA project	Surety
Environment	Staging-HappyPath (variables: BASE_URL, CONTRACTOR_CODE, CONTRACTOR_ID, USER_NAME, PASSWORD)
Application	https://surety.inworkglobal.com (staging)
Login used	Super Admin, taken from the environment variables USER_NAME and PASSWORD. Credentials are never written into steps or titles.

3. Test contractors
Only made-up test contractors are used. Approving a contractor is permanent, so each contractor can be approved once.
Contractor	Code	EIN	Status
DOC TEST 23	CON-26-00265	78-5766785	FS only. Now APPROVED and locked; single bond limit overridden to 5,000,000.
QA Regression	CON-26-00266	56-7565675	FS and CQ uploaded. 3 FS documents Success. CQ was still In Progress at last check. NOT approved. FY 2022 Income Taxes overridden to 100,000 (approved).

4. The checks
Check	Status	What it does
QA Regression FS-only: financial statements ingested and export warning	Re-runnable	Logs in, opens QA Regression, checks code, 3 FS rows Success, Financial Snapshot values (revenue $50,217,992, net income $1,263,821, net worth $10,868,294), then opens the Unapproved Data Warning from Export and cancels. Changes nothing.
QA Regression FS overrides: submit and approve an Income Taxes override	One-time on this contractor	Overrides FY 2022 Income Taxes (N/A) to 100,000 on the financial spread, finds the pending request on /overrides, approves it, and checks the spread shows $100,000 with the approved-override note. Fails on a second run because the value is already overridden.
DOC TEST 23 FS-only: financial statements ingested and export warning	Fails now	Expects an unapproved contractor. DOC TEST 23 is approved, so the export warning no longer appears.
DOC TEST 23 overrides: submit and approve a CQ override	Fails now	Overrides Bond Limit - Single and approves it. DOC TEST 23 is locked, so Override value buttons are gone.
DOC TEST 23 approval: approve data and export (one-time)	Fails now	Clicks Approve Data and confirms. Already approved, so the button no longer exists.
Beverly-Grant end-to-end happy path (manual uploads)	Hybrid	Pre-existing. A person uploads CQ, FS and WIP, then the browser verifies, approves and exports. One run is SUSPENDED at the manual upload step and expires 2026-12-10 around 11:40 UTC.

The three DOC TEST 23 checks and the QA Regression overrides check were quarantined earlier and have since been unquarantined at the team request. Any suite or schedule that includes them will go red until they are pointed at a fresh contractor or quarantined again.
5. Key behaviour observed on staging
•	Override dialog: New Value plus an Override Reason of at least 20 characters. Submitting shows a short-lived toast, so checks assert page state instead.
•	Override requests appear on /overrides with a tick and a cross; the tick opens Approve Override. Approved values show highlighted with "Highlighted cells reflect an approved override".
•	Export before approval shows the "Unapproved Data Warning" dialog (Cancel / Export Anyway). After approval it exports with no warning.
•	Approve Data opens "Confirm Data Approval" and warns that approval cannot be undone; afterwards overrides are blocked and uploads are disabled.
•	FS value overrides are made on the Financial Spread page (/contractors/<id>/financials); CQ values are overridden on the contractor page.
6. Possible defects to confirm
•	The original value of a CQ override shows "0" on the Overrides table and approval dialog, but "-" on the contractor page and the override form.
•	After overriding Income Taxes, Net Income stayed at $1,263,821, so dependent lines do not appear to recalculate. This may be by design.
•	QA Regression CQ stayed In Progress for a long time after the FS documents finished; confirm whether ingestion is stuck.
7. How to run
•	Run a check from SIA with trigger_run, or open it in the SIA web app and run it there.
•	Space scheduled runs at least 30 minutes apart.
•	Do not run the approval check on a contractor you still need unapproved.
•	Ask before clicking Approve Data on any new contractor; it cannot be undone.
8. Next steps
•	Re-point the DOC TEST 23 checks and the QA Regression overrides check at a fresh contractor, or quarantine them again.
•	Record CQ checks for QA Regression once its CQ shows Success.
•	Add the Underwriter login to the environment and record role checks: assigned contractors only, and blocked from User Management.
•	Add negative checks: override reason under 20 characters, non-numeric value, rejecting an override, bad upload.
•	Group stable checks into a suite and schedule a nightly run.
