import { useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router';
import Alert from '../components/Alert/Alert.jsx';
import Breadcrumbs from '../components/Breadcrumbs/Breadcrumbs.jsx';
import Button from '../components/Button/Button.jsx';
import FileUpload from '../components/FileUpload/FileUpload.jsx';
import Input from '../components/Input/Input.jsx';
import Select from '../components/Select/Select.jsx';
import Textarea from '../components/Textarea/Textarea.jsx';
import { priorityNames } from '../constants/bugs.js';
import styles from './NewBugPage.module.css';

const priorityOptions = Object.entries(priorityNames).map(([value, label]) => ({
  value,
  label,
}));

const descriptionPlaceholder =
  'Что происходит:\n\n' +
  'Шаги воспроизведения:\n1. ...\n2. ...\n\n' +
  'Ожидаемый результат:';

function getToday() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function NewBugForm({ projectId }) {
  const navigate = useNavigate();
  const { setRole } = useOutletContext();
  const requestController = useRef(null);

  const [project, setProject] = useState(null);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [versionId, setVersionId] = useState('');
  const [priority, setPriority] = useState('');
  const [deadline, setDeadline] = useState('');
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    requestController.current = controller;

    async function loadPage() {
      try {
        const projectResponse = await fetch(`/api/v1/projects/${projectId}`, {
          signal: controller.signal,
        });

        if (controller.signal.aborted) {
          return;
        }

        if (projectResponse.status === 401) {
          navigate('/login', { replace: true });
          return;
        }

        if (projectResponse.status >= 500) {
          setPageError('Ошибка на сервере, попробуйте позже');
          return;
        }

        if (projectResponse.status === 404 || projectResponse.status === 422) {
          setPageError('Проект не найден или у вас нет к нему доступа');
          return;
        }

        if (projectResponse.status === 403) {
          setPageError('Недостаточно прав');
          return;
        }

        if (!projectResponse.ok) {
          setPageError('Не удалось загрузить проект');
          return;
        }

        const projectData = await projectResponse.json();

        if (controller.signal.aborted) {
          return;
        }

        setProject(projectData);

        if (
          projectData.my_role !== 'tester' &&
          projectData.my_role !== 'lead'
        ) {
          return;
        }

        const versionsResponse = await fetch(
          `/api/v1/projects/${projectId}/versions`,
          { signal: controller.signal },
        );

        if (controller.signal.aborted) {
          return;
        }

        if (versionsResponse.status === 401) {
          navigate('/login', { replace: true });
          return;
        }

        if (versionsResponse.status >= 500) {
          setPageError('Ошибка на сервере, попробуйте позже');
          return;
        }

        if (versionsResponse.status === 403) {
          setPageError('Недостаточно прав');
          return;
        }

        if (versionsResponse.status === 404) {
          setPageError('Проект не найден или у вас нет к нему доступа');
          return;
        }

        if (!versionsResponse.ok) {
          setPageError('Не удалось загрузить версии');
          return;
        }

        const versionsData = await versionsResponse.json();

        if (!controller.signal.aborted) {
          setVersions(versionsData);
        }
      } catch {
        if (!controller.signal.aborted) {
          setPageError('Сервер недоступен, попробуйте позже');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadPage();
    return () => controller.abort();
  }, [projectId, navigate]);

  useEffect(() => {
    if (project) {
      setRole(project.my_role);
    }

    return () => setRole(null);
  }, [project, setRole]);

  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setErrors({});
    setFormError('');

    if (project?.my_role !== 'tester' && project?.my_role !== 'lead') {
      setFormError('Недостаточно прав');
      return;
    }

    const nextErrors = {};

    if (!title.trim()) {
      nextErrors.title = 'Обязательное поле';
    }

    if (!description.trim()) {
      nextErrors.description = 'Обязательное поле';
    }

    if (!versionId) {
      nextErrors.version_id = 'Выберите версию';
    }

    if (!priority) {
      nextErrors.priority = 'Выберите приоритет';
    }

    if (deadline && deadline < getToday()) {
      nextErrors.deadline = 'Дедлайн в прошлом';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const controller = requestController.current;

    if (!controller || controller.signal.aborted) {
      return;
    }

    const selectedFiles = [...files];
    setSubmitting(true);

    try {
      const response = await fetch(`/api/v1/projects/${projectId}/bugs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          version_id: versionId ? Number(versionId) : null,
          priority: priority || null,
          deadline: deadline || null,
        }),
      });

      if (controller.signal.aborted) {
        return;
      }

      if (response.status === 401) {
        navigate('/login', { replace: true });
        return;
      }

      if (response.status >= 500) {
        setFormError('Ошибка на сервере, попробуйте позже');
        return;
      }

      if (response.status === 403) {
        setFormError('Недостаточно прав');
        return;
      }

      if (response.status === 404) {
        setFormError('Проект не найден или у вас нет к нему доступа');
        return;
      }

      if (response.status === 422) {
        const data = await response.json();

        if (controller.signal.aborted) {
          return;
        }

        const fieldErrors = {};
        const knownFields = [
          'title',
          'description',
          'version_id',
          'priority',
          'deadline',
        ];

        const details = Array.isArray(data.detail) ? data.detail : [];

        for (const item of details) {
          const field = item.loc?.[1];

          if (!knownFields.includes(field)) {
            continue;
          }

          if (field === 'version_id') {
            fieldErrors[field] = 'Выберите версию';
          } else if (field === 'priority') {
            fieldErrors[field] = 'Выберите приоритет';
          } else if (item.type === 'value_error') {
            fieldErrors[field] = item.msg.replace(/^Value error, /, '');
          } else {
            fieldErrors[field] = 'Обязательное поле';
          }
        }

        if (Object.keys(fieldErrors).length > 0) {
          setErrors(fieldErrors);
        } else {
          setFormError('Проверьте введённые данные');
        }

        return;
      }

      if (response.status !== 201) {
        setFormError('Не удалось создать баг');
        return;
      }

      const bug = await response.json();

      if (controller.signal.aborted) {
        return;
      }

      for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append('file', file);

        try {
          await fetch(
            `/api/v1/projects/${projectId}/bugs/${bug.id}/attachments`,
            {
              method: 'POST',
              body: formData,
              signal: controller.signal,
            },
          );
        } catch {
          if (controller.signal.aborted) {
            return;
          }
        }

        if (controller.signal.aborted) {
          return;
        }
      }

      navigate(`/projects/${projectId}/bugs`, {
        state: {
          createdBug: {
            id: bug.id,
            number: bug.number,
          },
        },
      });
    } catch {
      if (!controller.signal.aborted) {
        setFormError('Сервер недоступен, попробуйте позже');
      }
    } finally {
      if (!controller.signal.aborted) {
        setSubmitting(false);
      }
    }
  }

  if (loading) {
    return (
      <main className={styles.page}>
        <p className="text-m" role="status">
          Загрузка…
        </p>
      </main>
    );
  }

  if (pageError) {
    return (
      <main className={styles.page}>
        <Alert title={pageError} />
      </main>
    );
  }

  if (!project) {
    return null;
  }

  const canCreate = project.my_role === 'tester' || project.my_role === 'lead';

  const versionOptions = versions.map((version) => ({
    value: String(version.id),
    label: version.name,
  }));

  return (
    <main className={styles.page}>
      <Breadcrumbs
        items={[
          { label: 'Проекты', to: '/projects' },
          { label: project.name, to: `/projects/${projectId}` },
          { label: 'Баги', to: `/projects/${projectId}/bugs` },
          { label: 'Новый баг' },
        ]}
      />

      <h1>Новый баг</h1>

      {!canCreate ? (
        <Alert title="Недостаточно прав для создания бага" />
      ) : (
        <>
          <p className={`${styles.hint} text-s`}>
            Поля со звездочкой обязательны
          </p>

          {formError && <Alert title={formError} />}

          {Object.keys(errors).length > 0 && (
            <Alert title="Не заполнены все поля.">
              Заполните отмеченные поля и нажмите «Создать» еще раз
            </Alert>
          )}

          <form className={styles.card} onSubmit={handleSubmit} noValidate>
            <Input
              label="Название *"
              placeholder="Коротко: что не работает"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              error={errors.title}
              maxLength={200}
              aria-required="true"
              disabled={submitting}
            />

            <Textarea
              label="Описание *"
              placeholder={descriptionPlaceholder}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              error={errors.description}
              maxLength={10000}
              aria-required="true"
              disabled={submitting}
            />

            <div className={styles.row}>
              <div className={styles.versionField}>
                <Select
                  label="Найден в версии *"
                  placeholder="Выберите версию"
                  options={versionOptions}
                  value={versionId}
                  onChange={(event) => setVersionId(event.target.value)}
                  error={errors.version_id}
                  aria-required="true"
                  disabled={submitting}
                />

                {versions.length === 0 && (
                  <p className={`${styles.fieldHint} text-s`}>
                    Сначала добавьте версию на странице проекта
                  </p>
                )}
              </div>

              <Select
                label="Приоритет *"
                placeholder="Выберите приоритет"
                options={priorityOptions}
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
                error={errors.priority}
                aria-required="true"
                disabled={submitting}
              />

              <Input
                label="Дедлайн"
                type="date"
                min={getToday()}
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
                error={errors.deadline}
                disabled={submitting}
              />
            </div>

            <FileUpload
              label="Вложения (логи, скриншоты)"
              files={files}
              onChange={(nextFiles) => {
                if (!submitting) {
                  setFiles(nextFiles);
                }
              }}
            />

            <div className={styles.actions}>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Создание…' : 'Создать'}
              </Button>
            </div>
          </form>
        </>
      )}
    </main>
  );
}

function NewBugPage() {
  const { projectId } = useParams();

  return <NewBugForm key={projectId} projectId={projectId} />;
}

export default NewBugPage;
