from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ----- Auth -----
class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# ----- Products -----
class ProductCreate(BaseModel):
    name: str = Field(min_length=1)
    sku: str = Field(min_length=1)
    category: str = Field(min_length=1)
    unit_price: float = Field(ge=0)


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    sku: str
    category: str
    unit_price: float
    created_at: datetime


# ----- Movements -----
class MovementCreate(BaseModel):
    quantity_change: int = Field(description="Positive for stock in, negative for stock out.")
    reason: str | None = None
    occurred_at: datetime | None = Field(
        default=None, description="Defaults to now if omitted."
    )


class MovementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    quantity_change: int
    reason: str | None
    occurred_at: datetime


class MovementPage(BaseModel):
    """Paginated list of movements."""

    total: int
    limit: int
    offset: int
    items: list[MovementOut]


class AnomalyOut(MovementOut):
    """A movement flagged as anomalous, with the score that triggered the flag."""

    z_score: float
    window_mean: float
    window_std: float
