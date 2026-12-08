# ResQRoute: Real-Time Traffic-Aware Routing for Emergency Vehicles

> **Tagline:** *Every Second Matters.*  
> **Coverage Area:** Bengaluru, Karnataka, India  
> **Project Scope:** Academic Community & Societal Demonstration Prototype  

---

## 1. Project Introduction

**ResQRoute** is an emergency vehicle navigation web application engineered to assist ambulance and fire-service drivers in Bengaluru, Karnataka, India. In critical emergency responses, traditional consumer GPS applications often suggest routes based solely on standard private vehicular patterns or shortest distance. In urban environments like Bengaluru, the shortest-distance path frequently encounters acute congestion bottlenecks, narrow residential roadways unsuitable for fire tenders, or lack of rapid hospital emergency bay access.

ResQRoute demonstrates how baseline road network graphs, emergency facility registries, and traffic telemetry APIs can be united in a clean, driver-centric interface.

> [!IMPORTANT]
> **Academic Prototype Disclaimer:**  
> ResQRoute is an academic prototype developed for research demonstration. Route recommendations are based on available mapping and road data and are not guaranteed to be suitable for emergency vehicles. It does not claim access to police dispatch systems, automated traffic signal pre-emption, hospital bed availability, or live emergency fleets. Always follow official emergency-service protocols and applicable road regulations.

---

## 2. Key Features

- **Dual Emergency Vehicle Modes:**
  - **Ambulance Mode (Red Theme):** Prioritizes fastest access to hospital casualty wards, trauma centers, and 108 ambulance dispatch bases.
  - **Fire Service Mode (Blue Theme):** Adapts route comparison to favor wider arterial corridors suitable for heavy fire tenders and highlights Karnataka State Fire & Emergency Service stations.
- **Interactive Bengaluru Map:**
  - Custom dark navigation theme powered by Leaflet & OpenStreetMap / CartoDB.
  - Custom SVG DivIcons (pulsing vehicle radar, target destination pins, medical cross badges, fire station icons).
  - Multi-alternative route polyline visualization (active route in glowing green/cyan, alternate paths in subdued dashed lines).
- **Driver Geolocation & Bengaluru Demo Mode:**
  - Full browser Geolocation API integration (`watchPosition` with fallback).
  - Integrated **Demonstration Mode** with 7 predefined Bengaluru strategic hubs:
    - Kempegowda Bus Station (Majestic / City Central)
    - Indiranagar (100 Feet Road / East Corridor)
    - Koramangala (Sony World / South-East Hub)
    - Malleswaram (8th Cross / North-West Zone)
    - Hebbal Flyover (Bellary Road Highway Junction)
    - Electronic City Phase 1 (South Corridor)
    - Whitefield (ITPB / East Hub)
  - Interactive "Click on Map" to set starting origin or incident destination.
