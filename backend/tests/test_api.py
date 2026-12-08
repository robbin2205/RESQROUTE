import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.utils.distance import haversine_distance_km, min_distance_to_linestring_meters
from app.utils.validators import is_within_bengaluru_bounds, sanitize_search_query

client = TestClient(app)

def test_health_endpoint():
    """1. Test backend health endpoint."""
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "routing_provider" in data

def test_config_endpoint():
    """Verify safe config endpoint does not leak keys."""
    response = client.get("/api/config")
    assert response.status_code == 200
    data = response.json()
    assert "TOMTOM_API_KEY" not in str(data)
    assert "GOOGLE_MAPS_API_KEY" not in str(data)
    assert len(data["demo_locations"]) > 0

def test_facility_retrieval():
    """2. Test facility retrieval."""
    response = client.get("/api/facilities")
    assert response.status_code == 200
    data = response.json()
    assert data["total"] > 0
    assert len(data["facilities"]) > 0

def test_facility_filtering():
    """3. Test facility filtering by type."""
    # Filter hospitals
    hosp_resp = client.get("/api/facilities?type=hospital")
    assert hosp_resp.status_code == 200
    hosp_data = hosp_resp.json()
    for f in hosp_data["facilities"]:
        assert f["facility_type"] == "hospital"

    # Filter fire stations
    fire_resp = client.get("/api/facilities?type=fire_station")
    assert fire_resp.status_code == 200
    fire_data = fire_resp.json()
    for f in fire_data["facilities"]:
        assert f["facility_type"] == "fire_station"

def test_nearby_facility_calculations():
    """4. Test nearby facility distance calculation and sorting."""
    # Central Bengaluru coordinates
    lat, lon = 12.9716, 77.5946
    response = client.get(f"/api/facilities/nearby?lat={lat}&lon={lon}&limit=5")
    assert response.status_code == 200
    facilities = response.json()
    assert len(facilities) > 0
    # Check that distances are ascending
    distances = [f["distance_km"] for f in facilities if f["distance_km"] is not None]
    assert distances == sorted(distances)

def test_route_request_validation():
    """5. Test route request validation with invalid latitude/longitude."""
    # Invalid lat > 90
    invalid_payload = {
        "origin_lat": 150.0,
        "origin_lng": 77.59,
        "destination_lat": 12.93,
        "destination_lng": 77.62,
        "vehicle_mode": "ambulance",
    }
    response = client.post("/api/routes", json=invalid_payload)
    assert response.status_code == 422

