from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.backend.core.dependencies import get_project_member, require_project_role
from app.backend.db import get_db
from app.backend.models.project import ProjectMember, ProjectRole
from app.backend.models.version import Version
from app.backend.schemas.version import VersionCreate, VersionOut

router = APIRouter(prefix="/projects/{project_id}/versions", tags=["versions"])


@router.get("", response_model=list[VersionOut])
async def list_versions(
    project_id: int,
    member: ProjectMember = Depends(get_project_member),
    db: AsyncSession = Depends(get_db),
) -> list[Version]:
    result = await db.scalars(
        select(Version)
        .where(Version.project_id == project_id)
        .order_by(Version.released_at, Version.id)
    )
    return list(result)


@router.post("", response_model=VersionOut, status_code=status.HTTP_201_CREATED)
async def create_version(
    project_id: int,
    data: VersionCreate,
    lead: ProjectMember = Depends(require_project_role(ProjectRole.lead)),
    db: AsyncSession = Depends(get_db),
) -> Version:
    version = Version(project_id=project_id, name=data.name, released_at=data.released_at)
    db.add(version)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Версия с таким названием уже есть",
        )
    return version