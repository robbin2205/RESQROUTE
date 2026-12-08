import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import engine, Base, SessionLocal
from app.services.facility_service import seed_facilities_if_empty
from app.routers import facilities, routing, traffic, geocoding

# Setup logging
logging.basicConfig(
    level=logging.INFO if settings.DEBUG else logging.WARNING,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("resqroute")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Create tables and seed initial Bengaluru emergency facilities
    logger.info("Initializing database tables...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        count = seed_facilities_if_empty(db)
        logger.info("Facility database initialized with %d facilities.", count)
    finally:
        db.close()
    yield
    # Shutdown
    logger.info("ResQRoute backend shutting down.")

app = FastAPI(
    title=settings.APP_NAME,
    description="Real-Time Traffic-Aware Routing for Emergency Vehicles in Bengaluru, Karnataka, India.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS configuration for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "*",  # Permissive for local academic development
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API Routers under /api
app.include_router(facilities.router, prefix="/api")
app.include_router(routing.router, prefix="/api")
app.include_router(traffic.router, prefix="/api")
app.include_router(geocoding.router, prefix="/api")

@app.get("/api/health")
def health_check():
    """Health check endpoint providing status of backend subsystems."""
    return {
        "status": "healthy",
        "app_name": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "routing_provider": settings.ROUTING_PROVIDER,
        "traffic_provider": "TomTom" if settings.ENABLE_TOMTOM and settings.TOMTOM_API_KEY else "Baseline (No Live Traffic Feed)",
        "database": "sqlite_connected",
    }

@app.get("/api/config")
def get_frontend_config():
    """
    Returns non-sensitive client configuration parameters.
    Never exposes raw API keys or credentials.
    """
    return {
        "app_name": settings.APP_NAME,
        "coverage_area": "Bengaluru, Karnataka, India",
        "initial_coordinates": {"latitude": 12.9716, "longitude": 77.5946},
        "location_update_interval_ms": settings.LOCATION_UPDATE_INTERVAL,
        "traffic_refresh_interval_ms": settings.TRAFFIC_REFRESH_INTERVAL,
        "reroute_distance_threshold_m": settings.REROUTE_DISTANCE_THRESHOLD,
        "available_modes": [
            {"id": "ambulance", "label": "Ambulance Mode", "primary_color": "#EF4444"},
            {"id": "fire_service", "label": "Fire Service Mode", "primary_color": "#3B82F6"},
        ],
        "demo_locations": [
            {"name": "Majestic (City Central)", "latitude": 12.9772, "longitude": 77.5724},
            {"name": "Indiranagar (East Corridor)", "latitude": 12.9784, "longitude": 77.6408},
            {"name": "Koramangala (South-East)", "latitude": 12.9345, "longitude": 77.6265},
            {"name": "Malleswaram (North-West)", "latitude": 12.9982, "longitude": 77.5704},
            {"name": "Hebbal (North Highway)", "latitude": 13.0358, "longitude": 77.5970},
            {"name": "Electronic City (South Hub)", "latitude": 12.8452, "longitude": 77.6602},
        ],
        "academic_disclaimer": (
            "ResQRoute is an academic prototype. Route recommendations are based on available "
            "mapping and traffic data and are not guaranteed to be suitable for emergency vehicles. "
            "Always follow official emergency-service protocols and applicable road regulations."
        ),
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=settings.DEBUG)

