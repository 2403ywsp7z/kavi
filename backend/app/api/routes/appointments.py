from __future__ import annotations

from datetime import date
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from supabase import Client

from app.database import get_db_client
from app.schemas.appointment import (
    AppointmentAvailabilityResponse,
    AppointmentCreate,
    AppointmentListResponse,
    AppointmentReschedule,
    AppointmentResponse,
)
from app.services import appointment_service

router = APIRouter(prefix="/api/v1/appointments", tags=["Appointments"])


@router.get(
    "",
    response_model=AppointmentListResponse,
    summary="List appointments",
    description="Retrieve persisted appointments filtered by status, date, or customer/reference search.",
)
def list_appointments(
    status_filter: Optional[Literal["booked", "cancelled"]] = Query(default=None, alias="status"),
    target_date: Optional[date] = Query(default=None, alias="date"),
    search: Optional[str] = Query(default=None, max_length=120),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    client: Client = Depends(get_db_client),
) -> AppointmentListResponse:
    return appointment_service.list_appointments(
        client,
        status=status_filter,
        target_date=target_date,
        search=search,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/availability",
    response_model=AppointmentAvailabilityResponse,
    summary="Check appointment availability",
    description="Returns real booked intervals and open slots for a future date derived strictly from Supabase records.",
)
def check_availability(
    target_date: date = Query(..., alias="date"),
    slot_minutes: int = Query(default=30, ge=15, le=120),
    business_start_hour: int = Query(default=9, ge=0, le=22),
    business_end_hour: int = Query(default=18, ge=1, le=23),
    client: Client = Depends(get_db_client),
) -> AppointmentAvailabilityResponse:
    return appointment_service.get_availability(
        client,
        target_date=target_date,
        slot_minutes=slot_minutes,
        business_start_hour=business_start_hour,
        business_end_hour=business_end_hour,
    )


@router.get(
    "/{appointment_id}",
    response_model=AppointmentResponse,
    summary="Get appointment by ID",
    description="Retrieve a single appointment record by UUID.",
)
def get_appointment(
    appointment_id: UUID,
    client: Client = Depends(get_db_client),
) -> AppointmentResponse:
    return appointment_service.get_appointment(client, appointment_id)


@router.post(
    "",
    response_model=AppointmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create appointment",
    description="Book a future appointment while preventing overlapping active bookings at both service and PostgreSQL constraint levels.",
)
def create_appointment(
    payload: AppointmentCreate,
    client: Client = Depends(get_db_client),
) -> AppointmentResponse:
    return appointment_service.create_appointment(client, payload)


@router.patch(
    "/{appointment_id}/reschedule",
    response_model=AppointmentResponse,
    summary="Reschedule appointment",
    description="Safely reschedule an active booked appointment to a non-overlapping future time window.",
)
def reschedule_appointment(
    appointment_id: UUID,
    payload: AppointmentReschedule,
    client: Client = Depends(get_db_client),
) -> AppointmentResponse:
    return appointment_service.reschedule_appointment(client, appointment_id, payload)


@router.patch(
    "/{appointment_id}/cancel",
    response_model=AppointmentResponse,
    summary="Cancel appointment",
    description="Cancel an active appointment and release its time slot.",
)
def cancel_appointment(
    appointment_id: UUID,
    client: Client = Depends(get_db_client),
) -> AppointmentResponse:
    return appointment_service.cancel_appointment(client, appointment_id)
