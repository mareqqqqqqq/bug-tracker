import { useEffect, useState } from 'react';
import { useOutletContext, useParams } from 'react-router';
import Alert from '../components/Alert/Alert.jsx';
import Badge from '../components/Badge/Badge.jsx';
import Breadcrumbs from '../components/Breadcrumbs/Breadcrumbs.jsx';
import FileChip from '../components/FileChip/FileChip.jsx';
import { formatDate, formatDateTime } from '../utils/formatDate.js';
import styles from './BugPage.module.css';
import Button from '../components/Button/Button.jsx';
import Textarea from '../components/Textarea/Textarea.jsx';

function InfoRow({ label, children }) {
  return (
    <div className={styles.infoRow}>
      <span className={`${styles.infoLabel} text-s`}>{label}</span>
      {children}
    </div>
  );
}

function BugPage() {
  const { projectId, bugId } = useParams();
  const { setRole } = useOutletContext();
  const [result, setResult] = useState(null);
  const [commentsResult, setCommentsResult] = useState(null);
  const [commentForm, setCommentForm] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const projectUrl = `/api/v1/projects/${projectId}`;

    async function loadPage() {
      try {
        const [projectResponse, bugResponse] = await Promise.all([
          fetch(projectUrl, options),
          fetch(`${projectUrl}/bugs/${bugId}`, options),
        ]);

        let error = '';

        if (projectResponse.status >= 500 || bugResponse.status >= 500) {
          error = 'Ошибка на сервере, попробуйте позже';
        } else if ([404, 422].includes(projectResponse.status)) {
          error = 'Проект не найден или у вас нет к нему доступа';
        } else if (!projectResponse.ok) {
          error = 'Не удалось загрузить проект';
        } else if ([404, 422].includes(bugResponse.status)) {
          error = 'Баг не найден';
        } else if (!bugResponse.ok) {
          error = 'Не удалось загрузить баг';
        }

        if (error) {
          setResult({ projectId, bugId, error });
          return;
        }

        const [project, bug] = await Promise.all([
          projectResponse.json(),
          bugResponse.json(),
        ]);

        setResult({ projectId, bugId, project, bug });
      } catch {
        if (controller.signal.aborted) {
          return;
        }

        setResult({
          projectId,
          bugId,
          error: 'Сервер недоступен, попробуйте позже',
        });
      }
    }

    loadPage();
    return () => controller.abort();
  }, [projectId, bugId]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadComments() {
      try {
        const response = await fetch(
          `/api/v1/projects/${projectId}/bugs/${bugId}/comments`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          setCommentsResult({ projectId, bugId, error: true });
          return;
        }

        const comments = await response.json();
        setCommentsResult({ projectId, bugId, comments });
      } catch {
        if (controller.signal.aborted) {
          return;
        }

        setCommentsResult({ projectId, bugId, error: true });
      }
    }

    loadComments();
    return () => controller.abort();
  }, [projectId, bugId]);

  const current =
    result?.projectId === projectId && result?.bugId === bugId ? result : null;
  const role = current?.project?.my_role;

  useEffect(() => {
    if (role) {
      setRole(role);
    }

    return () => setRole(null);
  }, [role, setRole]);

  if (!current) {
    return null;
  }

  if (current.error) {
    return (
      <main className={styles.page}>
        <Alert title={current.error} />
      </main>
    );
  }

  const { project, bug } = current;

  const currentComments =
    commentsResult?.projectId === projectId && commentsResult.bugId === bugId
      ? commentsResult
      : null;

  const comments = currentComments?.comments;

  const form =
    commentForm?.projectId === projectId && commentForm.bugId === bugId
      ? commentForm
      : null;

  function openCommentForm() {
    setCommentForm({
      projectId,
      bugId,
      text: '',
      fieldError: '',
      submitError: '',
      sending: false,
    });
  }

  function updateForm(changes) {
    setCommentForm((previous) => {
      if (previous?.projectId !== projectId || previous.bugId !== bugId) {
        return previous;
      }

      return { ...previous, ...changes };
    });
  }

  async function submitComment(event) {
    event.preventDefault();

    if (!form || form.sending) {
      return;
    }

    const text = form.text.trim();

    if (!text) {
      updateForm({ fieldError: 'Обязательное поле', submitError: '' });
      return;
    }

    updateForm({ sending: true, fieldError: '', submitError: '' });

    try {
      const response = await fetch(
        `/api/v1/projects/${projectId}/bugs/${bugId}/comments`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        },
      );

      if (response.status === 201) {
        const comment = await response.json();

        setCommentsResult((previous) => {
          if (
            previous?.projectId !== projectId ||
            previous.bugId !== bugId ||
            !previous.comments
          ) {
            return previous;
          }

          return {
            ...previous,
            comments: [...previous.comments, comment],
          };
        });

        setCommentForm((previous) =>
          previous?.projectId === projectId && previous.bugId === bugId
            ? null
            : previous,
        );
        return;
      }

      if (response.status === 422) {
        const data = await response.json();
        const item = Array.isArray(data.detail)
          ? data.detail.find((error) => error.loc?.[1] === 'text')
          : null;

        if (item) {
          const fieldError =
            item.type === 'value_error'
              ? item.msg.replace('Value error, ', '')
              : 'Обязательное поле';

          updateForm({ fieldError });
        } else {
          updateForm({ submitError: 'Проверьте введённые данные' });
        }
        return;
      }

      let submitError = 'Не удалось отправить комментарий';

      if (response.status >= 500) {
        submitError = 'Ошибка на сервере, попробуйте позже';
      } else if (response.status === 403) {
        submitError = 'Недостаточно прав';
      }

      updateForm({ submitError });
    } catch {
      updateForm({ submitError: 'Сервер недоступен, попробуйте позже' });
    } finally {
      updateForm({ sending: false });
    }
  }

  return (
    <main className={styles.page}>
      <Breadcrumbs
        items={[
          { label: 'Проекты', to: '/projects' },
          { label: project.name, to: `/projects/${projectId}` },
          { label: 'Баги', to: `/projects/${projectId}/bugs` },
          { label: `#${bug.number}` },
        ]}
      />

      <div className={styles.layout}>
        <div className={styles.main}>
          <h1>
            #{bug.number} {bug.title}
          </h1>

          <div className={styles.card}>
            <section className={styles.section}>
              <h2 className="text-h3">Описание</h2>
              <p className={`${styles.description} text-m`}>
                {bug.description}
              </p>
            </section>

            {bug.attachments.length > 0 && (
              <section className={styles.section}>
                <h2 className="text-h3">Вложения</h2>
                <div className={styles.files}>
                  {bug.attachments.map((file) => (
                    <FileChip
                      key={file.id}
                      name={file.filename}
                      href={file.url}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
          <section className={styles.comments}>
            <h2>Комментарии{comments ? ` (${comments.length})` : ''}</h2>

            {currentComments?.error && (
              <Alert title="Не удалось загрузить комментарии" />
            )}

            {comments && comments.length > 0 && (
              <ul className={styles.commentList}>
                {comments.map((comment) => (
                  <li key={comment.id} className={styles.comment}>
                    <span className={styles.commentAvatar} aria-hidden="true" />

                    <div className={styles.commentBody}>
                      <div className={styles.commentHeader}>
                        <span className="text-m-med">
                          {comment.author.name}
                        </span>
                        <time
                          className={`${styles.commentDate} text-s`}
                          dateTime={comment.created_at}
                        >
                          {formatDateTime(comment.created_at)}
                        </time>
                      </div>

                      <p className={`${styles.commentText} text-m`}>
                        {comment.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {comments &&
              (form ? (
                <>
                  {form.submitError && <Alert title={form.submitError} />}

                  <form className={styles.commentForm} onSubmit={submitComment}>
                    <Textarea
                      label="Новый комментарий *"
                      placeholder="Текст комментария"
                      value={form.text}
                      onChange={(event) =>
                        updateForm({
                          text: event.target.value,
                          fieldError: '',
                        })
                      }
                      error={form.fieldError}
                      disabled={form.sending}
                    />

                    <div className={styles.commentActions}>
                      <Button type="submit" disabled={form.sending}>
                        Отправить
                      </Button>
                    </div>
                  </form>
                </>
              ) : (
                <div className={styles.commentActions}>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={openCommentForm}
                  >
                    Добавить комментарий
                  </Button>
                </div>
              ))}
          </section>
        </div>

        <aside className={styles.sidebar}>
          <InfoRow label="Статус">
            <Badge kind="status" value={bug.status} />
          </InfoRow>

          <InfoRow label="Приоритет">
            <Badge kind="priority" value={bug.priority} />
          </InfoRow>

          <InfoRow label="Ответственный">
            {bug.assignee ? (
              <span className="text-m">{bug.assignee.name}</span>
            ) : (
              <span className={`${styles.muted} text-m`}>Не назначен</span>
            )}
          </InfoRow>

          <InfoRow label="Дедлайн">
            <span className="text-m">
              {bug.deadline ? formatDate(bug.deadline) : '–'}
            </span>
          </InfoRow>

          <InfoRow label="Найден в версии">
            <span className="text-m">{bug.version.name}</span>
          </InfoRow>

          <InfoRow label="Автор">
            <span className="text-m">{bug.author.name}</span>
          </InfoRow>

          <InfoRow label="Создан">
            <span className="text-m">{formatDate(bug.created_at)}</span>
          </InfoRow>
        </aside>
      </div>
    </main>
  );
}

export default BugPage;
