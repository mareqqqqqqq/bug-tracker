import { useEffect, useState } from 'react';
import { useOutletContext, useParams } from 'react-router';
import Alert from '../components/Alert/Alert.jsx';
import Badge from '../components/Badge/Badge.jsx';
import Breadcrumbs from '../components/Breadcrumbs/Breadcrumbs.jsx';
import Button from '../components/Button/Button.jsx';
import FileChip from '../components/FileChip/FileChip.jsx';
import Textarea from '../components/Textarea/Textarea.jsx';
import { formatDate, formatDateTime } from '../utils/formatDate.js';
import styles from './BugPage.module.css';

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

  const [project, setProject] = useState(null);
  const [bug, setBug] = useState(null);
  const [pageError, setPageError] = useState('');

  const [comments, setComments] = useState(null);
  const [commentsError, setCommentsError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [text, setText] = useState('');
  const [textError, setTextError] = useState('');
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const projectUrl = `/api/v1/projects/${projectId}`;

    async function loadPage() {
      setProject(null);
      setBug(null);
      setPageError('');

      try {
        const [projectResponse, bugResponse] = await Promise.all([
          fetch(projectUrl, options),
          fetch(`${projectUrl}/bugs/${bugId}`, options),
        ]);

        if (projectResponse.status >= 500 || bugResponse.status >= 500) {
          setPageError('Ошибка на сервере, попробуйте позже');
          return;
        }

        if ([404, 422].includes(projectResponse.status)) {
          setPageError('Проект не найден или у вас нет к нему доступа');
          return;
        }

        if (!projectResponse.ok) {
          setPageError('Не удалось загрузить проект');
          return;
        }

        if ([404, 422].includes(bugResponse.status)) {
          setPageError('Баг не найден');
          return;
        }

        if (!bugResponse.ok) {
          setPageError('Не удалось загрузить баг');
          return;
        }

        const [projectData, bugData] = await Promise.all([
          projectResponse.json(),
          bugResponse.json(),
        ]);

        setProject(projectData);
        setBug(bugData);
      } catch {
        if (controller.signal.aborted) {
          return;
        }

        setPageError('Сервер недоступен, попробуйте позже');
      }
    }

    loadPage();
    return () => controller.abort();
  }, [projectId, bugId]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadComments() {
      setComments(null);
      setCommentsError('');
      setShowForm(false);
      setText('');
      setTextError('');
      setFormError('');
      setSending(false);

      try {
        const response = await fetch(
          `/api/v1/projects/${projectId}/bugs/${bugId}/comments`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          setCommentsError('Не удалось загрузить комментарии');
          return;
        }

        const data = await response.json();
        setComments(data);
      } catch {
        if (controller.signal.aborted) {
          return;
        }

        setCommentsError('Не удалось загрузить комментарии');
      }
    }

    loadComments();
    return () => controller.abort();
  }, [projectId, bugId]);

  useEffect(() => {
    if (project) {
      setRole(project.my_role);
    }

    return () => setRole(null);
  }, [project, setRole]);

  async function submitComment(event) {
    event.preventDefault();

    if (sending) {
      return;
    }

    const formElement = event.currentTarget;
    const trimmedText = text.trim();

    setFormError('');

    if (!trimmedText) {
      setTextError('Обязательное поле');
      return;
    }

    setTextError('');
    setSending(true);

    try {
      const response = await fetch(
        `/api/v1/projects/${projectId}/bugs/${bugId}/comments`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmedText }),
        },
      );

      if (!formElement.isConnected) {
        return;
      }

      if (response.status === 201) {
        const comment = await response.json();

        if (formElement.isConnected) {
          setComments([...comments, comment]);
          setText('');
          setShowForm(false);
        }
        return;
      }

      if (response.status === 422) {
        const data = await response.json();

        if (!formElement.isConnected) {
          return;
        }

        const item = Array.isArray(data.detail)
          ? data.detail.find((error) => error.loc?.[1] === 'text')
          : null;

        if (item) {
          setTextError(
            item.type === 'value_error'
              ? item.msg.replace('Value error, ', '')
              : 'Обязательное поле',
          );
        } else {
          setFormError('Проверьте введённые данные');
        }
        return;
      }

      if (response.status >= 500) {
        setFormError('Ошибка на сервере, попробуйте позже');
      } else if (response.status === 403) {
        setFormError('Недостаточно прав');
      } else {
        setFormError('Не удалось отправить комментарий');
      }
    } catch {
      if (formElement.isConnected) {
        setFormError('Сервер недоступен, попробуйте позже');
      }
    } finally {
      if (formElement.isConnected) {
        setSending(false);
      }
    }
  }

  if (pageError) {
    return (
      <main className={styles.page}>
        <Alert title={pageError} />
      </main>
    );
  }

  if (!project || !bug) {
    return null;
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

            {commentsError && <Alert title={commentsError} />}

            {comments && comments.length > 0 && (
              <ul className={styles.commentList}>
                {comments.map((comment) => (
                  <li key={comment.id} className={styles.comment}>
                    <span className={styles.commentAvatar} />

                    <div className={styles.commentBody}>
                      <div className={styles.commentHeader}>
                        <span className="text-m-med">
                          {comment.author.name}
                        </span>
                        <span className={`${styles.commentDate} text-s`}>
                          {formatDateTime(comment.created_at)}
                        </span>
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
              (showForm ? (
                <>
                  {formError && <Alert title={formError} />}

                  <form className={styles.commentForm} onSubmit={submitComment}>
                    <Textarea
                      label="Новый комментарий *"
                      placeholder="Текст комментария"
                      value={text}
                      onChange={(event) => {
                        setText(event.target.value);
                        setTextError('');
                      }}
                      error={textError}
                      disabled={sending}
                    />

                    <div className={styles.commentActions}>
                      <Button type="submit" disabled={sending}>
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
                    onClick={() => setShowForm(true)}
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
