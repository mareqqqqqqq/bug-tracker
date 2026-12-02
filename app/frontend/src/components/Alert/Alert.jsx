import styles from './Alert.module.css';

function Alert({ title, children, type = 'error', onClose }) {
  return (
    <div className={`${styles.alert} ${styles[type]}`} role="alert">
      <span className="text-m-med">{title}</span>
      {children && <span className={styles.message}>{children}</span>}
      {onClose && (
        <button
          type="button"
          className={styles.close}
          onClick={onClose}
          aria-label="Закрыть"
        >
          ×
        </button>
      )}
    </div>
  );
}

export default Alert;
