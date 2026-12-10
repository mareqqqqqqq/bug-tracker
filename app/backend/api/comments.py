from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.backend.core.dependencies import get_project_member
from app.backend.db import get_db
from app.backend.models.bug import Bug
from app.backend.models.comment import Comment
from app.backend.models.project import ProjectMember
from app.backend.models.user import User
from app.backend.schemas.bug import UserShort
from app.backend.schemas.comment import CommentCreate, CommentOut



router = APIRouter(prefix="/projects/{project_id}/bugs/{bug_id}/comments", tags=["comments"])

async def ensure_bug_exists(project_id: int, bug_id: int, db: AsyncSession) -> None:
    found = await db.scalar(
        select(Bug.id).where(Bug.id == bug_id, Bug.project_id == project_id)
    )

    if found is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Баг не найден")


def build_comment(comment: Comment, author: User) -> CommentOut:
    return CommentOut(
        id=comment.id,
        text=comment.text,
        is_return=comment.is_return,
        author=UserShort.model_validate(author),
        created_at=comment.created_at,
    )

@router.get("", response_model=list[CommentOut])
async def list_comments(
        project_id: int,
        bug_id: int,
        member: ProjectMember = Depends(get_project_member),
        db: AsyncSession = Depends(get_db),
) -> list[CommentOut]:
    await ensure_bug_exists(project_id, bug_id, db)
    rows = (
        await db.execute(
        select(Comment, User)
        .join(User, User.id == Comment.author_id)
        .where(Comment.bug_id == bug_id)
        .order_by(Comment.created_at, Comment.id)
        )
    ).all()
    return [build_comment(comment, author) for comment, author in rows]

@router.post("", response_model=CommentOut, status_code=status.HTTP_201_CREATED)
async def create_comment(
        project_id: int,
        bug_id: int,
        data: CommentCreate,
        member: ProjectMember = Depends(get_project_member),
        db: AsyncSession = Depends(get_db),
) -> CommentOut:
    await ensure_bug_exists(project_id, bug_id, db)
    comment = Comment(bug_id=bug_id, author_id=member.user_id, text=data.text)
    db.add(comment)
    await db.commit()
    await db.refresh(comment)
    author = await db.get(User, member.user_id)
    return build_comment(comment, author)



