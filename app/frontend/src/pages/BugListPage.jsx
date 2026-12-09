import { useEffect, useState } from 'react';
import {
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router';
import Alert from '../components/Alert/Alert.jsx';
import Badge from '../components/Badge/Badge.jsx';
import Breadcrumbs from '../components/Breadcrumbs/Breadcrumbs.jsx';
import Button from '../components/Button/Button.jsx';
import Input from '../components/Input/Input.jsx';
import Select from '../components/Select/Select.jsx';
import { priorityNames, statusNames } from '../constants/bugs.js';
import { formatDate } from '../utils/formatDate.js';
import styles from './BugListPage.module.css';
import { apiFetch } from '../utils/apiFetch.js';

const statusOptions = [
  { value: 'open', label: 'Все незакрытые' },
  { value: 'all', label: 'Все' },
  ...Object.entries(statusNames).map(([value, label]) => ({ value, label })),
];

const priorityOptions = [
  { value: 'all', label: 'Все' },
  ...Object.entries(priorityNames).map(([value, label]) => ({ value, label })),
];

const sortOptions = [
  { value: '-created_at', label: 'Сначала новые' },
  { value: 'created_at', label: 'Сначала старые' },
  { value: '-priority', label: 'По приоритету' },
  { value: 'deadline', label: 'По дедлайну' },
];

function BugListPage() {
  const { projectId } = useParams();
  const { setRole } = useOutletContext();
  const navigate = useNavigate();
  const location = useLocation();

  const [project, setProject] = useState(null);
  const [pageError, setPageError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('open');
  const [priority, setPriority] = useState('all');
  const [sort, setSort] = useState('-created_at');

  const [bugs, setBugs] = useState(null);
  const [isEmptyProject, setIsEmptyProject] = useState(false);
  const [bugsError, setBugsError] = useState('');

  const [createdBug, setCreatedBug] = useState(
    location.state?.createdBug || null,
  );

  useEffect(() => {
    if (location.state?.createdBug) {
      navigate(location.pathname, { replace: true });
    }
  }, [location, navigate]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadProject() {
      try {
        const response = await apiFetch(`/api/v1/projects/${projectId}`, {
          signal: controller.signal,
        });
        if (response.status === 404 || response.status === 422) {
          setPageError('Проект не найден или у вас нет к нему доступа');
          return;
        }
        if (!response.ok) {
          setPageError('Не удалось загрузить проект');
          return;
        }
        setProject(await response.json());
      } catch {
        if (controller.signal.aborted) {
          return;
        }
        setPageError('Сервер недоступен, попробуйте позже');
      }
    }

    loadProject();
    return () => controller.abort();
  }, [projectId]);

  useEffect(() => {
    if (project) {
      setRole(project.my_role);
    }
    return () => setRole(null);
  }, [project, setRole]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadBugs() {
      const params = new URLSearchParams();
      if (status !== 'all') {
        params.set('status', status);
      }
      if (priority !== 'all') {
        params.set('priority', priority);
      }
      params.set('sort', sort);
      if (search.trim()) {
        params.set('search', search.trim());
      }

      try {
        const response = await apiFetch(
          `/api/v1/projects/${projectId}/bugs?${params}`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          setBugsError('Не удалось загрузить баги');
          return;
        }
        const data = await response.json();
        let emptyProject = false;

        if (
          data.length === 0 &&
          status === 'open' &&
          priority === 'all' &&
          !search.trim()
        ) {
          const allResponse = await apiFetch(
            `/api/v1/projects/${projectId}/bugs`,
            { signal: controller.signal },
          );

          if (allResponse.ok) {
            const allBugs = await allResponse.json();
            emptyProject = allBugs.length === 0;
          }
        }

        setBugsError('');
        setBugs(data);
        setIsEmptyProject(emptyProject);
      } catch {
        if (controller.signal.aborted) {
          return;
        }
        setBugsError('Сервер недоступен, попробуйте позже');
      }
    }

    const timer = setTimeout(loadBugs, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [projectId, search, status, priority, sort]);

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

  const canCreate = project.my_role === 'tester';

  function goToNewBug() {
    navigate(`/projects/${projectId}/bugs/new`);
  }

  return (
    <main className={styles.page}>
      <Breadcrumbs
        items={[
          { label: 'Проекты', to: '/projects' },
          { label: project.name, to: `/projects/${projectId}` },
          { label: 'Баги' },
        ]}
      />

      <div className={styles.top}>
        <h1>Баги</h1>
        {canCreate && <Button onClick={goToNewBug}>+ Добавить баг</Button>}
      </div>

      {createdBug && (
        <Alert
          type="success"
          title="Успешно."
          onClose={() => setCreatedBug(null)}
        >
          Баг #{createdBug.number} добавлен в список
        </Alert>
      )}

      {bugsError && <Alert title={bugsError} />}

      {isEmptyProject ? (
        <div className={styles.empty}>
          <div className={styles.emptyIcon} />
          <p className="text-m-med">Багов пока нет(</p>
          <p className={`${styles.emptyText} text-m`}>
            В этом проекте ещё не заведено ни одного бага
          </p>
          {canCreate && (
            <Button variant="secondary" onClick={goToNewBug}>
              Добавить первый баг
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className={styles.filters}>
            <div className={styles.search}>
              <Input
                label="Поиск"
                placeholder="Название или номер бага"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className={styles.statusFilter}>
              <Select
                label="Статус"
                options={statusOptions}
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              />
            </div>
            <div className={styles.priorityFilter}>
              <Select
                label="Приоритет"
                options={priorityOptions}
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
              />
            </div>
            <div className={styles.sortFilter}>
              <Select
                label="Сортировка"
                options={sortOptions}
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              />
            </div>
          </div>

          {bugs && (
            <div className={styles.card}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th className={styles.center}>№</th>
                    <th>Название</th>
                    <th>Статус</th>
                    <th>Приоритет</th>
                    <th className={styles.center}>Ответственный</th>
                    <th className={styles.center}>Дедлайн</th>
                    <th className={styles.center}>Создан</th>
                  </tr>
                </thead>
                <tbody>
                  {bugs.map((bug) => (
                    <tr
                      key={bug.id}
                      className={`${styles.row} ${bug.id === createdBug?.id ? styles.added : ''}`}
                      onClick={() =>
                        navigate(`/projects/${projectId}/bugs/${bug.id}`)
                      }
                    >
                      <td className={`${styles.center} ${styles.number}`}>
                        #{bug.number}
                      </td>
                      <td>{bug.title}</td>
                      <td>
                        <Badge
                          kind="status"
                          value={bug.status}
                          className={styles.badge}
                        />
                      </td>
                      <td>
                        <Badge
                          kind="priority"
                          value={bug.priority}
                          className={styles.badge}
                        />
                      </td>
                      <td className={styles.center}>
                        {bug.assignee ? bug.assignee.name : '–'}
                      </td>
                      <td className={styles.center}>
                        {bug.deadline ? formatDate(bug.deadline) : '–'}
                      </td>
                      <td className={styles.center}>
                        {formatDate(bug.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {bugs.length === 0 && (
                <p className={`${styles.nothing} text-m`}>Ничего не найдено</p>
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
}

export default BugListPage;
