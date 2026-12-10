from pydantic import BaseModel, EmailStr
from app.backend.models.project import ProjectRole
from typing import Literal

class MemberAdd(BaseModel):
    email: EmailStr
    role: Literal[ProjectRole.developer, ProjectRole.tester]

class MemberOut(BaseModel):
    user_id: int
    email: EmailStr
    name: str
    role: ProjectRole

