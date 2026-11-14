# API Sentinel — Hinglish Guide

> Ek chhota sa uptime monitor: aap apne API ka URL add karte ho, ye project har kuch seconds me usko ping karta hai, aur dashboard pe health, speed aur incidents dikhata hai.

---

## 1. Ye project karta kya hai?

Simple words me:

1. Aap register karte ho aur login karte ho.
2. Apne API ka URL add karte ho (jaise `https://example.com/health`).
3. Background me ek **scheduler** chalta hai jo har 10 second me dekhta hai — kaunsa monitor check karna due hai.
4. Due monitor pe ek **HTTP GET** request jaati hai.
5. Result database me save hota hai: UP ya DOWN, kitna time laga, kaunsa HTTP status aaya.
6. Agar API down hui to **incident** khud khul jaata hai, aur wapas up hote hi khud band ho jaata hai.
7. Frontend us data ko charts, heatmap aur % me dikhata hai.

Matlab: **React (UI) → Spring Boot (API + scheduler) → PostgreSQL (data)**.

---

## 2. Kya-kya use hua hai (Tech Stack)

| Layer | Technology | Kaam |
|---|---|---|
| Backend | Java 17 + Spring Boot 4 | REST API, scheduler, business logic |
| Security | Spring Security + JWT (HS256) + BCrypt | Login aur route protection |
| Database | PostgreSQL (production/local), H2 (tests) | Data store |
| DB Migration | Flyway | Tables ka version-wise setup |
| Frontend | React 19 + Vite | UI |
| HTTP calls | Axios | Frontend se backend call |
| Charts | Recharts | Latency graph, P95/Avg lines |
| Build | Maven Wrapper (`mvnw`) + npm | Run/build |

**Kyu ye choice?** Spring Boot me scheduler aur security built-in hai, Vite bahut fast dev server deta hai, aur Recharts se custom latency charts easily ban jaate hain.

---

## 3. Folder structure (short)

```
api-sentinel/
├─ src/main/java/com/apisentinel/api_sentinel/
│  ├─ auth/          # register + login
│  ├─ security/      # JWT filter, security config
│  ├─ monitor/       # monitor CRUD + URL validation
│  ├─ healthcheck/   # scheduler + actual API checking
│  ├─ incident/      # incident open/resolve logic
│  ├─ dashboard/     # summary + overview API
│  └─ user/          # user entity/repo
├─ src/main/resources/
│  ├─ application.properties          # production defaults
│  ├─ application-local.properties    # local profile (Neon DB)
│  └─ db/migration/                   # Flyway SQL files (V1, V2, V3)
└─ frontend/src/
   ├─ pages/         # Dashboard, Endpoints, Analytics, Incidents...
   ├─ components/    # charts, heatmap, sidebar, cards
   └─ utils/         # stats.js (P95/P99, formatting)
```

---

## 4. Auth kaise kaam karta hai?

1. **Register** → password **BCrypt** se hash hota hai (plain password kabhi store nahi hota).
2. **Login** → email + password check, phir ek **JWT token** milta hai.
3. Frontend wo token save karta hai aur har request me bhejta hai:

```
Authorization: Bearer <token>
```

4. Backend ka `JwtAuthenticationFilter` token verify karta hai, user ko identify karta hai, aur request aage badhata hai.
5. Har user ka data alag hota hai — queries owner ke email se filter hoti hain. Doosre user ka monitor/incident aap nahi dekh sakte.

Token default **1 ghante** ke liye valid hota hai (`JWT_EXPIRATION_MS`).

---

## 5. API checking kaise hoti hai? (Core part)

### Step by step

