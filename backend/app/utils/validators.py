from typing import Tuple

BENGALURU_BBOX = {
    "min_lat": 12.70,
    "max_lat": 13.30,
    "min_lon": 77.30,
    "max_lon": 77.95,
}

def is_within_bengaluru_bounds(lat: float, lon: float) -> bool:
    """Check if coordinates fall within greater Bengaluru region."""
    return (
        BENGALURU_BBOX["min_lat"] <= lat <= BENGALURU_BBOX["max_lat"]
        and BENGALURU_BBOX["min_lon"] <= lon <= BENGALURU_BBOX["max_lon"]
    )

def sanitize_search_query(query: str) -> str:
    """Sanitize place/address search string while preserving house numbers, slashes, and punctuation."""
    cleaned = "".join(ch for ch in query if ch.isalnum() or ch in " ,.-_/#&':")
    return cleaned.strip()[:150]
