from sqlalchemy import Column, Integer, String, Float, Text
from app.database import Base

class Facility(Base):
    __tablename__ = "facilities"

    id = Column(Integer, primary_key=True, index=True)
    facility_name = Column(String(255), nullable=False, index=True)
    facility_type = Column(String(50), nullable=False, index=True)  # 'hospital', 'fire_station', 'ambulance_station'
    latitude = Column(Float, nullable=False, index=True)
    longitude = Column(Float, nullable=False, index=True)
    address = Column(String(500), nullable=True)
    phone_number = Column(String(100), nullable=True)
    source = Column(String(100), default="OpenStreetMap")
    source_url = Column(String(500), nullable=True)
    verification_status = Column(String(50), default="Partially Verified")  # 'Unverified', 'Partially Verified', 'Verified'
    last_verified_date = Column(String(50), nullable=True)
    confidence_level = Column(String(50), default="Medium")  # 'High', 'Medium', 'Low'
    additional_notes = Column(Text, nullable=True)

