import { useEffect, useState } from 'react';
import { useOutletContext, useParams } from 'react-router';
import Alert from '../components/Alert/Alert.jsx';
import Badge from '../components/Badge/Badge.jsx';
import Breadcrumbs from '../components/Breadcrumbs/Breadcrumbs.jsx';
import Button from '../components/Button/Button.jsx';
import FileChip from '../components/FileChip/FileChip.jsx';
import Textarea from '../components/Textarea/Textarea.jsx';
import { formatDate, formatDateTime, getToday } from '../utils/formatDate.js';
import styles from './BugPage.module.css';
import Input from '../components/Input/Input.jsx';
import Select from '../components/Select/Select.jsx';
import { priorityNames } from '../constants/bugs.js';
import { apiFetch } from '../utils/apiFetch.js';

async function fetchComments(projectId, bugId, signal) {
  const response = await apiFetch(
    `/api/v1/projects/${projectId}/bugs/${bugId}/comments`,
    { signal },
  );

  if (!response.ok) {
    throw new Error('Не удалось загрузить комментарии');
  }

  return response.json();
}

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
  const { user, setRole } = useOutletContext();

  const [project, setProject] = useState(null);
  const [bug, setBug] = useState(null);
  const [pageError, setPageError] = useState('');
  const [taking, setTaking] = useState(false);
  const [takeError, setTakeError] = useState('');
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [showReturnForm, setShowReturnForm] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [returnError, setReturnError] = useState('');
  const [returning, setReturning] = useState(false);
  const [fixUrl, setFixUrl] = useState('');
  const [fixDescription, setFixDescription] = useState('');
  const [reviewErrors, setReviewErrors] = useState({});
  const [submittingReview, setSubmittingReview] = useState(false);

  const [comments, setComments] = useState(null);
  const [commentsError, setCommentsError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [text, setText] = useState('');
  const [textError, setTextError] = useState('');
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);
  const [showCloseForm, setShowCloseForm] = useState(false);
  const [closeVersions, setCloseVersions] = useState(null);
  const [versionsError, setVersionsError] = useState('');
  const [fixedVersionId, setFixedVersionId] = useState('');
  const [fixedVersionError, setFixedVersionError] = useState('');
  const [closeError, setCloseError] = useState('');
  const [closing, setClosing] = useState(false);

  const [showPlanForm, setShowPlanForm] = useState(false);
  const [developers, setDevelopers] = useState(null);
  const [developersError, setDevelopersError] = useState('');
  const [planPriority, setPlanPriority] = useState('');
  const [planDeadline, setPlanDeadline] = useState('');
  const [planAssigneeId, setPlanAssigneeId] = useState('');
  const [planErrors, setPlanErrors] = useState({});
  const [planning, setPlanning] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const projectUrl = `/api/v1/projects/${projectId}`;

    async function loadPage() {
      setProject(null);
      setBug(null);
      setTaking(false);
      setShowReviewForm(false);
      setFixUrl('');
      setFixDescription('');
      setReviewErrors({});
      setSubmittingReview(false);
      setTakeError('');
      setPageError('');
      setShowReturnForm(false);
      setReason('');
      setReasonError('');
      setReturnError('');
      setReturning(false);
      setShowCloseForm(false);
      setCloseVersions(null);
      setVersionsError('');
      setFixedVersionId('');
      setFixedVersionError('');
      setCloseError('');
      setClosing(false);

      setShowPlanForm(false);
      setDevelopers(null);
      setDevelopersError('');
      setPlanErrors({});
      setPlanning(false);

      try {
        const [projectResponse, bugResponse] = await Promise.all([
          apiFetch(projectUrl, options),
          apiFetch(`${projectUrl}/bugs/${bugId}`, options),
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
        const data = await fetchComments(projectId, bugId, controller.signal);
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
    if (!showCloseForm) {
      return;
    }

    const controller = new AbortController();

    async function loadCloseVersions() {
      try {
        const response = await apiFetch(
          `/api/v1/projects/${projectId}/versions`,
          {
            signal: controller.signal,
          },
        );

        if (!response.ok) {
          setVersionsError('Не удалось загрузить версии');
          return;
        }

        setCloseVersions(await response.json());
      } catch {
        if (!controller.signal.aborted) {
          setVersionsError('Не удалось загрузить версии');
        }
      }
    }

    loadCloseVersions();
    return () => controller.abort();
  }, [projectId, showCloseForm]);

  useEffect(() => {
    if (project) {
      setRole(project.my_role);
    }

    return () => setRole(null);
  }, [project, setRole]);

  useEffect(() => {
    if (!showPlanForm) {
      return;
    }

    const controller = new AbortController();

    async function loadDevelopers() {
      try {
        const response = await apiFetch(
          `/api/v1/projects/${projectId}/members`,
          {
            signal: controller.signal,
          },
        );

        if (!response.ok) {
          setDevelopersError('Не удалось загрузить разработчиков');
          return;
        }

        const members = await response.json();
        setDevelopers(members.filter((member) => member.role === 'developer'));
      } catch {
        if (!controller.signal.aborted) {
          setDevelopersError('Не удалось загрузить разработчиков');
        }
      }
    }

    loadDevelopers();
    return () => controller.abort();
  }, [projectId, showPlanForm]);

  async function takeBug(event) {
    if (taking) {
      return;
    }

    const button = event.currentTarget;

    setTaking(true);
    setTakeError('');

    try {
      const response = await apiFetch(
        `/api/v1/projects/${projectId}/bugs/${bugId}/take`,
        { method: 'POST' },
      );

      if (!button.isConnected) {
        return;
      }

      if (response.status === 200) {
        const updatedBug = await response.json();

        if (button.isConnected) {
          setBug(updatedBug);
        }
        return;
      }

      if (response.status === 409) {
        const data = await response.json();

        if (button.isConnected) {
          setTakeError(data.detail);
        }
        return;
      }

      if (response.status === 403) {
        setTakeError('Недостаточно прав');
      } else if (response.status >= 500) {
        setTakeError('Ошибка на сервере, попробуйте позже');
      } else {
        setTakeError('Не удалось взять баг в работу');
      }
    } catch {
      if (button.isConnected) {
        setTakeError('Сервер недоступен, попробуйте позже');
      }
    } finally {
      if (button.isConnected) {
        setTaking(false);
      }
    }
  }

  async function submitForReview(event) {
    event.preventDefault();

    if (submittingReview) {
      return;
    }

    const form = event.currentTarget;
    const url = fixUrl.trim();
    const description = fixDescription.trim();
    const errors = {};

    if (!url) {
      errors.fix_url = 'Обязательное поле';
    } else if (!url.startsWith('https://')) {
      errors.fix_url = 'Ссылка должна начинаться с https://';
    }

    setReviewErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmittingReview(true);

    try {
      const response = await apiFetch(
        `/api/v1/projects/${projectId}/bugs/${bugId}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fix_url: url,
            fix_description: description || null,
          }),
        },
      );

      if (!form.isConnected) {
        return;
      }

      if (response.status === 200) {
        const updatedBug = await response.json();

        if (form.isConnected) {
          setBug(updatedBug);
          setShowReviewForm(false);
          setFixUrl('');
          setFixDescription('');
        }
        return;
      }

      if (response.status === 422) {
        const data = await response.json();

        if (!form.isConnected) {
          return;
        }

        const fieldErrors = {};
        const details = Array.isArray(data.detail) ? data.detail : [];

        for (const item of details) {
          const field = item.loc?.[1];

          if (field === 'fix_url' || field === 'fix_description') {
            fieldErrors[field] =
              item.type === 'value_error'
                ? item.msg.replace('Value error, ', '')
                : 'Обязательное поле';
          }
        }

        if (Object.keys(fieldErrors).length === 0) {
          fieldErrors.form = 'Проверьте введённые данные';
        }

        setReviewErrors(fieldErrors);
        return;
      }

      if (response.status === 409) {
        const data = await response.json();

        if (form.isConnected) {
          setReviewErrors({ form: data.detail });
        }
        return;
      }

      if (response.status === 403) {
        setReviewErrors({ form: 'Недостаточно прав' });
      } else if (response.status >= 500) {
        setReviewErrors({ form: 'Ошибка на сервере, попробуйте позже' });
      } else {
        setReviewErrors({ form: 'Не удалось отправить баг на проверку' });
      }
    } catch {
      if (form.isConnected) {
        setReviewErrors({ form: 'Сервер недоступен, попробуйте позже' });
      }
    } finally {
      if (form.isConnected) {
        setSubmittingReview(false);
      }
    }
  }

  async function closeBug(event) {
    event.preventDefault();

    if (closing || !closeVersions?.length) {
      return;
    }

    setFixedVersionError('');
    setCloseError('');

    if (!fixedVersionId) {
      setFixedVersionError('Выберите версию');
      return;
    }

    setClosing(true);

    try {
      const response = await apiFetch(
        `/api/v1/projects/${projectId}/bugs/${bugId}/close`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fixed_in_version_id: Number(fixedVersionId),
          }),
        },
      );

      if (response.status === 200) {
        setBug(await response.json());
        setShowCloseForm(false);
        setFixedVersionId('');
        return;
      }

      if (response.status === 422) {
        const data = await response.json();
        const issue = data.detail.find(
          (item) => item.loc?.[1] === 'fixed_in_version_id',
        );

        setFixedVersionError(
          issue?.type === 'value_error'
            ? issue.msg.replace('Value error, ', '')
            : 'Выберите версию',
        );
      } else if (response.status === 409) {
        const data = await response.json();
        setCloseError(data.detail);
      } else if (response.status === 403) {
        setCloseError('Недостаточно прав');
      } else if (response.status === 404) {
        setCloseError('Баг не найден');
      } else if (response.status >= 500) {
        setCloseError('Ошибка на сервере, попробуйте позже');
      } else {
        setCloseError('Не удалось закрыть баг');
      }
    } catch {
      setCloseError('Сервер недоступен, попробуйте позже');
    } finally {
      setClosing(false);
    }
  }

  async function returnBug(event) {
    event.preventDefault();

    if (returning) {
      return;
    }

    const trimmedReason = reason.trim();

    setReasonError('');
    setReturnError('');

    if (!trimmedReason) {
      setReasonError('Опишите, что не работает');
      return;
    }

    setReturning(true);

    try {
      const response = await apiFetch(
        `/api/v1/projects/${projectId}/bugs/${bugId}/return`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: trimmedReason }),
        },
      );

      if (response.status === 200) {
        const updatedBug = await response.json();

        setBug(updatedBug);
        setShowReturnForm(false);
        setReason('');

        try {
          const data = await fetchComments(projectId, bugId);
          setComments(data);
          setCommentsError('');
        } catch {
          setCommentsError('Не удалось загрузить комментарии');
        }
        return;
      }

      if (response.status === 422) {
        const data = await response.json();
        const item = Array.isArray(data.detail)
          ? data.detail.find((error) => error.loc?.[1] === 'reason')
          : null;

        if (item) {
          setReasonError(
            item.type === 'value_error'
              ? item.msg.replace('Value error, ', '')
              : 'Опишите, что не работает',
          );
        } else {
          setReturnError('Проверьте введённые данные');
        }
        return;
      }

      if (response.status === 409) {
        const data = await response.json();
        setReturnError(data.detail);
      } else if (response.status === 403) {
        setReturnError('Недостаточно прав');
      } else if (response.status === 404) {
        setReturnError('Баг не найден');
      } else if (response.status >= 500) {
        setReturnError('Ошибка на сервере, попробуйте позже');
      } else {
        setReturnError('Не удалось вернуть баг на доработку');
      }
    } catch {
      setReturnError('Сервер недоступен, попробуйте позже');
    } finally {
      setReturning(false);
    }
  }

  function openPlanForm() {
    setPlanPriority(bug.priority);
    setPlanDeadline(bug.deadline ?? '');
    setPlanAssigneeId(bug.assignee ? String(bug.assignee.id) : '');
    setPlanErrors({});
    setDevelopers(null);
    setDevelopersError('');
    setShowPlanForm(true);
  }

  async function planBug(event) {
    event.preventDefault();

    if (planning) {
      return;
    }

    const errors = {};

    if (!planPriority) {
      errors.priority = 'Выберите приоритет';
    }

    if (
      planDeadline &&
      planDeadline !== bug.deadline &&
      planDeadline < getToday()
    ) {
      errors.deadline = 'Дедлайн в прошлом';
    }

    if (!planAssigneeId && bug.assignee) {
      errors.assignee_id = 'Выберите разработчика';
    }

    setPlanErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setPlanning(true);

    try {
      const response = await apiFetch(
        `/api/v1/projects/${projectId}/bugs/${bugId}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            priority: planPriority,
            deadline: planDeadline || null,
            assignee_id: planAssigneeId ? Number(planAssigneeId) : null,
          }),
        },
      );

      if (response.status === 200) {
        setBug(await response.json());
        setShowPlanForm(false);
        return;
      }

      if (response.status === 422) {
        const data = await response.json();
        const fieldErrors = {};
        const details = Array.isArray(data.detail) ? data.detail : [];

        for (const item of details) {
          const field = item.loc?.[1];

          if (['priority', 'deadline', 'assignee_id'].includes(field)) {
            fieldErrors[field] =
              item.type === 'value_error'
                ? item.msg.replace('Value error, ', '')
                : 'Некорректное значение';
          }
        }

        if (Object.keys(fieldErrors).length === 0) {
          fieldErrors.form = 'Изменения не сохранены, попробуйте ещё раз';
        }

        setPlanErrors(fieldErrors);
        return;
      }

      if (response.status === 409) {
        const data = await response.json();
        setPlanErrors({ form: data.detail });
      } else if (response.status === 403) {
        setPlanErrors({ form: 'Недостаточно прав' });
      } else if (response.status === 404) {
        setPlanErrors({ form: 'Баг не найден' });
      } else {
        setPlanErrors({ form: 'Изменения не сохранены, попробуйте ещё раз' });
      }
    } catch {
      setPlanErrors({ form: 'Изменения не сохранены, попробуйте ещё раз' });
    } finally {
      setPlanning(false);
    }
  }

  async function submitComment(event) {
    event.preventDefault();

    if (sending) {
      return;
    }

    const formElement = event.currentTarget;
    const trimmedText = text.trim();

    setFormError('');

    if (!trimmedText) {
      setTextError('Введите текст комментария');
      return;
    }

    setTextError('');
    setSending(true);

    try {
      const response = await apiFetch(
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
              : 'Введите текст комментария',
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

  const isAssignee = bug.assignee?.id === user.id;
  const canTake = project.my_role === 'developer' && bug.status === 'new';
  const canSubmit =
    (bug.status === 'in_progress' || bug.status === 'returned') && isAssignee;
  const canReturn = bug.status === 'review' && project.my_role === 'tester';
  const canClose = canReturn;
  const canPlan = project.my_role === 'lead' && bug.status !== 'closed';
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
          {bug.status === 'returned' && isAssignee && (
            <Alert title="Баг возвращен на доработку">
              Причина в комментарии тестировщика
            </Alert>
          )}
          {takeError && <Alert title={takeError} />}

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

          {bug.fix_url && (
            <section className={styles.card}>
              <div className={styles.section}>
                <h2 className="text-h3">Исправление</h2>

                <a
                  className={`${styles.fixLink} text-m`}
                  href={bug.fix_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {bug.fix_url}
                </a>

                {bug.fix_description && (
                  <p className={`${styles.description} text-m`}>
                    {bug.fix_description}
                  </p>
                )}
              </div>
            </section>
          )}

          {canPlan && showPlanForm && (
            <form className={styles.reviewForm} onSubmit={planBug} noValidate>
              <h2 className="text-h3">Планирование</h2>

              {planErrors.form && (
                <Alert title="Ошибка.">{planErrors.form}</Alert>
              )}
              {developersError && <Alert title={developersError} />}
              {developers?.length === 0 && (
                <p className={`${styles.muted} text-s`}>
                  В проекте пока нет разработчиков
                </p>
              )}

              <div className={styles.planFields}>
                <Select
                  label="Приоритет"
                  options={Object.entries(priorityNames).map(
                    ([value, label]) => ({ value, label }),
                  )}
                  value={planPriority}
                  onChange={(event) => {
                    setPlanPriority(event.target.value);
                    setPlanErrors({ ...planErrors, priority: '' });
                  }}
                  error={planErrors.priority}
                  disabled={planning}
                />

                <Input
                  label="Дедлайн"
                  type="date"
                  min={getToday()}
                  value={planDeadline}
                  onChange={(event) => {
                    setPlanDeadline(event.target.value);
                    setPlanErrors({ ...planErrors, deadline: '' });
                  }}
                  error={planErrors.deadline}
                  disabled={planning}
                />

                <Select
                  label="Ответственный"
                  placeholder="Выберите разработчика"
                  options={(developers ?? []).map((developer) => ({
                    value: String(developer.user_id),
                    label: developer.name,
                  }))}
                  value={planAssigneeId}
                  onChange={(event) => {
                    setPlanAssigneeId(event.target.value);
                    setPlanErrors({ ...planErrors, assignee_id: '' });
                  }}
                  error={planErrors.assignee_id}
                  disabled={planning || !developers}
                />
              </div>

              <div className={styles.commentActions}>
                <Button type="submit" disabled={planning}>
                  Сохранить
                </Button>
              </div>
            </form>
          )}

          {canSubmit && showReviewForm && (
            <>
              {reviewErrors.form && <Alert title={reviewErrors.form} />}

              <form className={styles.reviewForm} onSubmit={submitForReview}>
                <h2 className="text-h3">Отправить на проверку</h2>

                <Input
                  label="Ссылка на коммит или MR *"
                  placeholder="https://..."
                  value={fixUrl}
                  onChange={(event) => setFixUrl(event.target.value)}
                  error={reviewErrors.fix_url}
                  disabled={submittingReview}
                />

                <Textarea
                  label="Пояснение"
                  placeholder="Что и как исправлено"
                  value={fixDescription}
                  onChange={(event) => setFixDescription(event.target.value)}
                  error={reviewErrors.fix_description}
                  disabled={submittingReview}
                />

                <div className={styles.commentActions}>
                  <Button type="submit" disabled={submittingReview}>
                    Отправить
                  </Button>
                </div>
              </form>
            </>
          )}

          {canClose && showCloseForm && (
            <>
              {closeError && <Alert title={closeError} />}

              <form className={styles.reviewForm} onSubmit={closeBug}>
                <h2 className="text-h3">Закрыть баг</h2>

                {versionsError && <Alert title={versionsError} />}
                {closeVersions?.length === 0 && (
                  <p className={`${styles.muted} text-s`}>
                    В проекте пока нет версий
                  </p>
                )}

                <Select
                  label="Исправлен в версии *"
                  placeholder="Выберите версию"
                  options={(closeVersions ?? []).map((version) => ({
                    value: String(version.id),
                    label: version.name,
                  }))}
                  value={fixedVersionId}
                  onChange={(event) => {
                    setFixedVersionId(event.target.value);
                    setFixedVersionError('');
                  }}
                  error={fixedVersionError}
                  disabled={closing || !closeVersions?.length}
                />

                <div className={styles.commentActions}>
                  <Button
                    type="submit"
                    disabled={closing || !closeVersions?.length}
                  >
                    Закрыть баг
                  </Button>
                </div>
              </form>
            </>
          )}

          {canReturn && showReturnForm && (
            <>
              {returnError && <Alert title={returnError} />}

              <form className={styles.reviewForm} onSubmit={returnBug}>
                <h2 className="text-h3">Вернуть на доработку</h2>

                <Textarea
                  label="Что не работает *"
                  placeholder="Опишите, что осталось сломанным"
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                    setReasonError('');
                  }}
                  error={reasonError}
                  disabled={returning}
                />

                <div className={styles.commentActions}>
                  <Button type="submit" disabled={returning}>
                    Вернуть
                  </Button>
                </div>
              </form>
            </>
          )}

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
                        {comment.is_return && (
                          <span className={`${styles.returnBadge} text-s`}>
                            Возврат на доработку
                          </span>
                        )}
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
          {(canTake || canSubmit || canClose || canReturn || canPlan) && (
            <div className={styles.sidebarActions}>
              {canPlan && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={openPlanForm}
                  disabled={showPlanForm}
                >
                  Изменить
                </Button>
              )}
              {canTake && (
                <Button type="button" onClick={takeBug} disabled={taking}>
                  Взять в работу
                </Button>
              )}

              {canSubmit && (
                <Button
                  type="button"
                  onClick={() => setShowReviewForm(true)}
                  disabled={showReviewForm}
                >
                  Отправить на проверку
                </Button>
              )}

              {canClose && (
                <Button
                  type="button"
                  onClick={() => {
                    setShowReturnForm(false);
                    setCloseVersions(null);
                    setVersionsError('');
                    setCloseError('');
                    setShowCloseForm(true);
                  }}
                  disabled={showCloseForm || returning}
                >
                  Закрыть баг
                </Button>
              )}

              {canReturn && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setShowCloseForm(false);
                    setShowReturnForm(true);
                  }}
                  disabled={showReturnForm || closing}
                >
                  Вернуть на доработку
                </Button>
              )}
            </div>
          )}

          {bug.status === 'returned' && project.my_role === 'tester' && (
            <p className={`${styles.muted} text-m`}>
              Баг возвращён разработчику.
            </p>
          )}

          {bug.status === 'review' && isAssignee && (
            <p className={`${styles.muted} text-m`}>
              Исправление отправлено. Баг ждёт проверки тестировщиком
            </p>
          )}

          <InfoRow label="Статус">
            <Badge kind="status" value={bug.status} />
          </InfoRow>

          <InfoRow label="Приоритет">
            <Badge kind="priority" value={bug.priority} />
          </InfoRow>

          <InfoRow label="Ответственный">
            {bug.assignee ? (
              <span className="text-m">
                {bug.assignee.name}
                {isAssignee && ' (вы)'}
              </span>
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

          {bug.status === 'closed' && bug.fixed_in_version && (
            <InfoRow label="Исправлен в версии">
              <span className="text-m">{bug.fixed_in_version.name}</span>
            </InfoRow>
          )}

          {bug.status === 'closed' && bug.closed_by && bug.closed_at && (
            <InfoRow label="Закрыл">
              <span className="text-m">
                {bug.closed_by.name}, {formatDate(bug.closed_at)}
              </span>
            </InfoRow>
          )}
        </aside>
      </div>
    </main>
  );
}

export default BugPage;
