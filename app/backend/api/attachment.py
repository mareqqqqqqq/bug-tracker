import mimetypes
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, status
from fastapi.exceptions import RequestValidationError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.backend.core.config import settings
from app.backend.core.dependencies import get_project_member
from app.backend.db import get_db
from app.backend.models.attachment import Attachment
from app.backend.models.bug import Bug
from app.backend.models.project import ProjectMember
from app.backend.schemas.attachment import AttachmentOut
from fastapi.responses import FileResponse

router = APIRouter(prefix="/projects/{project_id}/bugs/{bug_id}/attachments", tags=["attachments"])

MAX_FILE_SIZE = 10 * 1024 * 1024
MAX_FILES_PER_BUG = 10
ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "webp", "pdf", "txt", "log", "zip"}
CHUNK_SIZE = 1024 * 1024

upload_dir = Path(settings.UPLOAD_DIR)


def file_error(message: str) -> RequestValidationError:
    return RequestValidationError([{
        "type": "value_error",
        "loc": ("body", "file"),
        "msg": message,
        "input": None,
    }])


def build_attachment(attachment: Attachment, project_id: int) -> AttachmentOut:
    return AttachmentOut(
        id=attachment.id,
        filename=attachment.filename,
        content_type=attachment.content_type,
        size=attachment.size,
        url=f"/api/v1/projects/{project_id}/bugs/{attachment.bug_id}/attachments/{attachment.id}",
    )


@router.post("", response_model=AttachmentOut, status_code=status.HTTP_201_CREATED)
async def upload_attachment(
    project_id: int,
    bug_id: int,
    file: UploadFile,
    member: ProjectMember = Depends(get_project_member),
    db: AsyncSession = Depends(get_db),
) -> AttachmentOut:
    bug = await db.scalar(
        select(Bug).where(Bug.id == bug_id, Bug.project_id == project_id).with_for_update()
    )
    if bug is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Баг не найден")
    if bug.author_id != member.user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Недостаточно прав")

    filename = Path(file.filename or "").name
    extension = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if extension not in ALLOWED_EXTENSIONS:
        raise file_error("Недопустимый формат")
    if len(filename) > 255:
        raise file_error("Слишком длинное имя файла")

    count = await db.scalar(
        select(func.count()).select_from(Attachment).where(Attachment.bug_id == bug_id)
    )
    if count >= MAX_FILES_PER_BUG:
        raise file_error(f"Можно прикрепить не больше {MAX_FILES_PER_BUG} файлов")

    content_type = mimetypes.guess_type(filename)[0] or "application/octet-stream"
    stored_name = f"{uuid.uuid4().hex}.{extension}"
    upload_dir.mkdir(parents=True, exist_ok=True)
    path = upload_dir / stored_name

    size = 0
    try:
        with path.open("wb") as out:
            while chunk := await file.read(CHUNK_SIZE):
                size += len(chunk)
                if size > MAX_FILE_SIZE:
                    raise file_error("Размер больше 10 МБ")
                out.write(chunk)

        attachment = Attachment(
            bug_id=bug_id,
            uploaded_by_id=member.user_id,
            filename=filename,
            stored_name=stored_name,
            content_type=content_type,
            size=size,
        )
        db.add(attachment)
        await db.commit()
    except BaseException:
        path.unlink(missing_ok=True)
        raise

    await db.refresh(attachment)
    return build_attachment(attachment, project_id)


@router.get("/{attachment_id}")
async def download_attachment(
    project_id: int,
    bug_id: int,
    attachment_id: int,
    member: ProjectMember = Depends(get_project_member),
    db: AsyncSession = Depends(get_db),
) -> FileResponse:
    attachment = await db.scalar(
        select(Attachment)
        .join(Bug, Bug.id == Attachment.bug_id)
        .where(
            Attachment.id == attachment_id,
            Attachment.bug_id == bug_id,
            Bug.project_id == project_id,
        )
    )
    if attachment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Файл не найден")

    path = upload_dir / attachment.stored_name
    if not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Файл не найден")

    return FileResponse(path, media_type=attachment.content_type, filename=attachment.filename)