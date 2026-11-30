import { Routes, Route, Link } from 'react-router-dom';
import Shell from './components/Shell.jsx';
import { EmptyState } from './components/ErrorState.jsx';
import Score from './pages/Score.jsx';
import Lender from './pages/Lender.jsx';
import Transparency from './pages/Transparency.jsx';

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Score />} />
        <Route path="/lender" element={<Lender />} />
        <Route path="/transparency" element={<Transparency />} />
        <Route
          path="*"
          element={
            <EmptyState
              title="Page not found"
              text="That address does not exist in Seedline."
              action={<Link className="btn btn-primary" to="/">Go to Score</Link>}
            />
          }
        />
      </Routes>
    </Shell>
  );
}
