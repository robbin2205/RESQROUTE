from fastapi import APIRouter, Query, HTTPException
from app.services.geocoding_service import geocoding_service

router = APIRouter(prefix="/geocode", tags=["Geocoding"])

@router.get("")
async def search_destination(q: str = Query(..., min_length=2, max_length=150, description="Destination search query")):
    """
    Geocodes a search string within Bengaluru using Nominatim and verified locality index.
    """
    results = await geocoding_service.search(q)
    return {
        "query": q,
        "count": len(results),
        "results": results,
    }

