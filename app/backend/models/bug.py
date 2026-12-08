import enum
from datetime import date, datetime

from sqlalchemy import Date, DateTime, Enum, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.backend.db import Base

class BugStatus(str, enum.Enum):
    new = "new"
    in_progress = "in_progress"
    review = "review"
    returned = "returned"
    closed = "closed"


class BugPriority(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"


class Bug(Base):
    __tablename__ = "bug"
    __table_args__ = (UniqueConstraint("project_id", "number"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("project.id"), index=True)
    number: Mapped[int] = mapped_column()
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)
    status: Mapped[BugStatus] = mapped_column(
        Enum(BugStatus, name="bug_status"), default=BugStatus.new
    )
    priority: Mapped[BugPriority] = mapped_column(Enum(BugPriority, name="bug_priority"))
    version_id: Mapped[int] = mapped_column(ForeignKey("version.id"))
    fixed_in_version_id: Mapped[int | None] = mapped_column(ForeignKey("version.id"))
    deadline: Mapped[date | None] = mapped_column(Date)
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    assignee_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    fix_url: Mapped[str | None] = mapped_column(String(500))
    fix_description: Mapped[str | None] = mapped_column(Text)
    closed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


