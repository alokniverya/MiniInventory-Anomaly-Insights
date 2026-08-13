from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.anomaly import (
    DEFAULT_MIN_PERIODS,
    DEFAULT_THRESHOLD,
    DEFAULT_WINDOW,
    detect_anomalies,
)
from app.auth import get_current_user
from app.database import get_db
from app.models import Movement, Product, User
from app.schemas import (
    AnomalyOut,
    MovementCreate,
    MovementOut,
    MovementPage,
    ProductCreate,
    ProductOut,
)

router = APIRouter(prefix="/products", tags=["products"])


def _get_product_or_404(product_id: int, db: Session) -> Product:
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Product not found"
        )
    return product


@router.post("", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> Product:
    existing = db.scalar(select(Product).where(Product.sku == payload.sku))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="SKU already exists"
        )
    product = Product(**payload.model_dump())
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.get("", response_model=list[ProductOut])
def list_products(db: Session = Depends(get_db)) -> list[Product]:
    return list(db.scalars(select(Product).order_by(Product.created_at.desc())))


@router.post(
    "/{product_id}/movements",
    response_model=MovementOut,
    status_code=status.HTTP_201_CREATED,
)
def create_movement(
    product_id: int,
    payload: MovementCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> Movement:
    _get_product_or_404(product_id, db)
    movement = Movement(
        product_id=product_id,
        quantity_change=payload.quantity_change,
        reason=payload.reason,
        **({"occurred_at": payload.occurred_at} if payload.occurred_at else {}),
    )
    db.add(movement)
    db.commit()
    db.refresh(movement)
    return movement


@router.get("/{product_id}/movements", response_model=MovementPage)
def list_movements(
    product_id: int,
    db: Session = Depends(get_db),
    start: datetime | None = Query(None, description="Filter: occurred_at >= start"),
    end: datetime | None = Query(None, description="Filter: occurred_at <= end"),
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
) -> MovementPage:
    _get_product_or_404(product_id, db)

    filters = [Movement.product_id == product_id]
    if start is not None:
        filters.append(Movement.occurred_at >= start)
    if end is not None:
        filters.append(Movement.occurred_at <= end)

    total = db.scalar(
        select(func.count()).select_from(Movement).where(*filters)
    )
    items = list(
        db.scalars(
            select(Movement)
            .where(*filters)
            .order_by(Movement.occurred_at.desc())
            .limit(limit)
            .offset(offset)
        )
    )
    return MovementPage(total=total or 0, limit=limit, offset=offset, items=items)


@router.get("/{product_id}/anomalies", response_model=list[AnomalyOut])
def get_anomalies(
    product_id: int,
    db: Session = Depends(get_db),
    window: int = Query(DEFAULT_WINDOW, ge=2),
    min_periods: int = Query(DEFAULT_MIN_PERIODS, ge=2),
    threshold: float = Query(DEFAULT_THRESHOLD, gt=0),
) -> list[AnomalyOut]:
    """Public, read-only: statistical outliers in a product's movement history."""
    _get_product_or_404(product_id, db)
    movements = list(
        db.scalars(
            select(Movement)
            .where(Movement.product_id == product_id)
            .order_by(Movement.occurred_at)
        )
    )
    results = detect_anomalies(
        movements, window=window, min_periods=min_periods, threshold=threshold
    )
    return [
        AnomalyOut(
            id=r.movement.id,
            product_id=r.movement.product_id,
            quantity_change=r.movement.quantity_change,
            reason=r.movement.reason,
            occurred_at=r.movement.occurred_at,
            z_score=r.z_score,
            window_mean=r.window_mean,
            window_std=r.window_std,
        )
        for r in results
    ]