- **Bengaluru Emergency Facility Directory:**
  - Over 25 verified major hospitals (NIMHANS, Victoria Hospital, Bowring, Manipal, St. John's, Apollo, Fortis, Aster CMI, etc.), fire stations (High Grounds, South Jayanagar, Mayo Hall, Peenya, Hebbal, etc.), and 108 ambulance staging depots.
  - Real-time geographical distance calculation (Haversine formula) sorted nearest-first.
  - Facility popups with emergency phone numbers, verification status, and one-click "Navigate Here".
  - Live Overpass API sync capability to pull live OpenStreetMap tags dynamically.
- **Modular Routing Engine & Alternatives:**
  - OSRM baseline routing engine (`https://router.project-osrm.org`) providing road geometry and turn-by-turn steps.
  - Automatic fallback generator if public demo server is rate-limited or offline.
  - Multi-route alternatives comparison displaying duration, distance, and recommendation rationale.
- **Traffic Telemetry Architecture:**
  - Backend adapter for **TomTom Traffic API** (real-time flow speeds, congestion ratios, incidents).
  - Optional backend adapter for **Google Routes API** (traffic-aware duration).
  - Clear, transparent labeling: Routes are labeled **Baseline OSRM** unless an authenticated traffic API feed is active.
- **Active Navigation Experience & Deviation Alerts:**
  - In-trip turn-by-turn guidance HUD.
  - Real-time route deviation detection: Monitors vehicle position every 5s against the active route polyline. If the vehicle veers >100m off course, alerts the driver and triggers 1-click recalculation.
  - Built-in **Simulate Run** engine allowing presenters to simulate emergency driving along the route in real-time.

---

## 3. Technology Stack

### Frontend
- **Framework:** React 18, TypeScript, Vite
- **Styling:** Tailwind CSS (custom emergency dark palette: Deep Navy `#070B14`, Charcoal `#1E293B`, Emergency Red `#EF4444`, Fire Blue `#3B82F6`)
- **Mapping:** Leaflet, React-Leaflet
- **Icons:** Lucide React
- **HTTP Client:** Axios

### Backend
- **Framework:** Python 3.10+ / 3.14, FastAPI, Uvicorn
- **Validation:** Pydantic v2, Pydantic-Settings
- **Database:** SQLite with SQLAlchemy ORM (PostgreSQL/PostGIS ready)
- **HTTP Client:** HTTPX (async requests to OSRM, Nominatim, Overpass, and TomTom)
- **Testing:** Pytest, FastAPI TestClient

---

## 4. Project Folder Structure

```
project/
├── .env.example                # Template environment variables
├── .env                        # Local active environment configuration
├── .gitignore                  # Git ignore rules
├── README.md                   # Complete documentation
│
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py             # FastAPI entrypoint, CORS, lifespan database seed
│   │   ├── config.py           # Pydantic Settings & environment variables
│   │   ├── database.py         # SQLAlchemy engine and session
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   └── facility.py     # Facility database model
│   │   ├── schemas/
│   │   │   ├── __init__.py
│   │   │   ├── facility.py     # Pydantic facility schemas
│   │   │   └── routing.py      # Route request/response/deviation schemas
│   │   ├── routers/
│   │   │   ├── facilities.py   # /api/facilities endpoints
│   │   │   ├── routing.py      # /api/routes and deviation check endpoints
│   │   │   ├── traffic.py      # /api/traffic status and flow endpoints
│   │   │   └── geocoding.py    # /api/geocode destination search endpoint
│   │   ├── services/
│   │   │   ├── osrm_service.py # OSRM baseline routing adapter
│   │   │   ├── tomtom_service.py # TomTom Traffic API flow adapter
│   │   │   ├── google_routes_service.py # Google Routes API adapter
│   │   │   ├── facility_service.py # Facility repository & Overpass sync
│   │   │   ├── geocoding_service.py # Nominatim geocoding & Bengaluru index
│   │   │   └── route_comparison_service.py # Route ranking & vehicle mode weighting
│   │   └── utils/
│   │       ├── distance.py     # Haversine distance & line-to-point projections
│   │       └── validators.py   # Geobounds & query sanitization
│   ├── tests/
│   │   ├── conftest.py         # Pytest fixtures and test DB setup
│   │   └── test_api.py         # 11 unit & integration tests
│   ├── requirements.txt        # Backend dependencies
│   └── resqroute.db            # SQLite database file
│
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── Header.tsx           # Status bar and mode indicator
    │   │   ├── Sidebar.tsx          # Navigation controls and facility directory
    │   │   ├── MapView.tsx          # Leaflet map, polylines, and markers
    │   │   ├── VehicleModeSelector.tsx # Ambulance vs Fire Service toggle
    │   │   ├── DestinationSearch.tsx   # Search input, presets, map picker
    │   │   ├── RouteCard.tsx        # Route distance, duration, and recommendation
    │   │   ├── RouteComparison.tsx  # Multi-route trade-off breakdown
    │   │   ├── FacilityPopup.tsx    # Details popup for hospitals/fire stations
    │   │   ├── NavigationPanel.tsx  # Active turn-by-turn HUD & deviation alert
    │   │   └── ProviderStatus.tsx   # Diagnostics and API telemetry modal
    │   ├── hooks/
    │   │   ├── useGeolocation.ts    # GPS tracking & demo location picker
    │   │   └── useNavigation.ts     # Active trip manager & deviation monitor
    │   ├── services/
    │   │   ├── api.ts               # Axios instance
    │   │   ├── routing.ts           # Route API client
    │   │   ├── facilities.ts        # Facility API client
    │   │   ├── traffic.ts           # Traffic API client
    │   │   └── geocoding.ts         # Geocoding API client
    │   ├── types/
    │   │   ├── facility.ts          # Facility interfaces
    │   │   ├── route.ts             # Route and step interfaces
    │   │   └── navigation.ts        # Navigation HUD interfaces
    │   ├── utils/
    │   │   ├── coordinates.ts       # SVG Leaflet DivIcons & preset coords
    │   │   └── formatters.ts        # Time, distance, and ETA formatters
    │   ├── pages/
    │   │   └── Dashboard.tsx        # Master dashboard view
    │   ├── App.tsx
    │   ├── main.tsx
    │   └── index.css                # Dark theme & Leaflet styles
    ├── package.json
    ├── tailwind.config.js
    ├── postcss.config.js
    └── vite.config.ts
```

---

## 5. Prerequisites

- **Node.js:** v18.0.0 or later (v20+ recommended)
- **Python:** v3.10 or later
- **Operating System:** Windows 10/11, macOS, or Linux

---

## 6. Installation & Quick Start

### Step 1: Clone or Navigate to the Project

```bash
cd project
```

### Step 2: Configure Environment Variables

Create your `.env` file from `.env.example`:

```bash
copy .env.example .env
```

*(On Linux / macOS: `cp .env.example .env`)*

### Step 3: Setup and Run the Backend

```bash
cd backend

# Create Python virtual environment
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On Linux/macOS:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run database migrations / initialize seed data & start server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

The FastAPI backend will start at `http://127.0.0.1:8000`.  
Verify health: `http://127.0.0.1:8000/api/health`  
Interactive Swagger Docs: `http://127.0.0.1:8000/docs`

### Step 4: Setup and Run the Frontend

Open a new terminal window:

```bash
cd frontend

# Install npm dependencies
npm install

# Start Vite development server
npm run dev
```

The frontend will be available at: `http://localhost:5173`

---

## 7. API Keys Setup (Optional for Live Traffic)

ResQRoute runs immediately in **Demonstration / Baseline Mode** without requiring external API keys. If you want to enable live traffic speeds and incidents:

### How to Obtain a Free TomTom Traffic API Key

1. Register for a free developer account at [developer.tomtom.com](https://developer.tomtom.com/).
2. Create an application to get your free API Key (includes 2,500 free daily transactions).
3. Open your `.env` file in the project root:
   ```env
   TOMTOM_API_KEY=YOUR_ACTUAL_TOMTOM_KEY_HERE
   ENABLE_TOMTOM=true
   ```
4. Restart the backend server. ResQRoute will immediately begin displaying live traffic flow speeds, congestion delays, and incident alerts on Bengaluru routes.

### How to Configure Google Routes API (Optional)

1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Enable the **Routes API**.
3. Generate an API Key under Credentials.
4. In `.env`:
   ```env
   GOOGLE_MAPS_API_KEY=YOUR_GOOGLE_KEY_HERE
   ENABLE_GOOGLE_ROUTES=true
   ```

---

## 8. Running the Backend Test Suite

ResQRoute includes 11 automated Pytest unit and integration tests covering:
- Health check and safe client config (ensuring keys are never exposed)
- Facility retrieval and type filtering (hospitals, fire stations, ambulance stations)
- Nearby facility distance calculation and sorting (Haversine)
- Route request validation and error states
- Route calculation and alternative generation
- Route deviation detection (on-track vs off-course tolerance)
- Unconfigured API key graceful fallbacks
- Nominatim destination geocoding

To run the test suite:

```bash
cd backend
venv\Scripts\activate
pytest tests -v
```

---

## 9. How to Demonstrate ResQRoute (College / Review Walkthrough)

1. **Open the Dashboard:** Open `http://localhost:5173` in your browser.
2. **Examine the Interface:** Notice the full-screen dark cockpit dashboard, large interactive Bengaluru map, and the status bar indicating `GPS: Demo Mode` and `Traffic: Baseline OSRM`.
3. **Switch Starting Hub:** In the sidebar under **Current Driver Location**, click **Change Demo** and select `Kempegowda Bus Station (Majestic)`. Notice the vehicle marker shifts in real-time.
4. **Switch Vehicle Modes:** Click **Fire Service Mode**. The theme shifts to emergency blue, fire station markers are prioritized, and the quick targets adapt to major fire stations. Switch back to **Ambulance Mode**.
5. **Select a Target Destination:**
   - Either click one of the quick presets like `NIMHANS Trauma Care`,
   - Or type a locality like `Koramangala`,
   - Or click the **Map Pin** button and click anywhere on the Bengaluru map.
6. **Compare Routes:** ResQRoute queries OSRM and plots the returned route polylines. Review **Route 1** vs **Route 2**, comparing distance, estimated time, and the recommendation rationale.
7. **Inspect Facilities:** Click on any red hospital or blue fire station marker on the map to view the verified address, emergency contact phone, and source attribution.
8. **Start Navigation:** Click **START EMERGENCY NAVIGATION**. The bottom HUD expands showing next maneuver, distance remaining, and ETA clock time.
9. **Simulate Driving Run:** Click **Simulate Run** in the bottom panel. Watch the ambulance move along the Bengaluru road network step-by-step as distance counts down.
10. **Test Deviation Alert:** Click on the map far away from the route. The system detects the deviation (>100m) and displays an alert banner offering 1-click route recalculation.
11. **View Diagnostics:** Click **Diagnostics** in the top bar to inspect telemetry, provider connectivity, and the academic prototype notice.

---

## 10. Known Limitations & Future Work

- **Traffic Coverage:** When external traffic keys are not configured, travel durations represent baseline speeds derived from OpenStreetMap speed profiles.
- **Signal Pre-emption:** In actual municipal implementations, integration with Bengaluru Traffic Police (BTP) automated traffic signal corridors would be required.
- **Hospital Bed Telemetry:** In this prototype, facility databases contain operational verified details but do not have access to live casualty bed vacancies.
- **Future Scope:** PostGIS integration for complex spatial joins, native mobile GPS application (React Native / Android SDK), and integration with Karnataka 108 Arogya Kavacha dispatch APIs.