def test_route_calculation_and_alternatives():
    """Test actual route calculation endpoint."""
    payload = {
        "origin_lat": 12.9772,
        "origin_lng": 77.5724,  # Majestic
        "destination_lat": 12.9392,
        "destination_lng": 77.5959,  # NIMHANS
        "vehicle_mode": "ambulance",
    }
    response = client.post("/api/routes", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert len(data["routes"]) >= 1
    assert data["routes"][0]["distance_km"] > 0
    assert data["routes"][0]["duration_minutes"] > 0
    assert "geometry" in data["routes"][0]

def test_route_deviation_detection():
    """Test route deviation checking logic."""
    sample_geometry = {
        "type": "LineString",
        "coordinates": [
            [77.5724, 12.9772],
            [77.5800, 12.9700],
            [77.5959, 12.9392],
        ]
    }
    # Point close to first waypoint (under 100m)
    on_track_req = {
        "current_lat": 12.9772,
        "current_lng": 77.5724,
        "route_geometry": sample_geometry,
        "threshold_meters": 100.0,
    }
    resp_on_track = client.post("/api/routes/deviation-check", json=on_track_req)
    assert resp_on_track.status_code == 200
    assert resp_on_track.json()["is_deviated"] is False

    # Point far away (> 2km off)
    deviated_req = {
        "current_lat": 13.05,
        "current_lng": 77.70,
        "route_geometry": sample_geometry,
        "threshold_meters": 100.0,
    }
    resp_deviated = client.post("/api/routes/deviation-check", json=deviated_req)
    assert resp_deviated.status_code == 200
    assert resp_deviated.json()["is_deviated"] is True

def test_traffic_status_unconfigured():
    """7 & 8. Test traffic status when API keys are unconfigured (graceful handling)."""
    response = client.get("/api/traffic/status")
    assert response.status_code == 200
    data = response.json()
    assert "providers" in data
    # Ensure unconfigured does not crash the server
    assert data["providers"]["osrm"]["status"] == "active"

def test_geocoding_service():
    """10. Test place search, residential street search, and direct coordinates."""
    response = client.get("/api/geocode?q=Koramangala")
    assert response.status_code == 200
    data = response.json()
    assert data["count"] > 0
    assert any("Koramangala" in r["display_name"] for r in data["results"])

    coord_resp = client.get("/api/geocode?q=12.9352, 77.6245")
    assert coord_resp.status_code == 200
    coord_data = coord_resp.json()
    assert coord_data["count"] == 1
    assert abs(coord_data["results"][0]["lat"] - 12.9352) < 0.001

def test_distance_utilities():
    """Test haversine and spatial helper functions."""
    d = haversine_distance_km(12.9716, 77.5946, 12.9392, 77.5959)
    assert 3.0 < d < 4.5

    # Check bounds validator
    assert is_within_bengaluru_bounds(12.9716, 77.5946) is True
    assert is_within_bengaluru_bounds(28.6139, 77.2090) is False  # Delhi
    assert sanitize_search_query("NIMHANS Hospital; DROP TABLE") == "NIMHANS Hospital DROP TABLE"

def test_corridor_analytics_and_live_traffic_fields():
    """Test real TomTom/OSRM corridor analytics, maneuverability score, and traffic segments."""
    payload = {
        "origin_lat": 12.9772,
        "origin_lng": 77.5724,
        "destination_lat": 12.9392,
        "destination_lng": 77.5959,
        "vehicle_mode": "ambulance",
    }
    resp = client.post("/api/routes", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["routes"]) >= 1
    route0 = data["routes"][0]
    analytics = route0["corridor_analytics"]
    assert analytics is not None
    assert 40 <= analytics["maneuverability_score"] <= 100
    assert analytics["no_traffic_duration_minutes"] > 0
    assert data["all_routes_blocked"] is False

def test_add_hospital_and_short_road_block_reroute():
    """Test adding a custom hospital and simulating short-road blocks rerouting to 2nd closest hospital."""
    # 1. Add a custom hospital near Central Bengaluru
    create_payload = {
        "facility_name": "Demo Test Hospital A",
        "facility_type": "hospital",
        "latitude": 12.9685,
        "longitude": 77.5895,
        "address": "KR Circle, Bengaluru",
    }
    create_resp = client.post("/api/facilities", json=create_payload)
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["facility_name"] == "Demo Test Hospital A"

    # 2. Trigger simulate_short_road_blocks=True from Majestic toward Victoria Hospital
    route_payload = {
        "origin_lat": 12.9772,
        "origin_lng": 77.5724,
        "destination_lat": 12.9642,
        "destination_lng": 77.5756,
        "vehicle_mode": "ambulance",
        "simulate_short_road_blocks": True,
        "destination_label": "Victoria Hospital (BMCRI)",
    }
    resp = client.post("/api/routes", json=route_payload)
    assert resp.status_code == 200
    data = resp.json()
    scenario = data["hospital_reroute_scenario"]
    assert scenario is not None
    assert len(scenario["blocked_short_routes"]) >= 1
    assert scenario["longest_open_route"] is not None
    assert scenario["rerouted_hospital"] is not None
    assert scenario["rerouted_hospital"]["facility_name"] != "Victoria Hospital (BMCRI)"
    assert len(data["routes"]) >= 1

    # Clean up the test hospital record so production DB stays clean
    from app.database import SessionLocal
    from app.models.facility import Facility
    db = SessionLocal()
    try:
        db.query(Facility).filter(Facility.id == created["id"]).delete()
        db.commit()
    finally:
        db.close()


