import { Link } from 'react-router-dom';
import { Page } from '../components/Page.jsx';

export default function NotFoundPage() {
  return (
    <Page title="Page not found">
      <Link to="/" className="link">
        Go to the overview
      </Link>
    </Page>
  );
}
