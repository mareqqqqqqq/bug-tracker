from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.exceptions import RequestValidationError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.backend.core.dependencies import get_project_member, require_project_role
from app.backend.db import get_db
from app.backend.models.bug import Bug
from app.backend.models.project import Project, ProjectMember, ProjectRole
from app.backend.models.user import User
from app.backend.models.version import Version
from app.backend.schemas.bug import BugCard, BugCreate, BugListItem, UserShort, VersionShort, BugSubmit
from app.backend.api.attachment import Attachment, build_attachment
from app.backend.models.attachment import Attachment
from app.backend.models.bug import Bug, BugStatus
from app.backend.schemas.bug import BugReturn
from app.backend.models.comment import Comment

router = APIRouter(prefix="/projects/{project_id}/bugs", tags=["bugs"])


async def build_bug_card(bug: Bug, db: AsyncSession) -> BugCard:
    author = await db.get(User, bug.author_id)
    assignee = await db.get(User, bug.assignee_id) if bug.assignee_id else None
    version = await db.get(Version, bug.version_id)
    attachments = (
        await db.scalars(
            select(Attachment).where(Attachment.bug_id == bug.id).order_by(Attachment.id)
        )
    ).all()
    return BugCard(
        id=bug.id,
        number=bug.number,
        title=bug.title,
        description=bug.description,
        status=bug.status,
        priority=bug.priority,
        assignee=UserShort.model_validate(assignee) if assignee else None,
        author=UserShort.model_validate(author),
        version=VersionShort.model_validate(version),
        deadline=bug.deadline,
        fix_url=bug.fix_url,
        fix_description=bug.fix_description,
        attachments=[build_attachment(attachment, bug.project_id) for attachment in attachments],
        created_at=bug.created_at,
        updated_at=bug.updated_at,
    )


@router.post("", response_model=BugCard, status_code=status.HTTP_201_CREATED)
async def create_bug(
    project_id: int,
    data: BugCreate,
    member: ProjectMember = Depends(require_project_role(ProjectRole.tester, ProjectRole.lead)),
    db: AsyncSession = Depends(get_db),
) -> BugCard:
    version = await db.scalar(
        select(Version).where(Version.id == data.version_id, Version.project_id == project_id)
    )
    if version is None:
        raise RequestValidationError([{
            "type": "value_error",
            "loc": ("body", "version_id"),
            "msg": "Версия не найдена",
            "input": data.version_id,
        }])

    await db.execute(select(Project.id).where(Project.id == project_id).with_for_update())
    next_number = await db.scalar(
        select(func.coalesce(func.max(Bug.number), 0) + 1).where(Bug.project_id == project_id)
    )

    bug = Bug(
        project_id=project_id,
        number=next_number,
        title=data.title,
        description=data.description,
        priority=data.priority,
        version_id=version.id,
        deadline=data.deadline,
        author_id=member.user_id,
    )
    db.add(bug)
    await db.commit()
    await db.refresh(bug)
    return await build_bug_card(bug, db)


@router.get("", response_model=list[BugListItem])
async def list_bugs(
    project_id: int,
    member: ProjectMember = Depends(get_project_member),
    db: AsyncSession = Depends(get_db),
) -> list[BugListItem]:
    stmt = (
        select(Bug, User)
        .outerjoin(User, User.id == Bug.assignee_id)
        .where(Bug.project_id == project_id)
        .order_by(Bug.created_at.desc(), Bug.id.desc())
    )
    rows = (await db.execute(stmt)).all()
    return [
        BugListItem(
            id=bug.id,
            number=bug.number,
            title=bug.title,
            status=bug.status,
            priority=bug.priority,
            assignee=UserShort.model_validate(assignee) if assignee else None,
            deadline=bug.deadline,
            created_at=bug.created_at,
        )
        for bug, assignee in rows
    ]


@router.get("/{bug_id}", response_model=BugCard)
async def get_bug(
    project_id: int,
    bug_id: int,
    member: ProjectMember = Depends(get_project_member),
    db: AsyncSession = Depends(get_db),
) -> BugCard:
    bug = await db.scalar(select(Bug).where(Bug.id == bug_id, Bug.project_id == project_id))
    if bug is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Баг не найден")
    return await build_bug_card(bug, db)


@router.post("/{bug_id}/take", response_model=BugCard)
async def take_bug(project_id: int, bug_id: int, member: ProjectMember = Depends(require_project_role(ProjectRole.developer)),
                   db: AsyncSession = Depends(get_db)) -> BugCard:
    bug = await db.scalar(
        select(Bug).where(Bug.id == bug_id, Bug.project_id == project_id).with_for_update()
    )
    if bug is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Баг не найден")
    if bug.status != BugStatus.new:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Баг уже взят")

    bug.status = BugStatus.in_progress
    bug.assignee_id = member.user_id
    await db.commit()
    await db.refresh(bug)
    return await build_bug_card(bug, db)



@router.post("/{bug_id}/submit", response_model=BugCard)
async def submit_bug(
    project_id: int,
    bug_id: int,
    data: BugSubmit,
    member: ProjectMember = Depends(get_project_member),
    db: AsyncSession = Depends(get_db),
) -> BugCard:
    bug = await db.scalar(
        select(Bug).where(Bug.id == bug_id, Bug.project_id == project_id).with_for_update()
    )
    if bug is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Баг не найден")
    if bug.assignee_id != member.user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Недостаточно прав")
    if bug.status not in (BugStatus.in_progress, BugStatus.returned):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Действие недоступно в текущем статусе",
        )

    bug.fix_url = data.fix_url
    bug.fix_description = data.fix_description
    bug.status = BugStatus.review
    await db.commit()
    await db.refresh(bug)
    return await build_bug_card(bug, db)


@router.post("/{bug_id}/return", response_model=BugCard)
async def return_bug(
    project_id: int,
    bug_id: int,
    data: BugReturn,
    member: ProjectMember = Depends(require_project_role(ProjectRole.tester)),
    db: AsyncSession = Depends(get_db),
) -> BugCard:
    bug = await db.scalar(
        select(Bug).where(Bug.id == bug_id, Bug.project_id == project_id).with_for_update()
    )
    if bug is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Баг не найден")
    if bug.status != BugStatus.review:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Действие недоступно в текущем статусе",
        )

    db.add(Comment(bug_id=bug.id, author_id=member.user_id, text=data.reason, is_return=True))
    bug.status = BugStatus.returned
    await db.commit()
    await db.refresh(bug)
    return await build_bug_card(bug, db)