```
Har 10 sec (fixedDelay) scheduler chalta hai
        │
        ├─ DB se saare active monitors uthata hai
        │
        ├─ Har monitor ke liye: "due hai kya?"
        │     last check time + interval <= abhi ka time?
        │
        ├─ Due hai to HTTP GET request bhejta hai
        │     timeout: 5 sec (default)
        │     redirects follow NAHI karta
        │
        ├─ Status decide hota hai
        │     200–399  → UP
        │     baaki    → DOWN
        │     exception/timeout → DOWN
        │
        ├─ Response time measure hota hai (nanoTime se milliseconds)
        │
        └─ DB me save + incident engine ko batao
```

### Important points

- **Interval**: har monitor ka apna `checkIntervalSeconds` hota hai (min 30 sec, max 24 ghante).
- Scheduler har 10 sec me sweep karta hai, lekin har monitor ko uske interval ke hisaab se hi check karta hai — isliye 10 sec ka matlab ye nahi ki har API har 10 sec me ping hogi.
- **UP ka matlab**: HTTP status `200` se `399` ke beech. Redirect bhi healthy maana jaata hai, lekin security ke liye redirect follow nahi karte.
- **DOWN ka matlab**: 4xx/5xx, timeout, DNS fail, connection refused, ya koi bhi exception.
- Ek monitor fail ho jaye to poora sweep nahi rukta — har monitor ka error alag handle hota hai.

### Alert threshold (latency budget)

Har monitor me optional `alertResponseTimeMs` hota hai:

```
alerted = (status != UP)  OR  (responseTimeMs > alertResponseTimeMs)
```

- Agar response budget se **slow** hai → check **amber ("Slow")** dikhta hai.
- Slow hone ka matlab ye nahi ki API down hai — wo ab bhi **UP** count hota hai.
- `alerted` flag check ke time hi save hota hai, isliye baad me budget badalne se **purana history nahi badalta**.

---

## 6. Incident engine

| Situation | Kya hota hai |
|---|---|
| Check DOWN aaya aur koi open incident nahi | Naya **open incident** ban jaata hai |
| Check UP aaya aur open incident hai | Wahi incident **resolve** ho jaata hai |
| Monitor pause kiya | Uske open incidents **close** ho jaate hain (hamesha ke liye open nahi rehte) |

Isse aapko pata chalta hai outage **kab shuru** hua aur **kab theek** hua.

---

## 7. Numbers kaise calculate hote hain?

Detail page pe 4 metric cards hote hain:

| Metric | Formula |
|---|---|
| **Checks** | Total checks in selected range |
| **Success %** | `UP checks ÷ total checks × 100` |
| **Alert %** | `(alerted ya failed checks) ÷ total × 100` |
| **Avg time** | `sum(responseTimeMs) ÷ total checks` |

### P95 / P99 kya hai?

- Sabhi response times ko chhote se bade order me sort karo.
- **P95** = 95% requests isse tez the (top 5% slowest isse slow hain).
- **P99** = 99% requests isse tez the (sirf top 1% isse slow).

Kyu important? Average chhupa leta hai ki kuch requests bahut slow thi. P95/P99 se real user experience pata chalta hai.

### Heatmap

- Har cell ek check hai (last 60 checks).
- **Green** = OK, **Amber** = Slow (budget cross), **Red** = Fail.
- Uptime % = `UP checks ÷ total cells × 100`.
- Chart me failed checks ke beech line **tut jaati hai**, taaki failure ko green line se "connect" karke galat na dikhaya jaaye.

---

## 8. API endpoints (short list)

Sab endpoints ko JWT chahiye, sirf register/login/health ke alawa.

| Method | Endpoint | Kaam |
|---|---|---|
| POST | `/api/v1/auth/register` | Account banao |
| POST | `/api/v1/auth/login` | Token lo |
| GET | `/api/v1/health` | App zinda hai? |
| GET | `/api/v1/dashboard/summary` | Totals |
| GET | `/api/v1/dashboard/overview` | Totals + har monitor ka latest status + recent incidents (ek hi call me) |
| GET/POST | `/api/v1/monitors` | List / create |
| GET/PUT/DELETE | `/api/v1/monitors/{id}` | Read / update / delete |
| GET | `/api/v1/monitors/{id}/health-checks?limit=50` | Recent checks (1–200) |
| GET | `/api/v1/incidents` | Apne incidents |
| GET | `/actuator/health` | Server health (ops ke liye) |

