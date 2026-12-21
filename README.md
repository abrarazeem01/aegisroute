# AEGISROUTE
### Cross-Lingual Intelligence Against Human Trafficking & Deceptive Recruitment

A privacy-first, full-stack intelligence SaaS platform adapting the Nexus Sentinel architecture to Pakistan-first corridors (`PK-GULF`, `PK-EU`, `PK-SEA`, `PK-DOMESTIC`) with international portability.

---

## 3-Stage Architecture

1. **Input & Privacy Gate (`backend/app/core/privacy.py`)**
   - SHA-256 artifact hashing
   - EXIF / GPS / ICC metadata stripping
   - Face-region blur/redaction before persistent storage
   - Automated PII redaction (phones, CNIC, emails, handles, wallet tags)
   - Zero-tolerance safety guard blocking prohibited/explicit content
2. **AI Screening Engine (`backend/app/ml/pipeline.py`)**
   - Multilingual NLP coercion & risk scoring (`en`, `ur`, `roman_ur`)
   - Perceptual `dHash` similarity matching for recycled hostel/flyer images
   - Error-level forgery heuristic + Grad-CAM attention overlay artifact hook
   - Tabular risk fusion model (`GradientBoostingClassifier`, LightGBM-compatible interface)
3. **Link Graph (`backend/app/services/graph_service.py` & `neo4j/schema.cypher`)**
   - Privacy-safe masked entity graph (`Phone`, `Handle`, `PaymentTag`, `AgencyClaim`, `Corridor`, `ListingCluster`, `ImageHash`)
   - Relationships: `SHARED_IN`, `PROMOTES`, `CO_OCCURS_WITH`, `LINKS_TO_HOUSING`

---

## Quickstart (Zero Downloads Required)

### 1. Backend (FastAPI + Synthetic Data Loader)
```bash
cd backend
pip install -r requirements.txt
python3 scripts/train_and_eval.py   # Generates offline synthetic fixtures & trains fusion model
pytest -q                           # Runs offline unit & integration tests
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + TypeScript + Vite + Tailwind + Three.js)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Default local demo login:
- **Email:** `analyst@aegisroute.org`
- **Password:** `AegisAnalyst!2026`

### 3. Optional Full Stack via Docker Compose
```bash
cp .env.example .env
docker compose up --build
```

---

## Database & External Integrations
- **Supabase PostgreSQL + RLS + RBAC:** [`supabase/migrations/001_init_schema.sql`](supabase/migrations/001_init_schema.sql)
- **Neo4j Cypher Constraints & Templates:** [`neo4j/schema.cypher`](neo4j/schema.cypher)
- **Environment Variables:** [`.env.example`](.env.example)

## Explicit Ethical Boundaries
- Passive OSINT checks only — zero automated DMs, zero outreach, zero sting chats.
- Zero explicit sexual imagery or CSAM ingestion or storage.
- No live FIA/police database claims.
- Automated screening aid only — not proof of trafficking or a legal verdict.
