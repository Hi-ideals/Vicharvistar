import AdDisplay from './AdDisplay';
import { Link } from 'react-router-dom';
import CrudPage from './CrudPage';
import * as R from './resources';

export default function CrudRoutes({ name }) {
  const cfg = R[name];
  if (name === 'ads') {
    return (<><div className="mb-3"><Link className="btn btn-outline-dark btn-sm" to="/admin/ads/report">📊 View performance reports</Link></div><AdDisplay /><CrudPage cfg={cfg} /></>);
  }
  return <CrudPage cfg={cfg} />;
}
