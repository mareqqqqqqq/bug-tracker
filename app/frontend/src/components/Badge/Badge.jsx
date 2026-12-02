import { priorityNames, statusNames } from '../../constants/bugs.js';
import styles from './Badge.module.css';

const names = {
  status: statusNames,
  priority: priorityNames,
};

function Badge({ kind, value, className = '' }) {
  return (
    <span
      className={`${styles.badge} ${styles[`${kind}-${value}`]} ${className} text-s`}
    >
      {names[kind][value]}
    </span>
  );
}

export default Badge;
