import styles from './FileChip.module.css';

function FileChip({ name, href, onRemove }) {
  return (
    <span className={`${styles.chip} text-s`}>
      {href ? (
        <a className={styles.name} href={href} download title={name}>
          {name}
        </a>
      ) : (
        <span className={styles.name} title={name}>
          {name}
        </span>
      )}

      {onRemove && (
        <button
          className={styles.remove}
          type="button"
          onClick={onRemove}
          aria-label="Удалить файл"
        >
          ×
        </button>
      )}
    </span>
  );
}

export default FileChip;
