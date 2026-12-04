# Conversational Data Analyst

A chat-style banking analytics app built with React, Node.js, Express, TypeScript, SQLite and Recharts. A deterministic mock AI planner interprets supported questions and selects a report. No LLM credentials are required.

## Run locally

Use Node.js 26 and npm. The project was verified on Node.js 26.14.0. The SQLite driver is a native Node.js dependency.

In a terminal from the repository root:

```powershell
cd server
Copy-Item .env.example .env
npm ci
npm run dev
```

In a second terminal from the repository root:

```powershell
cd client
npm ci
npm run dev
```

Open http://localhost:5173. SQLite is seeded automatically at server startup. You can also run `npm run seed` from `server`. Both commands use `DB_PATH` from `server/.env`, relative to the server working directory. The API listens on loopback. If you change the API port or browser origin, update `VITE_API_URL` in `client/.env` (see `client/.env.example`) and `CLIENT_ORIGIN` in `server/.env` as appropriate.

## Try the reports

| Question | Dataset | Expected result |
| --- | --- | --- |
| Show monthly onboarding applications by customer segment. | Onboarding applications | Line chart and table for January–April 2026 |
| Which branches have the highest rejection rate? | Applications and branches | Park Street leads at 75% |
| Compare retail and SME onboarding volumes. | Onboarding applications | Retail 8, SME 7 |
| Show the top five customers by transaction value. | Transactions and customers | Zenith Logistics Pvt Ltd leads at USD 149,000 |
| What is the total transaction volume? | Transactions | 11 transactions worth USD 407,300 |
| Show customers. | Customers and branches | A directory listing up to 100 customers by name |

Short prompts such as **highest rejection rate**, **top five customers**, **total transaction**, and **show customers** select the same reports as the full questions. Customer rankings default to total USD transaction value. For an unsupported prompt, the chat offers a clickable example based on the topic it recognizes.

The chat shows the selected dataset with each response. Copy the summary as text, the rows as JSON, or the chart as PNG. The chart falls back to SVG markup when image clipboard writes fail. Clipboard access depends on browser permissions and a secure context such as localhost.

## Language support

Ask questions in English, Hindi (Devanagari), or supported Hinglish phrasing. For example, try **सबसे अधिक अस्वीकृति दर**, **टॉप ३ ग्राहक**, **कुल लेन-देन की राशि बताओ**, **ग्राहकों की सूची दिखाएं**, or **kul transaction batao**.

The backend normalizes banking vocabulary and Devanagari digits locally before selecting a report. It recognizes common phrasing for the supported reports. Answers, column labels, and suggested questions are displayed in English.

## Architecture and assumptions

- `client/src/App.tsx` manages the chat and renders summaries, tables, KPI cards and Recharts bar or line charts from the API response.
- `server/src/index.ts` accepts `POST /api/ask` with a JSON `question` string of up to 300 characters. Success responses contain the question, selected intent and result. Errors return a structured code and message.
- `server/src/query/queryPlanner.ts` maps supported phrasing to one of six intents. A Zod discriminated union validates the intent and bounds ranked report sizes to 1–20. Only fixed SELECT templates execute, with ranking limits bound as SQL parameters. The API opens SQLite read-only after seeding.
- `server/src/db/` defines and seeds four related tables. The fictional sample contains 4 branches, 10 customers, 15 onboarding applications and 11 transactions. Seed inserts run in one transaction.
- Reports aggregate the available sample period. Onboarding volumes count applications, including repeat submissions. The rejection rate divides rejected applications by all submitted applications, including pending ones. Branches with zero applications are omitted. Transaction reports aggregate USD records.

## Verify

- From `server`, run `npm test` for HTTP integration tests using in-memory SQLite. They verify the six reports and suggested questions, ranked result size, plan bounds and invalid requests.
- From `server`, run `npm run build` followed by `npm start` to use the compiled API.
- From `client`, run `npm run lint` and `npm run build`. Use `npm run preview -- --port 5173` to serve the built frontend locally on the configured origin.

## Known limitations and productionisation

The mock planner recognizes a limited set of phrasings. Date filters, custom groupings and follow-up context are outside its supported reports. History lives in the current browser tab. The app assumes fictional data and local access.

For production, add authentication, branch-level authorization, privacy controls, rate limits, query timeouts and audit logs. Use a managed database with a dedicated read-only role, access policies and indexes sized to the workload. A live LLM could propose a structured intent behind the existing validation boundary. Add monitoring and CI that runs type checks, lint and integration tests.

## AI disclosure

I used OpenAI Codex and Google Gemini as AI development tools for this project.

I made the architectural decisions and defined the application structure, configured Git, designed the user interface, and chose the short questions and the natural language processing the app should support.

## Automated test example

The test for `top five customers` sends the short prompt to the API against seeded SQLite data. It checks that the API selects the transaction-value ranking report, returns five rows, and ranks Zenith Logistics Pvt Ltd first.

Run this test from the `server` directory:

```powershell
npm test -- -t "top five customers\u201d"
```
