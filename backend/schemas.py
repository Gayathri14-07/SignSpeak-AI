"""Define the format of the API response."""
from pydantic import BaseModel, Field


class PredictionResponse(BaseModel):
    gesture: str
    confidence: float = Field(ge=0, le=100)
    accepted: bool
