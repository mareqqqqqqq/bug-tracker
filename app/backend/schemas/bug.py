from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from app.backend.models.bug import BugPriority, BugStatus
from app.backend.schemas.attachment import AttachmentOut


class UserShort(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class VersionShort(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class BugCreate(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] = Field(
        default="", validate_default=True
    )
    description: Annotated[str, StringConstraints(strip_whitespace=True, max_length=10000)] = Field(
        default="", validate_default=True
    )
    version_id: int | None = Field(default=None, validate_default=True)
    priority: BugPriority | None = Field(default=None, validate_default=True)
    deadline: date | None = None

    @field_validator("title", "description")
    @classmethod
    def required_text(cls, value: str) -> str:
        if not value:
            raise ValueError("Обязательное поле")
        if "\x00" in value:
            raise ValueError("Недопустимый символ")
        return value

    @field_validator("version_id")
    @classmethod
    def required_version(cls, value: int | None) -> int | None:
        if value is None:
            raise ValueError("Выберите версию")
        return value

    @field_validator("priority")
    @classmethod
    def required_priority(cls, value: BugPriority | None) -> BugPriority | None:
        if value is None:
            raise ValueError("Выберите приоритет")
        return value

    @field_validator("deadline")
    @classmethod
    def deadline_not_in_past(cls, value: date | None) -> date | None:
        if value is not None and value < date.today():
            raise ValueError("Дедлайн в прошлом")
        return value


class BugListItem(BaseModel):
    id: int
    number: int
    title: str
    status: BugStatus
    priority: BugPriority
    assignee: UserShort | None
    deadline: date | None
    created_at: datetime


class BugCard(BaseModel):
    id: int
    number: int
    title: str
    description: str
    status: BugStatus
    priority: BugPriority
    assignee: UserShort | None
    author: UserShort
    version: VersionShort
    deadline: date | None
    fix_url: str | None
    fix_description: str | None
    fixed_in_version: VersionShort | None
    closed_by: UserShort | None
    closed_at: datetime | None
    attachments: list[AttachmentOut]
    created_at: datetime
    updated_at: datetime

class BugSubmit(BaseModel):
    fix_url: Annotated[str, StringConstraints(strip_whitespace=True)] = Field(
        default="", validate_default=True
    )
    fix_description: str | None = None

    @field_validator("fix_url")
    @classmethod
    def check_fix_url(cls, value: str) -> str:
        if not value:
            raise ValueError("Обязательное поле")
        if "\x00" in value:
            raise ValueError("Недопустимый символ")
        if not value.startswith("https://"):
            raise ValueError("Ссылка должна начинаться с https://")
        if len(value) > 500:
            raise ValueError("Не более 500 символов")
        return value

    @field_validator("fix_description")
    @classmethod
    def check_fix_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            return None
        if "\x00" in value:
            raise ValueError("Недопустимый символ")
        if len(value) > 5000:
            raise ValueError("Не более 5000 символов")
        return value

class BugReturn(BaseModel):
    reason: Annotated[str, StringConstraints(strip_whitespace=True)] = Field(
        default="", validate_default=True
    )

    @field_validator("reason")
    @classmethod
    def check_reason(cls, value: str) -> str:
        if not value:
            raise ValueError("Опишите, что не работает")
        if "\x00" in value:
            raise ValueError("Недопустимый символ")
        if len(value) > 5000:
            raise ValueError("Не более 5000 символов")
        return value

class BugClose(BaseModel):
    fixed_in_version_id: int | None = Field(default=None, validate_default=True)

    @field_validator("fixed_in_version_id")
    @classmethod
    def required_version(cls, value: int | None) -> int | None:
        if value is None:
            raise ValueError("Выберите версию")
        return value

class BugPlan(BaseModel):
    priority: BugPriority | None = Field(default=None, validate_default=True)
    deadline: date | None = None
    assignee_id: int | None = None

    @field_validator("priority")
    @classmethod
    def required_priority(cls, value: BugPriority | None) -> BugPriority | None:
        if value is None:
            raise ValueError("Выберите приоритет")
        return value