import { Link } from 'react-router-dom';
import { useI18n } from '@/i18n/i18n';
import { EmptyState } from '@/components/ui';

export function NotFoundPage() {
  const { t } = useI18n();
  return <EmptyState title={t('err.notFoundPage')} action={<Link to="/" className="btn-secondary">{t('nav.dashboard')}</Link>} />;
}