**Monitor create karne ka example:**

```json
{
  "name": "Payments API",
  "url": "https://example.com/health",
  "checkIntervalSeconds": 60,
  "alertResponseTimeMs": 800
}
```

Validation: name 2–100 chars, URL public HTTP/HTTPS, interval 30–86400 sec, budget 1–600000 ms (optional).

---

## 9. Database me kya hai?

| Table | Kya store hota hai |
|---|---|
| `app_users` | User + BCrypt password hash + role |
| `monitors` | URL, interval, active/paused, `alert_response_time_ms` |
| `health_checks` | Har check ka status, HTTP code, response time, `alerted`, time |
| `incidents` | Outage start/end, monitor ka reference |

- **Production** me Flyway migrations chalte hain (`src/main/resources/db/migration/`).
- **Tests** me H2 in-memory use hota hai, aur ek guard test ensure karta hai ki tests kabhi real DB pe na jaayein (`create-drop` galti se real DB ka data na uda de).

---

## 10. Local pe kaise chalayein

**Backend (terminal 1):**

```powershell
cd api-sentinel
.\mvnw.cmd -Plocal spring-boot:run "-Dspring-boot.run.profiles=local"
```

→ `http://localhost:8080` pe start hota hai.

**Frontend (terminal 2):**

```powershell
cd api-sentinel\frontend
npm install
npm run dev
```

→ `http://127.0.0.1:5173` pe UI khulta hai.

> Note: `-Plocal` profile `application-local.properties` use karta hai (is checkout me Neon DB). Agar H2 local chahiye to `LOCAL_SETUP.md` dekho.

**Tests:**

```powershell
.\mvnw.cmd test          # backend (H2 pe 11 tests)
cd frontend
npm run lint
npm run build
```

---

## 11. Security me kya dhyan rakha gaya

- Password **BCrypt** hash, plain kabhi nahi.
- **JWT** se stateless auth; secret environment variable se aata hai.
- **Per-user isolation**: har query owner se filter hoti hai.
- **SSRF protection**: private/loopback/link-local/reserved IPs reject hote hain — pehle save karte waqt, aur phir har check se pehle (DNS rebinding se bachne ke liye).
- **Redirects follow nahi** hote, isliye redirect ke through internal network pe jaana block hai.
- `MONITORING_ALLOW_PRIVATE_TARGETS=false` production me rakhna chahiye.

---

## 12. Common problems aur fix

| Problem | Reason | Fix |
|---|---|---|
| `Port 8080 was already in use` | Purana Java process abhi bhi chal raha hai | Purana process band karo, phir start karo |
| `column ... does not exist` | DB schema code se purana hai | Backend restart karo (`ddl-auto=update` column add karega) ya Flyway migration chalao |
| Dashboard pe red error | Backend band hai ya DB schema mismatch | `http://localhost:8080/actuator/health` check karo |
| `401 Unauthorized` | Token expired ya galat | Dobara login karo |
| Monitor save nahi ho raha | URL private IP pe ja raha hai | Public URL use karo, ya local testing me `MONITORING_ALLOW_PRIVATE_TARGETS=true` |
| Check hi nahi aa raha | Monitor paused hai ya interval abhi poora nahi hua | Monitor active karo aur interval tak wait karo |

---

## 13. Ek line me summary

> **API Sentinel** aapke APIs ko fixed interval pe HTTP GET se check karta hai, har result ko response time ke saath save karta hai, slow responses ko alert mark karta hai, downtime pe incident kholta hai, aur sab kuch ek dark dashboard pe charts + heatmap + P95/P99 ke saath dikhata hai.
