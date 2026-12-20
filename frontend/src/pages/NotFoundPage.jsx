import { Link } from 'react-router-dom';
import { Page, Section } from '../components/Page.jsx';

export default function NotFoundPage() {
  return (
    <Page title="Page not found" subtitle="The requested page could not be found.">
      <Section>
        <p className="text-sm text-slate-600">
          Return to your{' '}
          <Link to="/" className="link">
            workspace overview
          </Link>{' '}
          to continue.
        </p>
      </Section>
    </Page>
  );
}
