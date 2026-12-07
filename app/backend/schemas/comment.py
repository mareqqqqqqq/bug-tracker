from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints, field_validator

from app.backend.schemas.bug import UserShort

COMMENT_MAX_LENGTH = 5000

class CommentCreate(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True)] = Field(
        default="", validate_default=True
    )

    @field_validator("text")
    @classmethod
    def check_text(cls, value: str) -> str:
        if not value:
            raise ValueError("Обязательное поле")
        if len(value) > COMMENT_MAX_LENGTH:
            raise ValueError(f"Не более {COMMENT_MAX_LENGTH} символов")
        if "\x00" in value:
            raise ValueError("Недопустимый символ")
        return value


class CommentOut(BaseModel):
    id: int
    text: str
    is_return: bool
    author: UserShort
    created_at: datetime