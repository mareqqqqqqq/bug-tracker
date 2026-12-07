import { useId, useRef, useState } from 'react';
import FileChip from '../FileChip/FileChip.jsx';
import styles from './FileUpload.module.css';

const maxFiles = 10;
const maxFileSize = 10 * 1024 * 1024;
const allowedExtensions = [
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'pdf',
  'txt',
  'log',
  'zip',
];
const accept = allowedExtensions.map((extension) => `.${extension}`).join(',');

function FileUpload({ label, files, onChange, error }) {
  const inputId = useId();
  const errorId = useId();
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [fileErrors, setFileErrors] = useState([]);

  const hasError = Boolean(error) || fileErrors.length > 0;

  function addFiles(selectedFiles) {
    const acceptedFiles = [];
    const nextErrors = [];

    for (const file of selectedFiles) {
      const extension = file.name.split('.').pop().toLowerCase();

      if (!file.name.includes('.') || !allowedExtensions.includes(extension)) {
        nextErrors.push(`${file.name}: недопустимый формат`);
        continue;
      }

      if (file.size > maxFileSize) {
        nextErrors.push(`${file.name}: размер больше 10 МБ`);
        continue;
      }

      if (files.length + acceptedFiles.length >= maxFiles) {
        nextErrors.push(`${file.name}: можно добавить не больше 10 файлов`);
        continue;
      }

      acceptedFiles.push(file);
    }

    setFileErrors(nextErrors);

    if (acceptedFiles.length > 0) {
      onChange([...files, ...acceptedFiles]);
    }
  }

  function handleChange(event) {
    addFiles([...event.target.files]);
    event.target.value = '';
  }

  function handleDragEnter(event) {
    event.preventDefault();

    if (!event.dataTransfer.types.includes('Files')) {
      return;
    }

    dragDepth.current += 1;
    setDragging(true);
  }

  function handleDragOver(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }

  function handleDragLeave(event) {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);

    if (dragDepth.current === 0) {
      setDragging(false);
    }
  }

  function handleDrop(event) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    addFiles([...event.dataTransfer.files]);
  }

  function removeFile(index) {
    onChange(files.filter((_, fileIndex) => fileIndex !== index));
    setFileErrors([]);
  }

  return (
    <div className={styles.field}>
      <span className="text-m-med">{label}</span>

      <label
        className={[
          styles.dropzone,
          dragging ? styles.dragging : '',
          hasError ? styles.invalid : '',
        ]
          .filter(Boolean)
          .join(' ')}
        htmlFor={inputId}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          className={styles.fileInput}
          id={inputId}
          type="file"
          multiple
          accept={accept}
          onChange={handleChange}
          aria-label={label}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
        />
        <span className="text-m">
          Перетащите файлы сюда или нажмите, чтобы выбрать
        </span>
      </label>

      {hasError && (
        <div className={`${styles.errors} text-s`} id={errorId} role="alert">
          {error && <span>{error}</span>}
          {fileErrors.map((message, index) => (
            <span key={`${index}-${message}`}>{message}</span>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <ul className={styles.fileList} aria-label="Выбранные файлы">
          {files.map((file, index) => (
            <li
              className={styles.fileItem}
              key={`${file.name}-${file.lastModified}-${index}`}
            >
              <FileChip name={file.name} onRemove={() => removeFile(index)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default FileUpload;
