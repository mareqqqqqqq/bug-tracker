import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import Alert from '../Alert/Alert.jsx';
import Button from '../Button/Button.jsx';
import Input from '../Input/Input.jsx';
import styles from './ProjectVersions.module.css';
import { apiFetch } from '../../utils/apiFetch.js';

function getRequestError(status, fallback) {
  if (status >= 500) {
    return 'Ошибка на сервере, попробуйте позже';
  }
  if (status === 403) {
    return 'Недостаточно прав';
  }
  if (status === 404) {
    return 'Проект не найден или у вас нет к нему доступа';
  }
  if (status === 409) {
    return 'Такая версия уже есть в проекте';
  }
  return fallback;
}

function getFieldError(item, field) {
  const message = item.msg?.replace(/^Value error, /, '');

  if (item.type === 'value_error' && /[а-яё]/i.test(message)) {
    return message;
  }
  if (item.type === 'string_too_long') {
    return `Не длиннее ${item.ctx.max_length} символов`;
  }
  if (field === 'name') {
    if (item.type === 'missing' || item.type === 'string_too_short') {
      return 'Укажите название версии';
    }
    return 'Проверьте название версии';
  }
  return 'Укажите корректную дату выпуска';
}

function VersionsContent({ projectId, isLead }) {
  const navigate = useNavigate();
  const requestController = useRef(null);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [releasedAt, setReleasedAt] = useState('');
  const [errors, setErrors] = useState({});
  const [adding, setAdding] = useState(false);
  const [addedId, setAddedId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    requestController.current = controller;

    async function loadVersions() {
      try {
        const response = await apiFetch(
          `/api/v1/projects/${projectId}/versions`,
          {
            signal: controller.signal,
          },
        );

        if (controller.signal.aborted) {
          return;
        }
        if (response.status === 401) {
          navigate('/login', { replace: true });
          return;
        }
        if (!response.ok) {
          setLoadError(
            getRequestError(response.status, 'Не удалось загрузить версии'),
          );
          return;
        }

        const data = await response.json();

        if (!controller.signal.aborted) {
          setVersions(data);
        }
      } catch {
        if (!controller.signal.aborted) {
          setLoadError('Сервер недоступен, попробуйте позже');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadVersions();
    return () => controller.abort();
  }, [projectId, navigate]);

  async function handleSubmit(event) {
    event.preventDefault();

    if (adding) {
      return;
    }

    setErrors({});

    if (!isLead) {
      setErrors({ form: 'Недостаточно прав' });
      return;
    }
    const validationErrors = {};

    if (!name.trim()) {
      validationErrors.name = 'Укажите название версии';
    } else if (name.trim().length > 50) {
      validationErrors.name = 'Не длиннее 50 символов';
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const controller = requestController.current;

    if (!controller || controller.signal.aborted) {
      return;
    }

    setAdding(true);

    try {
      const response = await apiFetch(
        `/api/v1/projects/${projectId}/versions`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            name: name.trim(),
            released_at: releasedAt || null,
          }),
        },
      );

      if (controller.signal.aborted) {
        return;
      }
      if (response.status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      if (response.status === 201) {
        const version = await response.json();

        if (controller.signal.aborted) {
          return;
        }

        setVersions((current) => [...current, version]);
        setAddedId(version.id);
        setName('');
        setReleasedAt('');
        setShowForm(false);
        return;
      }
      if (response.status === 422) {
        const data = await response.json();

        if (controller.signal.aborted) {
          return;
        }

        const nextErrors = {};

        for (const item of data.detail) {
          const field = item.loc[1];

          if (field === 'name' || field === 'released_at') {
            nextErrors[field] = getFieldError(item, field);
          }
        }

        if (Object.keys(nextErrors).length === 0) {
          nextErrors.form = 'Проверьте введённые данные';
        }

        setErrors(nextErrors);
        return;
      }

      setErrors({
        form: getRequestError(response.status, 'Не удалось добавить версию'),
      });
    } catch {
      if (!controller.signal.aborted) {
        setErrors({
          form: 'Сервер недоступен, попробуйте позже',
        });
      }
    } finally {
      if (!controller.signal.aborted) {
        setAdding(false);
      }
    }
  }

  return (
    <section className={styles.section}>
      <div className={styles.sectionTop}>
        <h2>Версии ({versions.length})</h2>
        {isLead && !loading && !loadError && !showForm && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => setShowForm(true)}
          >
            Добавить версию
          </Button>
        )}
      </div>

      {loading && (
        <p className={`${styles.message} text-m`} role="status">
          Загрузка версий…
        </p>
      )}

      {!loading && !loadError && (
        <>
          <div className={styles.card}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Версия</th>
                  <th scope="col">Дата выпуска</th>
                </tr>
              </thead>
              <tbody>
                {versions.length === 0 ? (
                  <tr>
                    <td colSpan={2}>
                      <p className={`${styles.message} text-m`}>
                        Версий пока нет
                      </p>
                    </td>
                  </tr>
                ) : (
                  versions.map((version) => (
                    <tr
                      key={version.id}
                      className={version.id === addedId ? styles.added : ''}
                    >
                      <td>{version.name}</td>
                      <td>
                        {version.released_at
                          ? version.released_at.split('-').reverse().join('.')
                          : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {isLead && showForm && (
            <form className={styles.addForm} onSubmit={handleSubmit} noValidate>
              <h3>Добавить версию</h3>

              {errors.form && <Alert title={errors.form} />}

              <div className={styles.addRow}>
                <div className={styles.nameField}>
                  <Input
                    label="Название версии *"
                    placeholder="например, 1.2"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    error={errors.name}
                    disabled={adding}
                    aria-required="true"
                  />
                </div>

                <div className={styles.dateField}>
                  <Input
                    label="Дата выпуска"
                    type="date"
                    value={releasedAt}
                    onChange={(event) => setReleasedAt(event.target.value)}
                    error={errors.released_at}
                    disabled={adding}
                  />
                </div>

                <div className={styles.addButton}>
                  <Button type="submit" disabled={adding}>
                    {adding ? 'Добавление…' : 'Добавить'}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}

function ProjectVersions({ projectId, isLead }) {
  return (
    <VersionsContent key={projectId} projectId={projectId} isLead={isLead} />
  );
}

export default ProjectVersions;
