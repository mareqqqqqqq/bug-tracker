from datetime import date
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints, field_validator


class VersionCreate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)]
    released_at: date | None = None

    @field_validator("name")
    @classmethod
    def check_name(cls, value: str) -> str:
        if not value:
            raise ValueError("Заполните поле")
        if "\x00" in value:
            raise ValueError("Недопустимый символ")
        return value


class VersionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    released_at: date | None