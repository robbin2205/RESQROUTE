import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

# Base directory is the project root (where .env is)
BASE_DIR = Path(__file__).resolve().parent.parent.parent
ENV_FILE = BASE_DIR / ".env"

class Settings(BaseSettings):
    APP_ENV: str = "development"
    DEBUG: bool = True
    APP_NAME: str = "ResQRoute"
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    
    # Database
    DATABASE_URL: str = "sqlite:///./resqroute.db"
    
    # TomTom Traffic API
    TOMTOM_API_KEY: str = ""
    ENABLE_TOMTOM: bool = False
    
    # Google Routes API
    GOOGLE_MAPS_API_KEY: str = ""
    ENABLE_GOOGLE_ROUTES: bool = False
    
    # Routing Engine
    ROUTING_PROVIDER: str = "osrm"
    OSRM_BASE_URL: str = "https://router.project-osrm.org"
    OPENROUTESERVICE_API_KEY: str = ""
    
    # Facility Overpass API
    OVERPASS_API_URL: str = "https://overpass-api.de/api/interpreter"
    
    # Geocoding
    GEOCODING_PROVIDER: str = "nominatim"
    
    # Navigation thresholds
    LOCATION_UPDATE_INTERVAL: int = 5000
    TRAFFIC_REFRESH_INTERVAL: int = 60000
    REROUTE_DISTANCE_THRESHOLD: int = 100

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE) if ENV_FILE.exists() else None,
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()

